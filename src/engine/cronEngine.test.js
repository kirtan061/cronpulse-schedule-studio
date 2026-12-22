import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analyzeFleetCollisions,
  autoStaggerFleet,
  computeNextRuns,
  describeCronExpression,
  exportCrontabText,
  exportGithubActionsYaml,
  getZonedParts,
  parseCronExpression,
  parseCrontabImport,
  parseGithubActionsYaml,
} from './cronEngine.js';

test('parseCronExpression validates standard fields, aliases, and macros', () => {
  const workday = parseCronExpression('*/15 9-17 * * MON-FRI');
  assert.equal(workday.valid, true);
  assert.deepEqual([...workday.fields.minute.values], [0, 15, 30, 45]);
  assert.deepEqual([...workday.fields.dayOfWeek.values], [1, 2, 3, 4, 5]);

  const daily = parseCronExpression('@daily');
  assert.equal(daily.valid, true);
  assert.equal(daily.expression, '0 0 * * *');

  const invalid = parseCronExpression('65 * * * *');
  assert.equal(invalid.valid, false);
});

test('computeNextRuns handles UTC and half-hour Asia/Kolkata (+05:30) offsets accurately', () => {
  const base = new Date('2026-12-20T00:00:00Z');
  const istRuns = computeNextRuns('30 6 * * *', 'Asia/Kolkata', 3, base);
  assert.equal(istRuns.length, 3);

  // 06:30 IST == 01:00 UTC
  const utcParts = getZonedParts(istRuns[0], 'UTC');
  assert.equal(utcParts.hour, 1);
  assert.equal(utcParts.minute, 0);

  const istParts = getZonedParts(istRuns[0], 'Asia/Kolkata');
  assert.equal(istParts.hour, 6);
  assert.equal(istParts.minute, 30);
});

test('describeCronExpression returns readable human summary', () => {
  assert.equal(describeCronExpression('*/15 * * * *'), 'Every 15 minutes');
  assert.equal(describeCronExpression('0 9 * * MON'), 'At 09:00, on MON');
});

test('analyzeFleetCollisions detects cross-timezone thundering-herd collisions', () => {
  // 00:00 UTC === 05:30 Asia/Kolkata! Both jobs fire at the exact same instant.
  const fleet = [
    { id: 'a', name: 'UTC Backup', expression: '0 0 * * *', timeZone: 'UTC', enabled: true },
    { id: 'b', name: 'IST Digest', expression: '30 5 * * *', timeZone: 'Asia/Kolkata', enabled: true },
  ];
  const analysis = analyzeFleetCollisions(fleet, new Date('2026-12-20T00:00:00Z'), 'UTC');
  assert.equal(analysis.peakConcurrency, 2);
  assert.equal(analysis.collisionCount, 1);
  assert.equal(analysis.collisions[0].jobs.length, 2);
});

test('autoStaggerFleet eliminates minute collisions across same and cross-timezone jobs', () => {
  const collidingFleet = [
    { id: 'a', name: 'Job A', expression: '0 0 * * *', timeZone: 'UTC', enabled: true },
    { id: 'b', name: 'Job B', expression: '0 0 * * *', timeZone: 'UTC', enabled: true },
    { id: 'c', name: 'IST Job', expression: '30 5 * * *', timeZone: 'Asia/Kolkata', enabled: true },
  ];
  const staggered = autoStaggerFleet(collidingFleet, new Date('2026-12-20T00:00:00Z'));
  const after = analyzeFleetCollisions(staggered, new Date('2026-12-20T00:00:00Z'), 'UTC');
  assert.equal(after.collisionCount, 0);
  assert.equal(after.peakConcurrency, 1);
});

test('parseCrontabImport and exportCrontabText round-trip CRON_TZ blocks', () => {
  const raw = [
    'CRON_TZ=Asia/Kolkata',
    '15 8 * * MON-FRI /srv/jobs/morning-sync.sh',
    '@hourly /srv/jobs/health-ping.sh',
  ].join('\n');

  const imported = parseCrontabImport(raw, 'UTC');
  assert.equal(imported.length, 2);
  assert.equal(imported[0].timeZone, 'Asia/Kolkata');
  assert.equal(imported[0].expression, '15 8 * * MON-FRI');
  assert.equal(imported[1].expression, '0 * * * *');

  const exported = exportCrontabText(imported);
  assert.ok(exported.includes('CRON_TZ=Asia/Kolkata'));
  assert.ok(exported.includes('15 8 * * MON-FRI'));
});

test('exportGithubActionsYaml and parseGithubActionsYaml round-trip UTC schedules', () => {
  const fleet = [
    { id: '1', name: 'Nightly Backup', expression: '0 2 * * *', timeZone: 'UTC', enabled: true },
    { id: '2', name: 'Disabled Job', expression: '*/5 * * * *', timeZone: 'UTC', enabled: false },
    { id: '3', name: 'IST Digest', expression: '30 5 * * *', timeZone: 'Asia/Kolkata', enabled: true },
  ];
  const yaml = exportGithubActionsYaml(fleet);
  assert.ok(yaml.includes('schedule:'));
  assert.ok(yaml.includes("- cron: '0 2 * * *' # Nightly Backup"));
  assert.ok(yaml.includes('convert to UTC!'));
  assert.equal(yaml.includes('Disabled Job'), false);

  const imported = parseGithubActionsYaml(yaml);
  assert.equal(imported.length, 2);
  assert.equal(imported[0].name, 'Nightly Backup');
  assert.equal(imported[0].expression, '0 2 * * *');
  assert.equal(imported[0].timeZone, 'UTC');
  assert.equal(imported[1].name, 'IST Digest');
});
