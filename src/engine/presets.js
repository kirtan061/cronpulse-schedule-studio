export const EXPRESSION_PRESETS = [
  { label: 'Every 15 min (Workdays)', expression: '*/15 9-18 * * MON-FRI', timeZone: 'Asia/Kolkata' },
  { label: 'Daily Midnight UTC', expression: '0 0 * * *', timeZone: 'UTC' },
  { label: 'Twice Daily Backup', expression: '30 2,14 * * *', timeZone: 'Asia/Kolkata' },
  { label: 'Weekly Monday Digest', expression: '0 9 * * MON', timeZone: 'Europe/London' },
  { label: 'First of Month Billing', expression: '0 6 1 * *', timeZone: 'America/New_York' },
];

export const INITIAL_FLEET = [
  {
    id: 'job-db-backup',
    name: 'PostgreSQL Nightly Snapshot',
    expression: '0 0 * * *',
    timeZone: 'UTC',
    enabled: true,
  },
  {
    id: 'job-billing-rollup',
    name: 'Invoice & Usage Rollup',
    expression: '0 0 * * *',
    timeZone: 'UTC',
    enabled: true,
  },
  {
    id: 'job-ist-report',
    name: 'India Operations Digest',
    expression: '30 5 * * *',
    timeZone: 'Asia/Kolkata',
    enabled: true,
  },
  {
    id: 'job-cache-warm',
    name: 'CDN & Search Index Warm',
    expression: '0 */6 * * *',
    timeZone: 'UTC',
    enabled: true,
  },
  {
    id: 'job-ssl-check',
    name: 'TLS Certificate Renewal Probe',
    expression: '15 3 * * MON-FRI',
    timeZone: 'Europe/London',
    enabled: true,
  },
];
