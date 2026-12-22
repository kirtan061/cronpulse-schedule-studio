import React, { useEffect, useMemo, useState } from 'react';
import {
  TIMEZONE_OPTIONS,
  analyzeFleetCollisions,
  autoStaggerFleet,
  computeNextRuns,
  describeCronExpression,
  exportCrontabText,
  exportGithubActionsYaml,
  formatZonedTimestamp,
  parseCronExpression,
  parseCrontabImport,
  parseGithubActionsYaml,
} from './engine/cronEngine';
import { EXPRESSION_PRESETS, INITIAL_FLEET } from './engine/presets';
import { ClockRail } from './components/ClockRail';
import { ScheduleTimeline } from './components/ScheduleTimeline';

function formatRelative(targetMs, nowMs) {
  const diffSec = Math.max(0, Math.round((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${mins}m`;
  return `in ${Math.max(1, mins)}m`;
}

const MINUTE_QUICK = ['*', '0', '*/5', '*/15', '30'];
const HOUR_QUICK = ['*', '0', '*/6', '9-17', '2,14'];
const DOW_QUICK = ['*', 'MON-FRI', 'MON', 'SAT,SUN'];

export function App() {
  const [now, setNow] = useState(() => new Date());
  const [activeView, setActiveView] = useState('console');
  const [viewTimeZone, setViewTimeZone] = useState('UTC');

  // Expression Lab state
  const [expression, setExpression] = useState(EXPRESSION_PRESETS[0].expression);
  const [sourceTz, setSourceTz] = useState(EXPRESSION_PRESETS[0].timeZone);

  // Fleet state
  const [fleet, setFleet] = useState(INITIAL_FLEET);
  const [newJob, setNewJob] = useState({ name: '', expression: '0 0 * * *', timeZone: 'UTC' });

  // Crontab / GitHub Actions YAML I/O state
  const [ioFormat, setIoFormat] = useState('crontab'); // 'crontab' | 'gha'
  const [importRaw, setImportRaw] = useState('');
  const [ioNotice, setIoNotice] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const parsedExpr = useMemo(() => parseCronExpression(expression), [expression]);
  const description = useMemo(() => describeCronExpression(expression), [expression]);

  // Memoize minute-level window start so live ticking seconds don't thrash fleet calculation
  const minuteBucketKey = Math.floor(now.getTime() / 60000);
  const windowStart = useMemo(() => new Date(minuteBucketKey * 60000), [minuteBucketKey]);

  const nextRuns = useMemo(
    () => (parsedExpr.valid ? computeNextRuns(expression, sourceTz, 8, windowStart) : []),
    [parsedExpr.valid, expression, sourceTz, windowStart],
  );

  const fleetAnalysis = useMemo(
    () => analyzeFleetCollisions(fleet, windowStart, viewTimeZone),
    [fleet, windowStart, viewTimeZone],
  );

  const setFieldPart = (index, val) => {
    const raw = parsedExpr.valid ? [...parsedExpr.rawParts] : ['0', '0', '*', '*', '*'];
    raw[index] = val;
    setExpression(raw.join(' '));
  };

  const handleAddJob = (e) => {
    e.preventDefault();
    const check = parseCronExpression(newJob.expression);
    if (!newJob.name.trim() || !check.valid) return;
    setFleet((prev) => [
      ...prev,
      {
        id: `job-${Date.now()}`,
        name: newJob.name.trim(),
        expression: check.expression,
        timeZone: newJob.timeZone,
        enabled: true,
      },
    ]);
    setNewJob((p) => ({ ...p, name: '' }));
  };

  const handleToggleJob = (id) => {
    setFleet((prev) =>
      prev.map((job) => (job.id === id ? { ...job, enabled: job.enabled === false } : job)),
    );
  };

  const handleImport = () => {
    const looksYaml = ioFormat === 'gha' || /^\s*-\s*cron:/m.test(importRaw);
    const parsedJobs = looksYaml
      ? parseGithubActionsYaml(importRaw)
      : parseCrontabImport(importRaw, viewTimeZone);
    if (parsedJobs.length === 0) {
      setIoNotice(looksYaml ? 'No valid GitHub Actions cron entries detected.' : 'No valid cron entries detected.');
      return;
    }
    setFleet((prev) => [...prev, ...parsedJobs]);
    setImportRaw('');
    setIoNotice(`Appended ${parsedJobs.length} job(s) from ${looksYaml ? 'GitHub Actions YAML' : 'crontab'}.`);
  };

  const exportedScheduleText =
    ioFormat === 'gha' ? exportGithubActionsYaml(fleet) : exportCrontabText(fleet);

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedScheduleText);
      setIoNotice(`Copied ${ioFormat === 'gha' ? 'GitHub Actions YAML' : 'crontab'} export to clipboard.`);
    } catch {
      setIoNotice('Clipboard unavailable in this browser context.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#16191D] text-[#E6E9EE]">
      <ClockRail
        now={now}
        activeView={activeView}
        onSelectView={setActiveView}
        collisionCount={fleetAnalysis.collisionCount}
        peakConcurrency={fleetAnalysis.peakConcurrency}
        activeJobCount={fleet.filter((j) => j.enabled !== false).length}
        viewTimeZone={viewTimeZone}
        onChangeViewTimeZone={setViewTimeZone}
      />

      <main className="flex-1 min-w-0 p-5 sm:p-7 space-y-6">
        {/* 01: Expression Lab */}
        {activeView === 'console' && (
          <div className="max-w-5xl space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262B33] pb-4">
              <div>
                <h1 className="text-lg font-semibold text-[#F3F4F6]">Expression Lab</h1>
                <p className="text-xs text-[#8B93A1] mt-0.5">
                  Compile a 5-field schedule and inspect exact firing instants against {viewTimeZone}.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXPRESSION_PRESETS.slice(0, 4).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setExpression(p.expression);
                      setSourceTz(p.timeZone);
                    }}
                    className="rounded border border-[#2C313A] bg-[#1C2026] px-2.5 py-1 font-mono text-[11px] text-[#9BA3B0] hover:border-[#E89B2D] hover:text-[#E89B2D] transition-colors"
                  >
                    {p.expression}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Input + Field Quick Controls */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded border border-[#262B33] bg-[#1C2026] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <label htmlFor="expr-input" className="block font-mono text-[10px] uppercase tracking-widest text-[#7E8694] mb-1.5">
                        POSIX Cron / Macro
                      </label>
                      <input
                        id="expr-input"
                        type="text"
                        spellCheck={false}
                        value={expression}
                        onChange={(e) => setExpression(e.target.value)}
                        className={`w-full rounded border px-3.5 py-2.5 font-mono text-lg font-semibold focus:outline-none ${
                          parsedExpr.valid
                            ? 'border-[#313844] bg-[#12151A] text-[#F3F4F6] focus:border-[#E89B2D]'
                            : 'border-[#7F2E23] bg-[#2B1715] text-[#FCA5A5]'
                        }`}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label htmlFor="src-tz" className="block font-mono text-[10px] uppercase tracking-widest text-[#7E8694] mb-1.5">
                        Job CRON_TZ
                      </label>
                      <select
                        id="src-tz"
                        value={sourceTz}
                        onChange={(e) => setSourceTz(e.target.value)}
                        className="w-full rounded border border-[#313844] bg-[#12151A] px-3 py-3 font-mono text-xs text-[#E6E9EE] focus:border-[#E89B2D] focus:outline-none"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz.value} value={tz.value}>
                            {tz.value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded border border-[#2C313A] bg-[#14171C] px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className={`text-sm font-medium ${parsedExpr.valid ? 'text-[#E6E9EE]' : 'text-[#FCA5A5]'}`}>
                      {description}
                    </span>
                    {parsedExpr.valid && (
                      <button
                        type="button"
                        onClick={() => {
                          setFleet((prev) => [
                            ...prev,
                            {
                              id: `job-${Date.now()}`,
                              name: `Job (${parsedExpr.expression})`,
                              expression: parsedExpr.expression,
                              timeZone: sourceTz,
                              enabled: true,
                            },
                          ]);
                          setActiveView('fleet');
                        }}
                        className="shrink-0 rounded bg-[#E89B2D] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#111317] hover:bg-[#F5AC45]"
                      >
                        + Fleet
                      </button>
                    )}
                  </div>

                  {/* Quick Field Mutators */}
                  <div className="space-y-2.5 pt-2 border-t border-[#262B33]">
                    {[
                      { label: 'Minute', idx: 0, opts: MINUTE_QUICK },
                      { label: 'Hour', idx: 1, opts: HOUR_QUICK },
                      { label: 'Weekday', idx: 4, opts: DOW_QUICK },
                    ].map((row) => (
                      <div key={row.label} className="flex flex-wrap items-center gap-2">
                        <span className="w-16 font-mono text-[10px] uppercase tracking-wider text-[#7E8694]">
                          {row.label}
                        </span>
                        {row.opts.map((opt) => {
                          const current = parsedExpr.valid && parsedExpr.rawParts[row.idx] === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setFieldPart(row.idx, opt)}
                              className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                                current
                                  ? 'border-[#E89B2D] bg-[#2B2418] text-[#E89B2D]'
                                  : 'border-[#2C313A] bg-[#16191D] text-[#9BA3B0] hover:text-[#E6E9EE]'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Next Run Schedule Tape */}
              <div className="lg:col-span-5 rounded border border-[#262B33] bg-[#1C2026] overflow-hidden">
                <div className="border-b border-[#262B33] bg-[#171A20] px-4 py-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-[#8B93A1]">
                  <span>Upcoming Triggers</span>
                  <span>{sourceTz}</span>
                </div>
                {nextRuns.length === 0 ? (
                  <p className="p-5 text-xs text-[#8B93A1]">Fix expression syntax to compute upcoming runs.</p>
                ) : (
                  <div className="divide-y divide-[#262B33] font-mono text-xs">
                    {nextRuns.map((ts, idx) => (
                      <div key={ts} className="px-4 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[#F3F4F6] font-medium">
                            {formatZonedTimestamp(ts, sourceTz)}
                          </div>
                          <div className="text-[11px] text-[#7E8694]">
                            {viewTimeZone}: {formatZonedTimestamp(ts, viewTimeZone)}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] shrink-0 ${
                            idx === 0 ? 'text-[#E89B2D] font-semibold' : 'text-[#34D399]'
                          }`}
                        >
                          {formatRelative(ts, now.getTime())}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 02: Fleet Matrix */}
        {activeView === 'fleet' && (
          <div className="max-w-6xl space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262B33] pb-4">
              <div>
                <h1 className="text-lg font-semibold text-[#F3F4F6]">Fleet Collision Matrix</h1>
                <p className="text-xs text-[#8B93A1] mt-0.5">
                  Detect exact UTC instants where schedules across timezones collide within 24h.
                </p>
              </div>
              {fleetAnalysis.collisionCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFleet((prev) => autoStaggerFleet(prev, windowStart))}
                  className="rounded bg-[#E89B2D] px-3.5 py-2 font-mono text-xs font-semibold text-[#111317] hover:bg-[#F5AC45] transition-colors"
                >
                  Auto-Stagger Offsets ({fleetAnalysis.collisionCount})
                </button>
              )}
            </div>

            <ScheduleTimeline
              fleet={fleet}
              analysis={fleetAnalysis}
              viewTimeZone={viewTimeZone}
              windowStart={windowStart}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 rounded border border-[#262B33] bg-[#1C2026] overflow-hidden">
                <div className="border-b border-[#262B33] bg-[#171A20] px-4 py-2.5 font-mono text-[10px] uppercase tracking-widest text-[#8B93A1]">
                  Registered Jobs ({fleet.length})
                </div>
                <div className="divide-y divide-[#262B33]">
                  {fleetAnalysis.jobStats.map((job) => (
                    <div
                      key={job.id}
                      className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                        job.enabled === false ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={job.enabled !== false}
                          onChange={() => handleToggleJob(job.id)}
                          aria-label={`Enable ${job.name}`}
                          className="mt-1 accent-[#E89B2D]"
                        />
                        <div>
                          <div className="text-sm font-medium text-[#F3F4F6]">{job.name}</div>
                          <div className="mt-0.5 font-mono text-xs text-[#8B93A1]">
                            <span className="text-[#E89B2D]">{job.expression}</span> · {job.timeZone} · {job.triggersIn24h}/day
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFleet((prev) => prev.filter((item) => item.id !== job.id))}
                        className="font-mono text-[11px] text-[#7E8694] hover:text-[#F87171]"
                      >
                        remove
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleAddJob}
                  className="border-t border-[#262B33] bg-[#14171C] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
                >
                  <input
                    type="text"
                    placeholder="Job name"
                    value={newJob.name}
                    onChange={(e) => setNewJob((p) => ({ ...p, name: e.target.value }))}
                    className="sm:col-span-5 rounded border border-[#2C313A] bg-[#1C2026] px-2.5 py-1.5 text-xs text-[#E6E9EE] focus:border-[#E89B2D] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="0 0 * * *"
                    value={newJob.expression}
                    onChange={(e) => setNewJob((p) => ({ ...p, expression: e.target.value }))}
                    className="sm:col-span-3 rounded border border-[#2C313A] bg-[#1C2026] px-2.5 py-1.5 font-mono text-xs text-[#E6E9EE] focus:border-[#E89B2D] focus:outline-none"
                  />
                  <select
                    value={newJob.timeZone}
                    onChange={(e) => setNewJob((p) => ({ ...p, timeZone: e.target.value }))}
                    className="sm:col-span-2 rounded border border-[#2C313A] bg-[#1C2026] px-2 py-1.5 font-mono text-[11px] text-[#E6E9EE]"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.value}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded border border-[#313844] bg-[#262B33] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#F3F4F6] hover:border-[#E89B2D]"
                  >
                    + Add
                  </button>
                </form>
              </div>

              <div className="lg:col-span-5 rounded border border-[#262B33] bg-[#1C2026] overflow-hidden">
                <div className="border-b border-[#262B33] bg-[#171A20] px-4 py-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-[#8B93A1]">
                  <span>Collision Windows</span>
                  <span>{fleetAnalysis.collisions.length}</span>
                </div>
                {fleetAnalysis.collisions.length === 0 ? (
                  <p className="p-6 text-xs text-[#34D399] font-mono">
                    OK — zero overlapping minute executions in the next 24h.
                  </p>
                ) : (
                  <div className="divide-y divide-[#262B33] max-h-96 overflow-y-auto">
                    {fleetAnalysis.collisions.slice(0, 20).map((col) => (
                      <div key={col.timestamp} className="p-4 space-y-2">
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-semibold text-[#E89B2D]">{col.formattedTime}</span>
                          <span className="text-[#F87171]">{col.count} jobs</span>
                        </div>
                        <ul className="space-y-1 text-xs text-[#C6CDD8]">
                          {col.jobs.map((j) => (
                            <li key={j.id} className="flex justify-between gap-2">
                              <span>{j.name}</span>
                              <span className="font-mono text-[11px] text-[#7E8694]">
                                {j.expression}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 03: Crontab & GitHub Actions I/O */}
        {activeView === 'io' && (
          <div className="max-w-4xl space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#262B33] pb-4">
              <div>
                <h1 className="text-lg font-semibold text-[#F3F4F6]">Schedule Import &amp; Export</h1>
                <p className="text-xs text-[#8B93A1] mt-0.5">
                  Round-trip POSIX crontab blocks or GitHub Actions <code className="font-mono text-[#E89B2D]">on.schedule</code> YAML.
                </p>
              </div>
              <div className="inline-flex rounded border border-[#2C313A] bg-[#1C2026] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setIoFormat('crontab')}
                  className={`rounded px-2.5 py-1 transition-colors ${
                    ioFormat === 'crontab' ? 'bg-[#E89B2D] text-[#111317] font-semibold' : 'text-[#9BA3B0] hover:text-white'
                  }`}
                >
                  Crontab
                </button>
                <button
                  type="button"
                  onClick={() => setIoFormat('gha')}
                  className={`rounded px-2.5 py-1 transition-colors ${
                    ioFormat === 'gha' ? 'bg-[#E89B2D] text-[#111317] font-semibold' : 'text-[#9BA3B0] hover:text-white'
                  }`}
                >
                  GitHub Actions
                </button>
              </div>
            </div>

            {ioNotice && (
              <div className="rounded border border-[#3B3322] bg-[#231F18] px-3.5 py-2 font-mono text-xs text-[#E89B2D]">
                {ioNotice}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded border border-[#262B33] bg-[#1C2026] p-4 space-y-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#7E8694]">
                  {ioFormat === 'gha' ? 'Import GitHub Actions YAML' : 'Import Crontab Lines'}
                </span>
                <textarea
                  rows={10}
                  value={importRaw}
                  onChange={(e) => setImportRaw(e.target.value)}
                  placeholder={
                    ioFormat === 'gha'
                      ? `on:\n  schedule:\n    - cron: '0 6 * * *' # Daily sync\n    - cron: '*/30 * * * *' # Health check`
                      : `CRON_TZ=Asia/Kolkata\n30 5 * * * /srv/jobs/digest.sh\n@hourly /srv/jobs/health.sh`
                  }
                  className="w-full rounded border border-[#2C313A] bg-[#111317] p-3 font-mono text-xs text-[#E6E9EE] focus:border-[#E89B2D] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleImport}
                  className="rounded bg-[#E89B2D] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#111317] hover:bg-[#F5AC45]"
                >
                  Parse &amp; Append
                </button>
              </div>

              <div className="rounded border border-[#262B33] bg-[#1C2026] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#7E8694]">
                    {ioFormat === 'gha' ? 'workflow.yml Schedule' : 'Exported Crontab'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="font-mono text-[11px] text-[#E89B2D] hover:underline"
                  >
                    copy text
                  </button>
                </div>
                <pre className="h-[214px] overflow-auto rounded border border-[#2C313A] bg-[#111317] p-3 font-mono text-xs text-[#34D399]">
                  {exportedScheduleText}
                </pre>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
