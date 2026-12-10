# Engineering rules

- Repair missing registration fields with additive migrations rather than dropping submitted values; saved data must remain complete.
- Scope private operational reads to staff or explicitly linked portal records; signing in alone must not grant access to every customer.
- Keep signature operations and webhook helpers in a server-only module, dynamically imported only inside authenticated RPC handlers; provider responses, not incoming webhook snapshots, determine signature state.
- Normalize optional registration dates and international contact values through the shared registration helper; empty dates otherwise fail PostgreSQL date parsing.
- Give each content route its own metadata via the shared page metadata helper; root defaults do not identify individual screens.
- Keep recurring contract inspection appointments separate from the single capture inspection; database policies and validation enforce linked scheduling and request-only portal access.
- Derive in-app inspection reminders from persisted appointment times while the app is open, and provide calendar exports for offline reminders; do not poll the database with permanent scheduled jobs.