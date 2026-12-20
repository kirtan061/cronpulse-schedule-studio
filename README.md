# CronPulse — Multi-Timezone Cron Compiler & Fleet Collision Analyzer

A browser-native schedule workbench for compiling POSIX 5-field cron expressions across IANA timezones (`UTC`, `Asia/Kolkata`, `Europe/London`, `America/New_York`, `Asia/Tokyo`, etc.) and spotting cross-timezone thundering-herd collisions across a fleet of jobs.

## Live Demo
- https://kirtan061.github.io/cronpulse-schedule-studio/

## Features
- **POSIX Cron Compiler & Field Breakdown**: Supports wildcards, ranges, steps, lists, `MON-FRI` / `JAN-DEC` aliases, and `@hourly`/`@daily`/`@weekly`/`@monthly` macros with live English descriptions.
- **Half-Hour & DST-Accurate Timezone Stepper**: Uses `Intl.DateTimeFormat` to simulate the next 8 runs in the job's `CRON_TZ` and compare them side-by-side against another timezone (such as `Asia/Kolkata` `+05:30` vs `UTC`).
- **24-Hour Fleet Collision Analyzer**: Detects exact UTC minutes where multiple jobs across different timezones fire simultaneously (for example `0 0 * * * UTC` colliding with `30 5 * * * Asia/Kolkata`).
- **Auto-Stagger & Crontab Round-Trip**: Spreads colliding minute offsets automatically, imports `CRON_TZ` crontab snippets, and exports clean staggered `crontab` files.

## Run & Test Locally
```bash
npm install
npm test
npm run dev
```
