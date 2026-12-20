import React, { useMemo, useState } from 'react';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Wand2,
  Download,
  Upload,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  TIMEZONE_OPTIONS,
  analyzeFleetCollisions,
  autoStaggerFleet,
  computeNextRuns,
  describeCronExpression,
  exportCrontabText,
  formatZonedTimestamp,
  parseCronExpression,
  parseCrontabImport,
} from './engine/cronEngine';
import { EXPRESSION_PRESETS, INITIAL_FLEET } from './engine/presets';

const FIELD_LABELS = [
  { key: 'minute', name: 'Minute', range: '0–59' },
  { key: 'hour', name: 'Hour', range: '0–23' },
  { key: 'dayOfMonth', name: 'Day', range: '1–31' },
  { key: 'month', name: 'Month', range: '1–12' },
  { key: 'dayOfWeek', name: 'Weekday', range: '0–6 (SUN–SAT)' },
];

export function App() {
  const [activeTab, setActiveTab] = useState('compiler');
  const [expression, setExpression] = useState(EXPRESSION_PRESETS[0].expression);
  const [sourceTz, setSourceTz] = useState(EXPRESSION_PRESETS[0].timeZone);
  const [compareTz, setCompareTz] = useState('UTC');

  const [fleet, setFleet] = useState(INITIAL_FLEET);
  const [fleetViewTz, setFleetViewTz] = useState('UTC');
  const [newJob, setNewJob] = useState({
    name: '',
    expression: '0 0 * * *',
    timeZone: 'UTC',
  });
  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState('');
  const [copiedCrontab, setCopiedCrontab] = useState(false);

  const parsedExpr = useMemo(() => parseCronExpression(expression), [expression]);
  const description = useMemo(() => describeCronExpression(expression), [expression]);
  const nextRuns = useMemo(
    () => (parsedExpr.valid ? computeNextRuns(expression, sourceTz, 8, new Date()) : []),
    [parsedExpr.valid, expression, sourceTz],
  );

  const fleetAnalysis = useMemo(
    () => analyzeFleetCollisions(fleet, new Date(), fleetViewTz),
    [fleet, fleetViewTz],
  );

  const maxHourTriggers = useMemo(
    () => Math.max(1, ...fleetAnalysis.hourlyDensity.map((h) => h.totalTriggers)),
    [fleetAnalysis.hourlyDensity],
  );

  const handleAddJob = (e) => {
    e.preventDefault();
    const trimmedName = newJob.name.trim();
    if (!trimmedName) return;
    const check = parseCronExpression(newJob.expression);
    if (!check.valid) return;

    setFleet((prev) => [
      ...prev,
      {
        id: `job-${Date.now()}`,
        name: trimmedName,
        expression: check.expression,
        timeZone: newJob.timeZone,
        enabled: true,
      },
    ]);
    setNewJob({ name: '', expression: '0 0 * * *', timeZone: newJob.timeZone });
  };

  const handleAutoStagger = () => {
    setFleet((prev) => autoStaggerFleet(prev, new Date()));
  };

  const handleImportCrontab = () => {
    const parsedJobs = parseCrontabImport(importRaw, fleetViewTz);
    if (parsedJobs.length > 0) {
      setFleet((prev) => [...prev, ...parsedJobs]);
      setImportRaw('');
      setImportOpen(false);
    }
  };

  const handleCopyCrontab = async () => {
    try {
      await navigator.clipboard.writeText(exportCrontabText(fleet));
      setCopiedCrontab(true);
      window.setTimeout(() => setCopiedCrontab(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownloadCrontab = () => {
    const text = exportCrontabText(fleet);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'crontab.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#1C1917] flex flex-col">
      {/* Swiss Light Editorial Header */}
      <header className="border-b border-[#E7E5E4] bg-white sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-[#E7E5E4] bg-[#FAFAF9] text-[#C2410C]">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[#1C1917]">CronPulse</h1>
              <p className="text-xs text-[#57534E]">
                Multi-timezone cron compiler &amp; fleet collision analyzer
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-[#E7E5E4] bg-[#FAFAF9] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('compiler')}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'compiler'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Expression Compiler
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fleet')}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'fleet'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Fleet Collisions
                {fleetAnalysis.collisionCount > 0 && (
                  <span className="rounded bg-[#FFEDD5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C2410C]">
                    {fleetAnalysis.collisionCount}
                  </span>
                )}
              </button>
            </div>

            <a
              href="https://github.com/kirtan061/cronpulse-schedule-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 rounded-md border border-[#1C1917] bg-[#1C1917] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#292524] transition-colors"
            >
              GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 space-y-6">
        {/* TAB 1: Expression Compiler */}
        {activeTab === 'compiler' && (
          <div className="space-y-6">
            <section className="rounded-lg border border-[#E7E5E4] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                  POSIX 5-Field Schedule
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EXPRESSION_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setExpression(preset.expression);
                        setSourceTz(preset.timeZone);
                      }}
                      className="rounded border border-[#E7E5E4] bg-[#FAFAF9] px-2.5 py-1 text-[11px] font-medium text-[#44403C] hover:border-[#C2410C] hover:text-[#C2410C] transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
                <div className="lg:col-span-6">
                  <label htmlFor="cron-input" className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    Cron Expression (or @daily / @hourly)
                  </label>
                  <input
                    id="cron-input"
                    type="text"
                    spellCheck={false}
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder="*/15 9-18 * * MON-FRI"
                    className={`w-full rounded-md border px-3.5 py-2.5 font-mono text-base font-medium focus:outline-none ${
                      parsedExpr.valid
                        ? 'border-[#D6D3D1] bg-[#FAFAF9] text-[#1C1917] focus:border-[#C2410C] focus:bg-white'
                        : 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  />
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="source-tz" className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    Job CRON_TZ
                  </label>
                  <select
                    id="source-tz"
                    value={sourceTz}
                    onChange={(e) => setSourceTz(e.target.value)}
                    className="w-full rounded-md border border-[#D6D3D1] bg-white px-3 py-2.5 text-xs font-medium text-[#1C1917] focus:border-[#C2410C] focus:outline-none"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="compare-tz" className="block text-xs font-semibold text-[#44403C] mb-1.5">
                    Compare In Timezone
                  </label>
                  <select
                    id="compare-tz"
                    value={compareTz}
                    onChange={(e) => setCompareTz(e.target.value)}
                    className="w-full rounded-md border border-[#D6D3D1] bg-white px-3 py-2.5 text-xs font-medium text-[#1C1917] focus:border-[#C2410C] focus:outline-none"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Human Summary Banner */}
              <div
                className={`mt-4 rounded-md border px-4 py-3 flex items-center justify-between gap-3 ${
                  parsedExpr.valid
                    ? 'border-[#E7E5E4] bg-[#FAFAF9]'
                    : 'border-[#FECACA] bg-[#FEF2F2]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {parsedExpr.valid ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                  )}
                  <p className="text-sm font-medium text-[#1C1917]">{description}</p>
                </div>
                {parsedExpr.valid && (
                  <button
                    type="button"
                    onClick={() => {
                      setFleet((prev) => [
                        ...prev,
                        {
                          id: `job-${Date.now()}`,
                          name: `Custom (${parsedExpr.expression})`,
                          expression: parsedExpr.expression,
                          timeZone: sourceTz,
                          enabled: true,
                        },
                      ]);
                      setActiveTab('fleet');
                    }}
                    className="rounded border border-[#D6D3D1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1917] hover:border-[#C2410C] hover:text-[#C2410C] shrink-0"
                  >
                    + Add to Fleet
                  </button>
                )}
              </div>

              {/* 5 Field Breakdown */}
              {parsedExpr.valid && (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {FIELD_LABELS.map((meta, idx) => {
                    const fieldObj = parsedExpr.fields[meta.key];
                    const vals = [...fieldObj.values].sort((a, b) => a - b);
                    const preview =
                      fieldObj.isWildcard
                        ? 'Any'
                        : vals.slice(0, 5).join(', ') + (vals.length > 5 ? ` (+${vals.length - 5})` : '');
                    return (
                      <div key={meta.key} className="rounded border border-[#E7E5E4] bg-white p-3">
                        <div className="flex items-center justify-between text-[11px] text-[#78716C]">
                          <span className="font-semibold uppercase tracking-wide">{meta.name}</span>
                          <span className="font-mono">{meta.range}</span>
                        </div>
                        <p className="mt-1.5 font-mono text-sm font-semibold text-[#C2410C]">
                          {parsedExpr.rawParts[idx]}
                        </p>
                        <p className="mt-1 text-[11px] font-mono text-[#57534E] truncate">
                          {preview}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Next 8 Trigger Executions */}
            {parsedExpr.valid && (
              <section className="rounded-lg border border-[#E7E5E4] bg-white overflow-hidden">
                <div className="border-b border-[#E7E5E4] bg-[#FAFAF9] px-5 py-3 flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                    Next 8 Scheduled Executions
                  </h2>
                  <span className="font-mono text-[11px] text-[#78716C]">
                    {sourceTz} → {compareTz}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E7E5E4] text-[#57534E]">
                      <tr>
                        <th className="px-5 py-2.5 font-semibold">#</th>
                        <th className="px-5 py-2.5 font-semibold">Trigger Time ({sourceTz})</th>
                        <th className="px-5 py-2.5 font-semibold">Converted ({compareTz})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5F5F4] font-mono">
                      {nextRuns.map((ts, idx) => (
                        <tr key={ts} className="hover:bg-[#FAFAF9]">
                          <td className="px-5 py-2.5 text-[#78716C]">{idx + 1}</td>
                          <td className="px-5 py-2.5 font-medium text-[#1C1917]">
                            {formatZonedTimestamp(ts, sourceTz)}
                          </td>
                          <td className="px-5 py-2.5 text-[#0F766E]">
                            {formatZonedTimestamp(ts, compareTz)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: Fleet Collisions */}
        {activeTab === 'fleet' && (
          <div className="space-y-6">
            {/* Summary & Actions Strip */}
            <section className="rounded-lg border border-[#E7E5E4] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                      Active Jobs
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#1C1917]">
                      {fleet.filter((j) => j.enabled !== false).length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                      Peak Concurrency
                    </p>
                    <p
                      className={`mt-1 font-mono text-2xl font-bold ${
                        fleetAnalysis.peakConcurrency > 1 ? 'text-[#C2410C]' : 'text-[#0F766E]'
                      }`}
                    >
                      {fleetAnalysis.peakConcurrency}x
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                      24h Collision Minutes
                    </p>
                    <p
                      className={`mt-1 font-mono text-2xl font-bold ${
                        fleetAnalysis.collisionCount > 0 ? 'text-[#C2410C]' : 'text-[#0F766E]'
                      }`}
                    >
                      {fleetAnalysis.collisionCount}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Fleet display timezone"
                    value={fleetViewTz}
                    onChange={(e) => setFleetViewTz(e.target.value)}
                    className="rounded-md border border-[#D6D3D1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1917]"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        View: {tz.value}
                      </option>
                    ))}
                  </select>

                  {fleetAnalysis.collisionCount > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoStagger}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#C2410C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9A3412] transition-colors"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Stagger Offsets
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setImportOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3D1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#FAFAF9]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#57534E]" />
                    Import Crontab
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyCrontab}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3D1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#FAFAF9]"
                  >
                    {copiedCrontab ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#57534E]" />
                        Copy Crontab
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadCrontab}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3D1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#FAFAF9]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#57534E]" />
                    Export
                  </button>
                </div>
              </div>

              {importOpen && (
                <div className="mt-4 pt-4 border-t border-[#E7E5E4] space-y-2.5">
                  <label className="block text-xs font-semibold text-[#44403C]">
                    Paste crontab lines (supports CRON_TZ=... and @daily/@hourly macros)
                  </label>
                  <textarea
                    rows={4}
                    value={importRaw}
                    onChange={(e) => setImportRaw(e.target.value)}
                    placeholder={`CRON_TZ=Asia/Kolkata\n30 5 * * * /srv/scripts/daily-digest.sh\n0 * * * * /srv/scripts/ping.sh`}
                    className="w-full rounded-md border border-[#D6D3D1] bg-[#FAFAF9] p-3 font-mono text-xs text-[#1C1917] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleImportCrontab}
                      className="rounded-md bg-[#1C1917] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#292524]"
                    >
                      Parse &amp; Append Jobs
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportOpen(false)}
                      className="rounded-md border border-[#D6D3D1] px-3 py-1.5 text-xs font-medium text-[#57534E]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* 24-Hour Trigger Density Bar Chart */}
              <div className="mt-6 pt-5 border-t border-[#E7E5E4]">
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="font-semibold text-[#1C1917]">
                    24-Hour Trigger Density ({fleetViewTz})
                  </span>
                  <div className="flex items-center gap-4 text-[#57534E]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" /> Clean
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#C2410C]" /> Has Collision
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-28 border-b border-[#E7E5E4] pb-2">
                  {fleetAnalysis.hourlyDensity.map((bucket) => {
                    const heightPct =
                      bucket.totalTriggers > 0
                        ? Math.max(12, Math.round((bucket.totalTriggers / maxHourTriggers) * 100))
                        : 4;
                    return (
                      <div
                        key={bucket.hour}
                        title={`${bucket.label} — ${bucket.totalTriggers} runs (${bucket.collisions} collision mins)`}
                        className="flex flex-col items-center justify-end h-full gap-1"
                      >
                        <div className="w-full flex items-end justify-center h-20">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t ${
                              bucket.collisions > 0
                                ? 'bg-[#C2410C]'
                                : bucket.totalTriggers > 0
                                  ? 'bg-[#0F766E]'
                                  : 'bg-[#E7E5E4]'
                            }`}
                          />
                        </div>
                        <span className="font-mono text-[9px] text-[#78716C]">
                          {String(bucket.hour).padStart(2, '0')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Fleet Jobs + Detected Collisions */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left: Job Roster */}
              <section className="lg:col-span-7 rounded-lg border border-[#E7E5E4] bg-white p-5 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                  Scheduled Fleet ({fleet.length})
                </h2>

                <div className="divide-y divide-[#F5F5F4]">
                  {fleetAnalysis.jobStats.map((job) => (
                    <div key={job.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">{job.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs">
                          <span className="rounded bg-[#FAFAF9] border border-[#E7E5E4] px-2 py-0.5 text-[#C2410C]">
                            {job.expression}
                          </span>
                          <span className="text-[#57534E]">{job.timeZone}</span>
                          <span className="text-[#78716C]">• {job.triggersIn24h} runs/24h</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={`Delete ${job.name}`}
                        onClick={() => setFleet((prev) => prev.filter((item) => item.id !== job.id))}
                        className="rounded p-1.5 text-[#78716C] hover:bg-[#FEE2E2] hover:text-[#DC2626] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Job Form */}
                <form
                  onSubmit={handleAddJob}
                  className="pt-4 border-t border-[#E7E5E4] grid grid-cols-1 gap-2 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    placeholder="Job name (e.g. Redis Cache Purge)"
                    value={newJob.name}
                    onChange={(e) => setNewJob((p) => ({ ...p, name: e.target.value }))}
                    className="sm:col-span-5 rounded-md border border-[#D6D3D1] px-3 py-2 text-xs focus:border-[#C2410C] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="0 0 * * *"
                    value={newJob.expression}
                    onChange={(e) => setNewJob((p) => ({ ...p, expression: e.target.value }))}
                    className="sm:col-span-3 rounded-md border border-[#D6D3D1] px-3 py-2 font-mono text-xs focus:border-[#C2410C] focus:outline-none"
                  />
                  <select
                    value={newJob.timeZone}
                    onChange={(e) => setNewJob((p) => ({ ...p, timeZone: e.target.value }))}
                    className="sm:col-span-2 rounded-md border border-[#D6D3D1] bg-white px-2 py-2 text-xs focus:border-[#C2410C] focus:outline-none"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.value}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-md bg-[#1C1917] px-3 py-2 text-xs font-semibold text-white hover:bg-[#292524]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </form>
              </section>

              {/* Right: Collision Log */}
              <section className="lg:col-span-5 rounded-lg border border-[#E7E5E4] bg-white overflow-hidden">
                <div className="border-b border-[#E7E5E4] bg-[#FAFAF9] px-5 py-3 flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                    Detected Collisions
                  </h2>
                  <span className="font-mono text-xs text-[#78716C]">
                    {fleetAnalysis.collisions.length} windows
                  </span>
                </div>

                {fleetAnalysis.collisions.length === 0 ? (
                  <div className="p-8 text-center">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-[#0F766E]" />
                    <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                      Zero overlapping triggers in 24h
                    </p>
                    <p className="mt-1 text-xs text-[#57534E]">
                      All scheduled jobs fire on distinct minutes across timezones.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F5F5F4] max-h-[420px] overflow-y-auto">
                    {fleetAnalysis.collisions.slice(0, 25).map((col) => (
                      <div key={col.timestamp} className="p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold text-[#C2410C]">
                            {col.formattedTime}
                          </span>
                          <span className="rounded bg-[#FFEDD5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C2410C]">
                            {col.count} concurrent
                          </span>
                        </div>
                        <ul className="space-y-1">
                          {col.jobs.map((j) => (
                            <li key={j.id} className="text-xs text-[#44403C] flex items-center justify-between">
                              <span>{j.name}</span>
                              <span className="font-mono text-[11px] text-[#78716C]">
                                {j.expression} ({j.timeZone})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
