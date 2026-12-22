const MONTH_ALIASES = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

const DOW_ALIASES = {
  SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
};

const DOW_SHORT_TO_NUM = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

const MACROS = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

export const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST, +05:30)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST, +09:00)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)' },
];

const formatterCache = new Map();

function getFormatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        weekday: 'short',
        hourCycle: 'h23',
      }),
    );
  }
  return formatterCache.get(timeZone);
}

export function getZonedParts(ms, timeZone = 'UTC') {
  const parts = getFormatter(timeZone).formatToParts(new Date(ms));
  const out = {};
  for (const part of parts) {
    if (part.type === 'weekday') {
      out.dow = DOW_SHORT_TO_NUM[part.value];
    } else if (part.type !== 'literal') {
      out[part.type] = Number(part.value);
    }
  }
  if (out.hour === 24) out.hour = 0;
  return out;
}

export function formatZonedTimestamp(ms, timeZone = 'UTC') {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(new Date(ms));
}

function replaceAliases(token, aliases) {
  let out = token.toUpperCase();
  for (const [name, num] of Object.entries(aliases)) {
    out = out.replace(new RegExp(`\\b${name}\\b`, 'g'), String(num));
  }
  return out;
}

function parseField(rawField, min, max, aliases = null, normalizeSeven = false) {
  const field = aliases ? replaceAliases(rawField.trim(), aliases) : rawField.trim();
  if (!field) throw new Error('Empty cron field');

  const values = new Set();
  const segments = field.split(',');

  for (const seg of segments) {
    if (!seg) throw new Error(`Invalid empty segment in "${rawField}"`);

    const stepParts = seg.split('/');
    if (stepParts.length > 2) throw new Error(`Invalid step syntax "${seg}"`);

    const rangePart = stepParts[0];
    const step = stepParts.length === 2 ? Number(stepParts[1]) : 1;
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid step "${stepParts[1]}" in "${rawField}"`);
    }

    let start;
    let end;

    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const bounds = rangePart.split('-');
      if (bounds.length !== 2) throw new Error(`Invalid range "${rangePart}"`);
      start = Number(bounds[0]);
      end = Number(bounds[1]);
      if (!Number.isInteger(start) || !Number.isInteger(end)) {
        throw new Error(`Non-numeric range "${rangePart}"`);
      }
      if (normalizeSeven && end === 7) end = 7;
      if (start > end) throw new Error(`Range start > end in "${rangePart}"`);
    } else {
      const single = Number(rangePart);
      if (!Number.isInteger(single)) {
        throw new Error(`Invalid value "${rangePart}" in "${rawField}"`);
      }
      start = single;
      end = stepParts.length === 2 ? max : single;
    }

    const effectiveMax = normalizeSeven ? 7 : max;
    if (start < min || end > effectiveMax) {
      throw new Error(`Value out of bounds (${min}-${max}) in "${rawField}"`);
    }

    for (let v = start; v <= end; v += step) {
      values.add(normalizeSeven && v === 7 ? 0 : v);
    }
  }

  return {
    raw: rawField,
    isWildcard: field === '*',
    values,
  };
}

export function parseCronExpression(rawExpression) {
  const trimmed = (rawExpression || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a 5-field cron expression (e.g. */15 * * * *).' };
  }

  const expanded = MACROS[trimmed.toLowerCase()] || trimmed;
  const parts = expanded.split(/\s+/);
  if (parts.length !== 5) {
    return {
      valid: false,
      error: `Expected 5 fields (minute hour day month weekday), got ${parts.length}.`,
    };
  }

  try {
    const minute = parseField(parts[0], 0, 59);
    const hour = parseField(parts[1], 0, 23);
    const dayOfMonth = parseField(parts[2], 1, 31);
    const month = parseField(parts[3], 1, 12, MONTH_ALIASES);
    const dayOfWeek = parseField(parts[4], 0, 6, DOW_ALIASES, true);

    return {
      valid: true,
      expression: expanded,
      fields: { minute, hour, dayOfMonth, month, dayOfWeek },
      rawParts: parts,
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

function matchesDateParts(parsed, parts) {
  const { minute, hour, dayOfMonth, month, dayOfWeek } = parsed.fields;
  if (!month.values.has(parts.month)) return false;
  if (!hour.values.has(parts.hour)) return false;
  if (!minute.values.has(parts.minute)) return false;

  // Standard POSIX cron: if both DOM and DOW are restricted, either matching triggers
  if (!dayOfMonth.isWildcard && !dayOfWeek.isWildcard) {
    return dayOfMonth.values.has(parts.day) || dayOfWeek.values.has(parts.dow);
  }
  return dayOfMonth.values.has(parts.day) && dayOfWeek.values.has(parts.dow);
}

function matchesDayParts(parsed, parts) {
  const { dayOfMonth, month, dayOfWeek } = parsed.fields;
  if (!month.values.has(parts.month)) return false;
  if (!dayOfMonth.isWildcard && !dayOfWeek.isWildcard) {
    return dayOfMonth.values.has(parts.day) || dayOfWeek.values.has(parts.dow);
  }
  return dayOfMonth.values.has(parts.day) && dayOfWeek.values.has(parts.dow);
}

export function describeCronExpression(rawExpression) {
  const parsed = parseCronExpression(rawExpression);
  if (!parsed.valid) return parsed.error;

  const [minStr, hrStr, domStr, monStr, dowStr] = parsed.rawParts;
  const { minute, hour } = parsed.fields;

  let timeText = '';
  if (minStr === '*' && hrStr === '*') {
    timeText = 'Every minute';
  } else if (minStr.startsWith('*/') && hrStr === '*') {
    timeText = `Every ${minStr.slice(2)} minutes`;
  } else if (minStr === '0' && hrStr === '*') {
    timeText = 'Every hour on the hour';
  } else if (minStr === '0' && hrStr.startsWith('*/')) {
    timeText = `Every ${hrStr.slice(2)} hours`;
  } else if (!minute.isWildcard && !hour.isWildcard && minute.values.size === 1 && hour.values.size <= 3) {
    const mm = String([...minute.values][0]).padStart(2, '0');
    const hrs = [...hour.values].sort((a, b) => a - b).map((h) => `${String(h).padStart(2, '0')}:${mm}`);
    timeText = `At ${hrs.join(', ')}`;
  } else {
    timeText = `At minute ${minStr} of hour ${hrStr}`;
  }

  const extras = [];
  if (domStr !== '*') extras.push(`on day ${domStr} of the month`);
  if (monStr !== '*') extras.push(`in month ${monStr.toUpperCase()}`);
  if (dowStr !== '*') extras.push(`on ${dowStr.toUpperCase()}`);

  return extras.length > 0 ? `${timeText}, ${extras.join(', ')}` : timeText;
}

export function computeNextRuns(rawExpression, timeZone = 'UTC', count = 8, startDate = new Date()) {
  const parsed = parseCronExpression(rawExpression);
  if (!parsed.valid) return [];

  // Start at the next whole minute boundary
  let cursor = Math.ceil((startDate.getTime() + 1000) / 60000) * 60000;
  const maxCursor = cursor + 400 * 24 * 60 * 60 * 1000;
  const runs = [];

  while (runs.length < count && cursor <= maxCursor) {
    const parts = getZonedParts(cursor, timeZone);

    if (!matchesDayParts(parsed, parts)) {
      if (parts.hour < 22) {
        cursor += 60 * 60000;
      } else {
        cursor += 60000;
      }
      continue;
    }

    if (matchesDateParts(parsed, parts)) {
      runs.push(cursor);
    }
    cursor += 60000;
  }

  return runs;
}

export function analyzeFleetCollisions(jobs = [], windowStartDate = new Date(), viewTimeZone = 'UTC') {
  const startMs = Math.floor(windowStartDate.getTime() / 60000) * 60000;
  const minuteBuckets = new Map();
  const hourlyDensity = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    totalTriggers: 0,
    collisions: 0,
  }));

  const jobStats = [];

  for (const job of jobs) {
    if (job.enabled === false) continue;
    const parsed = parseCronExpression(job.expression);
    if (!parsed.valid) {
      jobStats.push({ ...job, valid: false, error: parsed.error, triggersIn24h: 0 });
      continue;
    }

    let triggersIn24h = 0;
    for (let m = 0; m < 1440; m += 1) {
      const ts = startMs + m * 60000;
      const jobParts = getZonedParts(ts, job.timeZone || 'UTC');
      if (matchesDateParts(parsed, jobParts)) {
        triggersIn24h += 1;
        const viewParts = getZonedParts(ts, viewTimeZone);
        hourlyDensity[viewParts.hour].totalTriggers += 1;

        if (!minuteBuckets.has(ts)) minuteBuckets.set(ts, []);
        minuteBuckets.get(ts).push(job);
      }
    }
    jobStats.push({ ...job, valid: true, triggersIn24h });
  }

  const collisions = [];
  let peakConcurrency = 0;

  for (const [ts, firingJobs] of minuteBuckets.entries()) {
    if (firingJobs.length > peakConcurrency) {
      peakConcurrency = firingJobs.length;
    }
    if (firingJobs.length >= 2) {
      const viewParts = getZonedParts(ts, viewTimeZone);
      hourlyDensity[viewParts.hour].collisions += 1;
      collisions.push({
        timestamp: ts,
        formattedTime: formatZonedTimestamp(ts, viewTimeZone),
        count: firingJobs.length,
        jobs: firingJobs.map((j) => ({ id: j.id, name: j.name, expression: j.expression, timeZone: j.timeZone })),
      });
    }
  }

  collisions.sort((a, b) => a.timestamp - b.timestamp);

  return {
    peakConcurrency,
    collisionCount: collisions.length,
    collisions,
    hourlyDensity,
    jobStats,
  };
}

export function autoStaggerFleet(jobs = [], windowStartDate = new Date()) {
  const startMs = Math.floor(windowStartDate.getTime() / 60000) * 60000;
  const before = analyzeFleetCollisions(jobs, windowStartDate, 'UTC');
  if (before.collisionCount === 0) return jobs;

  const occupiedUtcTimestamps = new Set();
  const staggered = [];

  for (const job of jobs) {
    if (job.enabled === false) {
      staggered.push(job);
      continue;
    }
    const parsed = parseCronExpression(job.expression);
    if (!parsed.valid) {
      staggered.push(job);
      continue;
    }

    const parts = [...parsed.rawParts];
    const isFixedSingleMinute = /^\d+$/.test(parts[0]);
    const tz = job.timeZone || 'UTC';

    const collectJobTimestamps = (exprObj) => {
      const timestamps = [];
      for (let m = 0; m < 1440; m += 1) {
        const ts = startMs + m * 60000;
        const jobParts = getZonedParts(ts, tz);
        if (matchesDateParts(exprObj, jobParts)) {
          timestamps.push(ts);
        }
      }
      return timestamps;
    };

    if (!isFixedSingleMinute) {
      collectJobTimestamps(parsed).forEach((ts) => occupiedUtcTimestamps.add(ts));
      staggered.push(job);
      continue;
    }

    const baseMinute = Number(parts[0]);
    let chosenExpr = parsed.expression;
    let chosenTimestamps = collectJobTimestamps(parsed);

    for (let step = 0; step < 12; step += 1) {
      const candidateMin = (baseMinute + step * 7) % 60;
      const candidateParts = [...parts];
      candidateParts[0] = String(candidateMin);
      const candidateExpr = candidateParts.join(' ');
      const candidateParsed = parseCronExpression(candidateExpr);
      const candidateTimestamps = collectJobTimestamps(candidateParsed);
      const hasOverlap = candidateTimestamps.some((ts) => occupiedUtcTimestamps.has(ts));
      if (!hasOverlap) {
        chosenExpr = candidateExpr;
        chosenTimestamps = candidateTimestamps;
        break;
      }
    }

    chosenTimestamps.forEach((ts) => occupiedUtcTimestamps.add(ts));
    staggered.push({
      ...job,
      expression: chosenExpr,
    });
  }

  return staggered;
}

export function parseCrontabImport(rawText, defaultTimeZone = 'UTC') {
  const lines = (rawText || '').split(/\r?\n/);
  const jobs = [];
  let activeTz = defaultTimeZone;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;

    const tzMatch = line.match(/^(?:CRON_TZ|TZ)\s*=\s*([^\s'"]+)/);
    if (tzMatch) {
      activeTz = tzMatch[1];
      continue;
    }

    const macroMatch = line.match(/^(@(?:yearly|annually|monthly|weekly|daily|midnight|hourly))\s+(.+)$/i);
    if (macroMatch) {
      const expr = MACROS[macroMatch[1].toLowerCase()];
      jobs.push({
        id: `imp-${Date.now()}-${i}`,
        name: macroMatch[2].slice(0, 40),
        expression: expr,
        timeZone: activeTz,
        enabled: true,
      });
      continue;
    }

    const cronMatch = line.match(/^(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/);
    if (cronMatch) {
      const parsed = parseCronExpression(cronMatch[1]);
      if (parsed.valid) {
        jobs.push({
          id: `imp-${Date.now()}-${i}`,
          name: cronMatch[2].slice(0, 40),
          expression: parsed.expression,
          timeZone: activeTz,
          enabled: true,
        });
      }
    }
  }

  return jobs;
}

export function exportCrontabText(jobs = []) {
  const lines = ['# Exported by CronPulse Schedule Studio', ''];
  for (const job of jobs) {
    if (job.enabled === false) continue;
    const slug = (job.name || 'job').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    lines.push(`CRON_TZ=${job.timeZone || 'UTC'}`);
    lines.push(`${job.expression} /usr/local/bin/${slug}.sh`);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

export function exportGithubActionsYaml(jobs = []) {
  const lines = [
    '# Generated by CronPulse Schedule Studio',
    '# Note: GitHub Actions cron schedules always evaluate in UTC.',
    'name: Scheduled Jobs',
    'on:',
    '  schedule:',
  ];
  const active = jobs.filter((job) => job.enabled !== false);
  if (active.length === 0) {
    lines.push('    # No active jobs selected');
  } else {
    for (const job of active) {
      const tzNote = job.timeZone && job.timeZone !== 'UTC' ? ` (defined in ${job.timeZone} — convert to UTC!)` : ' (UTC)';
      lines.push(`    - cron: '${job.expression}' # ${job.name || 'job'}${tzNote}`);
    }
  }
  return lines.join('\n') + '\n';
}

export function parseGithubActionsYaml(yamlText = '') {
  const lines = String(yamlText || '').split(/\r?\n/);
  const jobs = [];

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const match = raw.match(/^\s*-\s*cron:\s*(['"]?)([^'"#]+)\1(?:\s*#\s*(.+))?$/);
    if (!match) continue;
    const expr = match[2].trim();
    const parsed = parseCronExpression(expr);
    if (!parsed.valid) continue;
    const commentLabel = (match[3] || `gh-job-${jobs.length + 1}`).split('(')[0].trim();
    jobs.push({
      id: `gha-${Date.now()}-${i}`,
      name: commentLabel.slice(0, 40) || `gh-job-${jobs.length + 1}`,
      expression: parsed.expression,
      timeZone: 'UTC',
      enabled: true,
    });
  }

  return jobs;
}
