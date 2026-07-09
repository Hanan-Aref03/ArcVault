# ArcVault Intake Triage

An agentic intake pipeline that classifies, enriches, routes, and escalates unstructured customer requests (email / web form / support portal) for a fictional B2B company, ArcVault — built for the Valsoft AI Engineer technical assessment.

Five raw messages in, five structured, queue-routed, escalation-aware records out. No human touches the sorting step.

## Why it's built this way

The brief asks for classification, enrichment, routing, and escalation as four *logically* distinct steps, but that doesn't mean four independent services. A single orchestration layer (n8n) calling a single LLM twice — once for classification, once for enrichment — keeps the system auditable end-to-end in one canvas, while still giving each prompt a narrow, single-responsibility job. Routing and escalation are deterministic code, not a third LLM call: they're a lookup table and a handful of threshold checks, and deterministic logic is cheaper, faster, and easier to unit test than another model round-trip. See [architecture.md](architecture.md) for the full reasoning.

## Architecture

```
                                   ┌─────────────────────────┐
  Email / Web Form / Portal  ───▶  │   n8n Webhook (Intake)  │
  (batch_send.js simulates it)     └────────────┬─────────────┘
                                                  │  { id, source, raw_message }
                                                  ▼
                                   ┌─────────────────────────┐
                                   │   Normalize Payload      │
                                   └────────────┬─────────────┘
                                                  │
                          ┌───────────────────────┴───────────────────────┐
                          ▼                                               │
              ┌─────────────────────────┐                                │
              │  LLM · Classify          │  category / priority /        │
              │  (Gemini 2.0 Flash)      │  confidence                   │
              │  ↳ fallback: Groq        │                                │
              └────────────┬─────────────┘                                │
                          ▼                                               │
              ┌─────────────────────────┐                                │
              │  LLM · Enrich            │  core_issue / identifiers /   │
              │  (Gemini 2.0 Flash)      │  urgency_signal / summary     │
              └────────────┬─────────────┘                                │
                          ▼                                               │
              ┌─────────────────────────┐                                │
              │  Route + Escalation      │◀── deterministic code node,   │
              │  Check (Code node)       │    not an LLM call            │
              └────────────┬─────────────┘                                │
                          ▼                                               │
                   ┌──────┴──────┐                                        │
                   ▼             ▼                                        │
        ┌─────────────────┐ ┌─────────────────┐                          │
        │ escalation_flag │ │ escalation_flag  │                          │
        │   = true         │ │   = false        │                          │
        └────────┬────────┘ └────────┬────────┘                          │
                  ▼                    ▼                                   │
   ┌───────────────────────┐ ┌───────────────────────┐                   │
   │ Webhook.site           │ │ Google Sheets           │                  │
   │ (Escalation queue sim) │ │ "Triage Records" tab    │                  │
   └───────────┬────────────┘ └────────┬────────────────┘                  │
               ▼                        ▼                                   │
   ┌───────────────────────┐ ┌───────────────────────┐                   │
   │ Google Sheets           │ │  (same sheet, routed   │                  │
   │ "Escalation Queue" tab  │ │   by destination_queue)│                  │
   └───────────┬────────────┘ └────────┬────────────────┘                  │
               └────────────┬───────────┘                                   │
                             ▼                                              │
                  ┌─────────────────────┐                                  │
                  │ Respond to Webhook    │ ◀── JSON record returned ──────┘
                  └─────────────────────┘         to caller (batch_send.js)
```

State lives in two places only: the n8n execution context while a record is in flight, and Google Sheets once it lands. There is no database and no queue broker — deliberate, given the throughput this assessment targets. See [architecture.md](architecture.md#production-scale) for what changes at real volume.

## Quick start

```bash
git clone https://github.com/Hanan-Aref03/ArcVault.git
cd ArcVault

# 1. Import the workflow into n8n
#    n8n → Workflows → Import from File → n8n/workflow.json
#    Then paste the contents of prompts/classification.md and prompts/enrichment.md
#    into the "Load Classification Prompt" / "Load Enrichment Prompt" Code nodes.

# 2. Set n8n credentials
#    - geminiApi: your Gemini API key (https://aistudio.google.com/apikey)
#    - groqApi: your Groq API key (fallback model, https://console.groq.com/keys)
#    - Google Sheets OAuth2 credential, pointed at a sheet with "Triage Records"
#      and "Escalation Queue" tabs
#    Replace YOUR_GOOGLE_SHEET_ID and the webhook.site URL placeholders in the
#    imported workflow with your own.

# 3. Activate the workflow and copy its production Webhook URL

# 4. Send the five sample requests through it
node scripts/batch_send.js                # real run
N8N_WEBHOOK_URL=... node scripts/batch_send.js --dry-run   # preview payloads only

# 5. Run the dashboard
cd dashboard
npm install
npm run dev                                # http://localhost:5173
```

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
├── README.md               this file
├── architecture.md         system design, routing/escalation rationale, scale plan
├── n8n/
│   └── workflow.json        importable n8n workflow (all 6 pipeline steps)
├── prompts/
│   ├── classification.md    system prompt + reasoning for the classify step
│   └── enrichment.md        system prompt + reasoning for the enrich step
├── outputs/
│   └── sample_output.json   all 5 sample records, fully processed
├── scripts/
│   └── batch_send.js        posts the 5 sample inputs to the n8n webhook
└── dashboard/                React + Vite + Tailwind demo UI
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── data/records.json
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
