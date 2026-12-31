# Incident Retro — Checkout API

## Summary

On Monday the checkout API returned elevated 5xx responses for **18 minutes**. This note captures what happened and what we are changing.

## Timeline

- 09:12 UTC — deploy of payment-service v2.14
- 09:14 — error-rate alert fires (5xx > 2%)
- 09:31 — rollback completed, error rate back to baseline

## What went well

- *Fast* detection via the error-rate alert
- Rollback runbook was accurate
- Customer support was informed within 10 minutes

## Action items

1. Add a canary stage to the deploy pipeline
2. Pin the downstream client version explicitly
3. Add a dashboard panel for checkout latency

> Note: items 1 and 3 are scheduled for this sprint.
