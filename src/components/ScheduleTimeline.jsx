import React, { useState } from 'react';
import { getZonedParts, parseCronExpression } from '../engine/cronEngine';

export function ScheduleTimeline({ fleet, analysis, viewTimeZone, windowStart }) {
  const [selectedHour, setSelectedHour] = useState(null);
  const maxTriggers = Math.max(1, ...analysis.hourlyDensity.map((h) => h.totalTriggers));

  const jobsFiringInHour = (hour) => {
    if (hour === null) return [];
    const startMs = Math.floor(windowStart.getTime() / 60000) * 60000;
    const hits = [];

    for (const job of fleet) {
      if (job.enabled === false) continue;
      const parsed = parseCronExpression(job.expression);
      if (!parsed.valid) continue;
      const minutes = [];
      for (let m = 0; m < 1440; m += 1) {
        const ts = startMs + m * 60000;
        const vp = getZonedParts(ts, viewTimeZone);
        if (vp.hour !== hour) continue;
        const jp = getZonedParts(ts, job.timeZone || 'UTC');
        const domWild = parsed.fields.dayOfMonth.isWildcard;
        const dowWild = parsed.fields.dayOfWeek.isWildcard;
        const dayOk =
          !domWild && !dowWild
            ? parsed.fields.dayOfMonth.values.has(jp.day) || parsed.fields.dayOfWeek.values.has(jp.dow)
            : parsed.fields.dayOfMonth.values.has(jp.day) && parsed.fields.dayOfWeek.values.has(jp.dow);
        if (
          dayOk &&
          parsed.fields.month.values.has(jp.month) &&
          parsed.fields.hour.values.has(jp.hour) &&
          parsed.fields.minute.values.has(jp.minute)
        ) {
          minutes.push(String(vp.minute).padStart(2, '0'));
        }
      }
      if (minutes.length > 0) {
        hits.push({ ...job, minutes: [...new Set(minutes)].sort() });
      }
    }
    return hits;
  };

  const hourDetail = jobsFiringInHour(selectedHour);

  return (
    <div className="rounded border border-[#262B33] bg-[#1C2026] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-[#E6E9EE]">
            24-Hour Trigger Matrix ({viewTimeZone})
          </h2>
          <p className="mt-0.5 text-xs text-[#8B93A1]">
            Click any hour bar to inspect exact minute offsets firing in that slot.
          </p>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px] text-[#8B93A1]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#34D399]" /> Clear
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#E89B2D]" /> Collision
          </span>
        </div>
      </div>

      <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-32 pt-2 border-b border-[#262B33] pb-2">
        {analysis.hourlyDensity.map((bucket) => {
          const active = selectedHour === bucket.hour;
          const pct =
            bucket.totalTriggers > 0
              ? Math.max(14, Math.round((bucket.totalTriggers / maxTriggers) * 100))
              : 5;
          return (
            <button
              key={bucket.hour}
              type="button"
              onClick={() => setSelectedHour(active ? null : bucket.hour)}
              title={`${bucket.label} — ${bucket.totalTriggers} runs (${bucket.collisions} collisions)`}
              className={`flex flex-col items-center justify-end h-full gap-1.5 rounded-t px-0.5 pt-1 transition-colors ${
                active ? 'bg-[#262C36]' : 'hover:bg-[#232831]'
              }`}
            >
              <div className="w-full flex items-end h-20">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-sm transition-all ${
                    bucket.collisions > 0
                      ? 'bg-[#E89B2D]'
                      : bucket.totalTriggers > 0
                        ? 'bg-[#34D399]'
                        : 'bg-[#2C313A]'
                  }`}
                />
              </div>
              <span
                className={`font-mono text-[10px] ${
                  active ? 'text-[#E89B2D] font-bold' : 'text-[#6B7280]'
                }`}
              >
                {String(bucket.hour).padStart(2, '0')}
              </span>
            </button>
          );
        })}
      </div>

      {selectedHour !== null && (
        <div className="rounded border border-[#2C313A] bg-[#14171C] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#E89B2D]">
              Hour {String(selectedHour).padStart(2, '0')}:00–{String(selectedHour).padStart(2, '0')}:59 ({viewTimeZone})
            </span>
            <button
              type="button"
              onClick={() => setSelectedHour(null)}
              className="font-mono text-[11px] text-[#8B93A1] hover:text-[#E6E9EE]"
            >
              close
            </button>
          </div>
          {hourDetail.length === 0 ? (
            <p className="text-xs text-[#8B93A1]">No jobs trigger during this hour.</p>
          ) : (
            <div className="space-y-1.5">
              {hourDetail.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                >
                  <span className="text-[#E6E9EE]">{item.name}</span>
                  <span className="text-[#8B93A1]">
                    min :{item.minutes.slice(0, 8).join(', :')}
                    {item.minutes.length > 8 ? ` (+${item.minutes.length - 8})` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
