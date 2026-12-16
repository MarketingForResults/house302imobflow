# Engineering rules

- Repair missing registration fields with additive migrations rather than dropping submitted values; saved data must remain complete.
- Scope private operational reads to staff or explicitly linked portal records; signing in alone must not grant access to every customer.
- Keep signature operations and webhook helpers in a server-only module, dynamically imported only inside authenticated RPC handlers; provider responses, not incoming webhook snapshots, determine signature state.
- Normalize optional registration dates and international contact values through the shared registration helper; empty dates otherwise fail PostgreSQL date parsing.
- Give each content route its own metadata via the shared page metadata helper; root defaults do not identify individual screens.
- Keep recurring contract inspection appointments separate from the single capture inspection; database policies and validation enforce linked scheduling and request-only portal access.
- Derive in-app inspection reminders from persisted appointment times while the app is open, and provide calendar exports for offline reminders; do not poll the database with permanent scheduled jobs.
- Enforce protected financial and administrative fields with database triggers; browser controls alone do not prevent direct writes.
- Keep the final-opinion inspection guard in a separate trigger from report-release logic so imported migrations cannot remove existing review permissions.
- Keep internal documentation in a server-only module and return it only after validating the caller's master role; restricted copy must not ship in public assets.
- Bind outbound invitation and signature recipients to persisted linked contacts; request-provided destinations are not an authorization source.
- Authenticate signature callbacks with a configured shared secret before reading their bodies; unconfigured callbacks must fail closed.
- Neutralize formula-leading text in spreadsheet exports while preserving numeric amounts; financial report downloads must not execute stored input.
- Enforce unavailable integration guards in send, save and enable server actions; disabled interface controls are not an outbound security boundary.
- Keep property inspection photos and addresses restricted; do not apply public-read gallery policies without explicit new authorization from House 302.
