#!/usr/bin/env node
// Sends the 5 ArcVault sample intake messages to the n8n webhook in sequence.
//
// Usage:
//   N8N_WEBHOOK_URL=https://your-instance.app.n8n.cloud/webhook/arcvault-intake node scripts/batch_send.js
//   N8N_WEBHOOK_URL=... node scripts/batch_send.js --dry-run
//
// No dependencies beyond the built-in `fetch` (Node 18+).

const DELAY_MS = 500;

const SAMPLE_INPUTS = [
  {
    id: 1,
    source: "Email",
    raw_message:
      "Hi, I tried logging in this morning and keep getting a 403 error. My account is arcvault.io/user/jsmith. This started after your update last Tuesday.",
  },
  {
    id: 2,
    source: "Web Form",
    raw_message:
      "We'd love to see a bulk export feature for our audit logs. We're a compliance-heavy org and this would save us hours every month.",
  },
  {
    id: 3,
    source: "Support Portal",
    raw_message:
      "Invoice #8821 shows a charge of $1,240 but our contract rate is $980/month. Can someone look into this?",
  },
  {
    id: 4,
    source: "Email",
    raw_message:
      "I'm not sure if this is the right place to ask, but is there a way to set up SSO with Okta? We're evaluating switching our auth provider.",
  },
  {
    id: 5,
    source: "Web Form",
    raw_message:
      "Your dashboard stopped loading for us around 2pm EST. Checked our end — it's definitely on yours. Multiple users affected.",
  },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendOne(webhookUrl, payload, dryRun) {
  if (dryRun) {
    console.log(`[dry-run] #${payload.id} (${payload.source})`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const statusLabel = res.ok ? "OK" : "FAILED";
    console.log(`#${payload.id} (${payload.source}) -> ${res.status} ${statusLabel}`);
    if (!res.ok) {
      const text = await res.text().catch(() => "<no body>");
      console.log(`  response body: ${text}`);
    }
  } catch (err) {
    console.error(`#${payload.id} (${payload.source}) -> request error: ${err.message}`);
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const webhookUrl = process.env.N8N_WEBHOOK_URL;

  if (!dryRun && !webhookUrl) {
    console.error(
      "Missing N8N_WEBHOOK_URL. Set it to your n8n webhook, or pass --dry-run to preview payloads without sending."
    );
    process.exit(1);
  }

  console.log(
    dryRun
      ? "Dry run — printing payloads only, nothing will be sent.\n"
      : `Sending ${SAMPLE_INPUTS.length} sample requests to ${webhookUrl}\n`
  );

  for (const payload of SAMPLE_INPUTS) {
    await sendOne(webhookUrl, payload, dryRun);
    await sleep(DELAY_MS);
  }

  console.log("\nDone.");
}

main();
