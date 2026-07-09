# Architecture — ArcVault Intake Triage

## System design

The pipeline is a single n8n workflow with one entry point and one exit point. A webhook (`POST /arcvault-intake`) accepts `{ id, source, raw_message }` from any upstream channel — the assessment simulates email/web-form/portal with `scripts/batch_send.js`, but in production each channel's own integration (Gmail trigger, Typeform webhook, Zendesk webhook) would normalize into this same shape before hitting the same endpoint. That's the one architectural decision I'd defend hardest: channel-specific ingestion logic should live outside the triage workflow, not inside it, so adding a fourth channel never means touching classification or routing.

From there the flow is linear: normalize → classify (LLM) → enrich (LLM) → route + escalate (deterministic code) → persist (Google Sheets) → notify (Webhook.site, escalations only) → respond. Classification and enrichment are two separate LLM calls rather than one combined prompt — see [prompts/classification.md](prompts/classification.md) and [prompts/enrichment.md](prompts/enrichment.md) for why. Routing and escalation are **not** an LLM call at all; they're a plain Code node running a lookup table and three threshold checks. An LLM is the right tool for "what category is this" because that's a judgment call over unstructured text. It's the wrong tool for "which queue does a Bug Report go to" — that's a static fact I already know, and asking a model to re-derive it on every request adds latency, cost, and a new failure mode (the model routes inconsistently) for zero benefit.

State lives in exactly two places: the n8n execution context while a record is mid-flight (ephemeral, one request at a time), and Google Sheets once a record lands (durable, human-readable, the system of record for this assessment's scale). There's no database and no message queue — at 5 requests a day that would be over-engineering; at production volume, see below.

## Routing logic

Each `category` maps to a default queue:

| Category | Default queue | Rationale |
|---|---|---|
| Bug Report | Engineering | Something is broken; engineering owns the fix |
| Incident/Outage | Engineering | Same owner as Bug Report, but treated separately because outage detection has its own escalation path (see below) regardless of confidence |
| Feature Request | Product | Roadmap decisions, not a fire to put out |
| Billing Issue | Billing | Contract/invoice disputes need someone with billing-system access |
| Technical Question | IT-Security *or* Product | Split by content: if the message mentions SSO/Okta/SAML/auth/security, it goes to IT-Security (they own auth integrations); otherwise Product (general "can it do X" questions) |

The Technical Question split is the one non-obvious routing rule, and it's a keyword check on the raw message rather than a fifth LLM-assigned field, because it's cheap, auditable in one line, and doesn't need the nuance an LLM call would justify. I'd revisit this only if the keyword list started missing real cases in production.

Any of the three destination queues (Engineering, Product, Billing, IT-Security) is a *default*, not a guarantee — escalation, described next, overrides it.

## Escalation logic

A record escalates — flagged `true`, routed to the **Escalation** queue instead of its default — if any of three conditions hold:

1. **Confidence below 70%.** This is the assessment's explicit threshold, and I treat it literally: if the model isn't confident in its own category assignment, auto-routing on that assignment is worse than asking a human to look. Sample record #3 (the invoice dispute) escalates on this path — the model can state what the customer *claims* but can't verify their actual contract rate, so 0.62 confidence is the honest number, not a bug to fix.
2. **Outage-language keyword match**, restricted to messages that combine an outage-shaped phrase ("stopped loading," "down," "outage") *with* a multi-user signal ("multiple users," "all users"). I deliberately didn't fire on either signal alone — "it's down for me" from one user is a normal Bug Report, not an incident, and firing on any mention of "down" would make the Escalation queue noisy enough that a human stops trusting it. Sample record #5 escalates here.
3. **Billing discrepancy over $500**, computed by diffing the two largest dollar amounts mentioned in the message. This is a coarse heuristic (it doesn't understand *why* the amounts differ), which is exactly the point — it's a tripwire for "there's real money on the table, don't let a queue misroute this," not a billing engine.

Escalation is deliberately checked *after* classification+enrichment, not instead of them — an escalated record still carries a full category, priority, and summary, because the human reviewing it in the Escalation queue shouldn't have to re-read the raw message to get oriented. It just skips automated routing to the default queue.

## What I'd do differently at production scale

**Reliability.** The two LLM HTTP Request nodes already retry (2 attempts, 1s backoff) and the classify step has a Groq fallback branch on error — but there's no dead-letter queue. At real volume I'd add one: any record that fails both providers, or fails JSON parsing twice, lands in a "Needs Manual Classification" sheet tab instead of silently dropping, and a human (or a nightly re-run job) clears it. I'd also move off Google Sheets as the system of record — it's a fine demo/read layer, but it's not built for concurrent writes at volume; a real Postgres table (or even Airtable at moderate scale) behind the same Sheets-shaped read view would remove the risk of two concurrent workflow executions racing on the same append.

**Cost.** Two LLM calls per record is fine at 5/day; at thousands/day I'd cache classification for near-duplicate messages (a lot of inbound support traffic is genuinely repetitive — "can't log in," "SSO question" — and an embedding-similarity cache against recently-classified messages would cut a meaningful fraction of calls before they hit the model at all). I'd also batch: n8n's webhook-per-message model is simple but each invocation pays full function/cold-start overhead; a queue-and-batch-process pattern (SQS/Pub-Sub feeding a worker that classifies in batches of 10-20) amortizes that.

**Latency.** Right now a caller waits synchronously for both LLM calls plus the Sheets writes before getting a response. That's acceptable for a demo but wrong for production: the webhook should acknowledge receipt immediately (202-style response with a tracking id) and process asynchronously, with the caller polling or receiving a callback. This also decouples "customer's system got a fast ack" from "triage took 3 seconds because Gemini was slow," which matters once you have SLAs.

## Phase 2

If I had another week: a feedback loop where a human correcting a queue assignment in the Escalation review UI writes back to a small labeled dataset, and periodically I'd review disagreement patterns between the model and humans to refine the classification few-shot examples — a lightweight version of the same idea as RLHF, without needing to actually fine-tune anything. I'd add a Slack/email notification on escalation (currently it's a Webhook.site capture standing in for "a real system gets pinged"; a real Slack incoming-webhook call from the same node is a ten-minute change). And I'd add confidence calibration tracking: log predicted confidence against whether a human later overrode the classification, and plot the two against each other — if 0.85-confidence predictions are only right 60% of the time, the escalation threshold is wrong and I'd want the data to say so before a customer does.
