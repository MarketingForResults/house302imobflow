# Inspection Notifications — House302 ImobFlow

Edge Function dispatcher to deliver inspection appointment events by email (Resend) and WhatsApp Cloud API (Meta).

## Secrets

Configure in Supabase Dashboard → Edge Functions → Secrets (do not commit real credentials):

- `INTERNAL_NOTIFICATIONS_SECRET`: strong random secret used by trusted server-side scheduler.
- `RESEND_API_KEY`: Resend API key.
- `RESEND_FROM_EMAIL`: verified sender address/domain in Resend.
- `META_WHATSAPP_TOKEN`: Meta WhatsApp Cloud API access token.
- `META_WHATSAPP_PHONE_NUMBER_ID`: WhatsApp Business phone-number ID.
- `META_WHATSAPP_TEMPLATE_NAME`: approved message template name.
- `META_WHATSAPP_TEMPLATE_LANGUAGE`: template locale, default `pt_BR`.

WhatsApp sends a template with four body variables in this order: event label, property code, date/time, assigned broker. The template must be approved and match this structure. Use Meta's current API version/endpoint policy when deploying.

## Request contract

Invoke this function only from trusted server-side code with header `Authorization: Bearer <INTERNAL_NOTIFICATIONS_SECRET>`. It accepts POST JSON:

```json
{
  "event": "reminder",
  "appointment": {
    "property_code": "IMB-00023",
    "property_address": "Lagoa Santa/MG",
    "scheduled_at": "2026-12-20T13:00:00-03:00",
    "broker_name": "Corretor responsável",
    "notes": "Levar checklist"
  },
  "recipients": [
    { "name": "Pessoa destinatária", "email": "pessoa@example.com", "phone": "5531999999999", "role": "tenant" }
  ]
}
```

Events: `scheduled`, `reminder`, `rescheduled`, `cancelled`.

## Current scope / follow-up

This function is the delivery layer. The appointment database scheduler still needs to be connected to it: an authenticated server-side job should select due reminders, resolve recipients according to appointment/property/contract relationships (admin, assigned broker, owner, tenant), and invoke this function. Do not resolve recipients or dispatch from browser code. Ensure idempotency/outbox tracking before enabling production Cron to avoid duplicate notifications.

No credentials are included, and no messages are sent until secrets are configured and the server-side scheduler is connected.
