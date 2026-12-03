CREATE TABLE IF NOT EXISTS prearrival_manual_logs (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  booking_code TEXT NOT NULL,
  recipient TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'resend',
  provider_id TEXT NOT NULL,
  sent_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS
idx_prearrival_manual_logs_booking_id
ON prearrival_manual_logs (
  booking_id,
  sent_at DESC
);