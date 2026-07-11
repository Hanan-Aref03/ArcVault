# ArcVault Intake Triage

An agentic intake pipeline that classifies, enriches, routes, and escalates unstructured customer requests (email / web form / support portal) for a fictional B2B company, ArcVault — built for the Valsoft AI Engineer technical assessment.

Five raw messages in, five structured, queue-routed, escalation-aware records out. No human touches the sorting step.

## Why it's built this way

The brief asks for classification, enrichment, routing, and escalation as four *logically* distinct steps, but that doesn't mean four independent services. A single orchestration layer (n8n) calling a single LLM twice — once for classification, once for enrichment — keeps the system auditable end-to-end in one canvas, while still giving each prompt a narrow, single-responsibility job. Routing and escalation are deterministic code, not a third LLM call: they're a lookup table and a handful of threshold checks, and deterministic logic is cheaper, faster, and easier to unit test than another model round-trip. See [architecture.md](architecture.md) for the full reasoning.

## Architecture

```
  Email / Web Form / Portal
  (batch_send.js simulates the three intake channels)
              │
              │  POST { id, source, raw_message }
              ▼
  ┌──────────────────────────┐
  │  n8n Webhook · Intake     │
  └──────────────┬────────────┘
                 ▼
  ┌──────────────────────────┐
  │  Normalize Payload        │
  └──────────────┬────────────┘
                 ▼
  ┌──────────────────────────┐
  │  LLM · Classify            │  → category, priority, confidence
  │  Gemini 2.0 Flash           │
  │  (fallback: Groq/Llama 3.3) │
  └──────────────┬────────────┘
                 ▼
  ┌──────────────────────────┐
  │  LLM · Enrich               │  → core_issue, identifiers,
  │  Gemini 2.0 Flash            │    urgency_signal, summary
  └──────────────┬────────────┘
                 ▼
  ┌──────────────────────────┐
  │  Route + Escalation Check   │  deterministic Code node —
  │  (plain code, not an LLM)   │  category→queue lookup +
  └──────────────┬────────────┘  confidence/keyword/$ thresholds
                 ▼
        escalation_flag?
        ┌────────┴────────┐
       yes                 no
        │                   │
        ▼                   ▼
  ┌─────────────┐   ┌─────────────────┐
  │ Webhook.site │   │  Google Sheets    │
  │ (escalation  │   │  "Triage Records" │
  │  queue sim)  │   │  tab, routed by   │
  └──────┬───────┘   │  destination_queue│
         ▼           └────────┬─────────┘
  ┌─────────────┐             │
  │ Google Sheets │            │
  │ "Escalation   │            │
  │  Queue" tab   │            │
  └──────┬───────┘             │
         └───────────┬─────────┘
                     ▼
          ┌──────────────────────┐
          │  Respond to Webhook    │  → JSON record returned
          └──────────────────────┘     to the caller
```

