import React from 'react';
import { TIMEZONE_OPTIONS } from '../engine/cronEngine';

function readClock(date, timeZone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function readDate(date, timeZone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function ClockRail({
  now,
  activeView,
  onSelectView,
  collisionCount,
  peakConcurrency,
  activeJobCount,
  viewTimeZone,
  onChangeViewTimeZone,
}) {
  const navItems = [
    { id: 'console', index: '01', label: 'Expression Lab' },
    {
      id: 'fleet',
      index: '02',
      label: 'Fleet Matrix',
      badge: collisionCount > 0 ? collisionCount : null,
    },
    { id: 'io', index: '03', label: 'Crontab I/O' },
  ];

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-[#111317] border-b lg:border-b-0 lg:border-r border-[#262B33] flex flex-col justify-between">
      <div>
        {/* Brand Masthead */}
        <div className="px-5 py-5 border-b border-[#262B33]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-sm font-bold tracking-wider uppercase text-[#F3F4F6]">
              CRONPULSE
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#23272F] text-[#E89B2D] border border-[#3B3322]">
              POSIX
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#8B93A1]">
            Chronometer &amp; job collision console
          </p>
        </div>

        {/* Live Dual Clocks */}
        <div className="grid grid-cols-2 lg:grid-cols-1 divide-x lg:divide-x-0 lg:divide-y divide-[#262B33] border-b border-[#262B33]">
          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-[#7E8694]">
              <span>UTC</span>
              <span>{readDate(now, 'UTC')}</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#F3F4F6] tabular-nums">
              {readClock(now, 'UTC')}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-[#E89B2D]">
              <span>IST (+05:30)</span>
              <span className="text-[#7E8694]">{readDate(now, 'Asia/Kolkata')}</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#E89B2D] tabular-nums">
              {readClock(now, 'Asia/Kolkata')}
            </div>
          </div>
        </div>

        {/* Vertical Rail Navigation */}
        <nav aria-label="Console views" className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`flex items-center justify-between gap-3 rounded px-3 py-2.5 text-left text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1D2229] text-[#F3F4F6] border-l-2 border-[#E89B2D]'
                    : 'text-[#8B93A1] hover:bg-[#191D23] hover:text-[#E6E9EE] border-l-2 border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={`font-mono text-[10px] ${active ? 'text-[#E89B2D]' : 'text-[#5E6572]'}`}>
                    {item.index}
                  </span>
                  {item.label}
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="rounded bg-[#3B1E1A] border border-[#7F2E23] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F87171]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Reference TZ Selector */}
        <div className="hidden lg:block px-5 py-4 border-t border-[#262B33]">
          <label
            htmlFor="rail-tz"
            className="block font-mono text-[10px] uppercase tracking-widest text-[#7E8694] mb-1.5"
          >
            Display Timezone
          </label>
          <select
            id="rail-tz"
            value={viewTimeZone}
            onChange={(e) => onChangeViewTimeZone(e.target.value)}
            className="w-full rounded border border-[#2C313A] bg-[#181B21] px-2.5 py-1.5 font-mono text-[11px] text-[#E6E9EE] focus:border-[#E89B2D] focus:outline-none"
          >
            {TIMEZONE_OPTIONS.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.value}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="hidden lg:block px-5 py-4 border-t border-[#262B33] space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#7E8694]">Active Jobs</span>
          <span className="font-mono font-semibold text-[#E6E9EE]">{activeJobCount}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7E8694]">Peak Concurrency</span>
          <span
            className={`font-mono font-semibold ${
              peakConcurrency > 1 ? 'text-[#F87171]' : 'text-[#34D399]'
            }`}
          >
            {peakConcurrency}x
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7E8694]">24h Overlaps</span>
          <span
            className={`font-mono font-semibold ${
              collisionCount > 0 ? 'text-[#E89B2D]' : 'text-[#34D399]'
            }`}
          >
            {collisionCount}
          </span>
        </div>
        <div className="pt-2 border-t border-[#262B33]">
          <a
            href="https://github.com/kirtan061/cronpulse-schedule-studio"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[11px] text-[#8B93A1] hover:text-[#E89B2D] transition-colors"
          >
            source: kirtan061/cronpulse ↗
          </a>
        </div>
      </div>
    </aside>
  );
}
