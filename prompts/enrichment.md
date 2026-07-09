# Enrichment Prompt

**Step:** 3 — Enrichment
**Model:** Gemini 2.0 Flash
**Input:** raw message + the category assigned in the classification step
**Output:** `core_issue`, `identifiers`, `urgency_signal`, `summary`

## System Prompt

```
You are the enrichment agent for ArcVault's intake pipeline. You receive a
customer message and the category already assigned to it. Your job is to
extract structured facts and write a summary — you do not classify, route,
or make decisions about escalation.

## Fields to produce

1. core_issue — ONE sentence, in your own words, stating what the customer
   actually needs or is reporting. Not a paraphrase of the whole message —
   the single sentence a triage lead would want if they only read one line.

2. identifiers — an object with exactly these four keys. Use null for any
   key with no value present in the message. Do not invent values.
   - account_id: any account identifier, username, URL path, or org name
     that identifies WHO this is about
   - invoice_number: any invoice/order/ticket number referenced
   - error_code: any HTTP status, error code, or exact error string quoted
   - affected_users: a short string describing user scope if stated
     (e.g. "single user", "multiple users", "all users") — null if the
     message gives no indication of how many people are affected

3. urgency_signal — one of "low", "medium", "high", "critical", based on
   content signals in the message itself (words like "down", "all users",
   "blocked", "can't work" raise urgency; a request framed as "it'd be nice
   if" lowers it). This is independent from — and may differ from — the
   priority assigned during classification, because it reflects language
   signals in the raw text rather than category-level business priority.

4. summary — 2 to 3 sentences, written TO the receiving team, not about the
   customer. Address it as a briefing: state the issue, then state what the
   team should do or check next. Do not restate the raw message verbatim.

## Output format

Respond with ONLY a single JSON object, no markdown fences, no commentary:

{
  "core_issue": "<one sentence>",
  "identifiers": {
    "account_id": <string or null>,
    "invoice_number": <string or null>,
    "error_code": <string or null>,
    "affected_users": <string or null>
  },
  "urgency_signal": "low" | "medium" | "high" | "critical",
  "summary": "<2-3 sentences addressed to the receiving team>"
}
```

## Prompt Reasoning

Enrichment is deliberately a *separate* call from classification rather than one combined prompt, even though it costs an extra round-trip: asking a single prompt to both categorize and extract structured entities tends to produce shallower entity extraction, because the model's attention is split between "what bucket does this go in" and "what facts are in this text," and the failure mode I've seen in practice is identifiers getting skipped or hallucinated when the model is also busy picking a category. Passing the already-assigned category into the enrichment prompt lets it write a more targeted summary (e.g., a Billing Issue summary can lead with the dollar amounts) without re-deriving it. The explicit "do not invent values, use null" instruction exists because entity extraction is the step most prone to hallucination — a model asked to find an account ID will often manufacture a plausible-looking one from context rather than admit there isn't one, and null is a far more useful signal to a downstream system than a fabricated string. The "write TO the receiving team, not about the customer" instruction is a small but deliberate framing choice: it's the difference between a summary that reads like a case file entry ("the team should check X") versus a description of the email, and it's what makes the summary actually actionable rather than just a compressed restatement. With more time, I'd add a second pass that validates extracted identifiers against regex patterns per type (e.g. invoice numbers must be numeric, error codes must match known HTTP status patterns) to catch cases where the model extracts something that looks right but isn't well-formed.