State lives in two places only: the n8n execution context while a record is in flight, and Google Sheets once it lands. There is no database and no queue broker — deliberate, given the throughput this assessment targets. See [architecture.md](architecture.md#production-scale) for what changes at real volume.

## Quick start

Nothing in this repo runs on its own — `n8n/workflow.json` is a blueprint, not a live endpoint. It becomes a working pipeline after three things happen, in order: (1) it's imported into an n8n instance, (2) three credentials are created in n8n's UI and attached to their nodes — n8n deliberately never stores API keys inside exported workflow JSON, so this step can't be skipped or scripted, (3) two placeholder strings (a Google Sheet ID, a webhook.site URL) are swapped for your own. Steps 1-4 below are one-time setup; step 5 is what you re-run to test.

```bash
git clone https://github.com/Hanan-Aref03/ArcVault.git
cd ArcVault

# 1. Import the workflow into n8n
#    n8n → Workflows → Import from File → n8n/workflow.json
#    The prompts are already inlined in the "Load Classification Prompt" /
#    "Load Enrichment Prompt" Code nodes -- nothing to paste.

# 2. Create 3 credentials in n8n (Credentials → New), then attach each to
#    its node via the node's Credential dropdown (n8n never exports API
#    keys inside workflow JSON, so this step is always manual after import):
#      - "Gemini Query Auth"    -> type "Query Auth"   -> Name: key
#                                   Value: <your Gemini key, aistudio.google.com/apikey>
#        attach to: LLM - Classify, LLM - Enrich
#      - "Groq Header Auth"     -> type "Header Auth"  -> Name: Authorization
#                                   Value: Bearer <your Groq key, console.groq.com/keys>
#        attach to: LLM - Classify (Fallback: Groq)
#      - "Google Sheets account" -> type "Google Sheets OAuth2 API" -> sign in
#        attach to: Log to Escalation Sheet, Log to Triage Sheet

# 3. In the imported workflow, replace the two placeholder strings:
#    - YOUR_GOOGLE_SHEET_ID (both Google Sheets nodes) -- the ID from your
#      sheet's URL; the sheet needs "Triage Records" and "Escalation Queue" tabs
#    - YOUR-UNIQUE-ID-HERE (Notify Escalation Queue node) -- your own
#      webhook.site URL, no credential needed

# 4. Activate the workflow (top-right toggle) and copy its Production
#    Webhook URL from the Webhook - Intake node

# 5. Send the five sample requests through it -- either export the var:
N8N_WEBHOOK_URL=https://your-instance/webhook/arcvault-intake node scripts/batch_send.js
#    ...or copy .env.example to .env, fill in N8N_WEBHOOK_URL, then just:
node scripts/batch_send.js
node scripts/batch_send.js --dry-run   # preview payloads only, no network calls

# 6. Run the dashboard
cd dashboard
npm install
npm run dev                                # http://localhost:5173
```

## Credentials & secrets

Two different things are called "credentials" in this repo, and they're stored in two different places:

1. **n8n's own credentials** (Gemini, Groq, Google Sheets OAuth) — these live *inside n8n's encrypted credential vault* (n8n UI → Credentials → New), never in a file in this repo. n8n intentionally strips credentials out of exported workflow JSON, so `n8n/workflow.json` only contains placeholder credential *references* (`REPLACE_WITH_YOUR_CREDENTIAL_ID`) — you create the real credentials once in n8n and attach them to the relevant nodes after importing. See the Quick start table above for exact credential types/fields.

2. **`N8N_WEBHOOK_URL`** — the one secret actual code in this repo reads (`scripts/batch_send.js`). Copy `.env.example` to `.env` and fill it in:

   ```bash
   cp .env.example .env
   # edit .env, set N8N_WEBHOOK_URL to your n8n workflow's Production Webhook URL
   ```

   `.env` is listed in `.gitignore` and is never committed — only the placeholder `.env.example` is tracked. `.env.example` also has scratch fields for `GEMINI_API_KEY` / `GROQ_API_KEY` / `GOOGLE_SHEET_ID` / `WEBHOOK_SITE_URL` so you have one gitignored place to jot them down while setting up n8n, but be clear that **no code in this repo reads those four** — they only matter once pasted into n8n's own credential UI and node parameters.

## Deploying the dashboard

The dashboard is a static Vite build with no server dependency — `dashboard/src/data/records.json` is bundled at build time. Deploy to Vercel with one click:

```bash
cd dashboard
npx vercel --prod
```

Or connect the repo in the Vercel dashboard, set the root directory to `dashboard/`, and it auto-detects the Vite build.

## Folder structure

```
arcvault-triage/
├── README.md                 this file
├── architecture.md           system design, routing/escalation rationale, scale plan
├── n8n/
│   └── workflow.json         importable n8n workflow (all 6 pipeline steps)
├── prompts/
│   ├── classification.md     system prompt + reasoning for the classify step
│   └── enrichment.md         system prompt + reasoning for the enrich step
├── outputs/
│   └── sample_output.json    all 5 sample records, fully processed
├── scripts/
│   └── batch_send.js         posts the 5 sample inputs to the n8n webhook
└── dashboard/                 React + Vite + Tailwind demo UI
    └── src/
        ├── App.jsx            top-level layout, filter state
        ├── main.jsx           React entry point
        ├── components/        Badge, StatsBar, FilterBar, RecordCard
        ├── lib/colors.js       category/priority/queue color mapping
        └── data/records.json   the 5 processed records (copy of outputs/)
```

## Prompt documentation

The full system prompts, few-shot examples, and the reasoning behind each design choice are in [prompts/classification.md](prompts/classification.md) and [prompts/enrichment.md](prompts/enrichment.md).

## Stack

| Layer | Tool | Why |
|---|---|---|
| Orchestration | n8n (cloud free tier) | Visual, inspectable, free-tier-friendly; native HTTP + Google Sheets nodes |
| Classification / Enrichment | Gemini 2.0 Flash, fallback Groq (Llama 3.3 70B) | Free tier, strict JSON mode, low latency; Groq fallback covers Gemini outages without changing prompts (OpenAI-compatible schema) |
| Structured storage | Google Sheets | Zero-setup, human-reviewable, matches the "escalation queue a human opens" mental model |
| Escalation sim | Webhook.site | Stand-in for a real paging/ticketing webhook |
| Demo UI | React + Vite + Tailwind | Fast to stand up, deploys as a static site, no backend needed for a 5-record demo |

## Author

Hanan Aref
