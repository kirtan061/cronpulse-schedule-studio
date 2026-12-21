# cronpulse

Browser-based POSIX cron compiler and cross-timezone collision console. Useful when you run scheduled jobs across UTC and regional offsets like `Asia/Kolkata` (`+05:30`) and want to catch overlapping triggers before they hit the same database at once.

Live app: https://kirtan061.github.io/cronpulse-schedule-studio/

### What's inside
- Live ticking dual world clocks (`UTC` and `IST`) in the side rail
- 5-field POSIX + `@macro` expression lab with quick field selectors and relative countdowns (`in 42m`, `in 3h 10m`)
- Clickable 24-hour trigger density chart showing exact firing minutes per hour
- Cross-timezone collision detector with one-click minute offset staggering
- `CRON_TZ` crontab import/export

### Local dev
```bash
npm install
npm test
npm run dev
```
