#!/usr/bin/env node
// Sends the 5 ArcVault sample intake messages to the n8n webhook in sequence.
//
// Usage:
//   cp .env.example .env && edit N8N_WEBHOOK_URL in .env, then:
//   node scripts/batch_send.js
//   node scripts/batch_send.js --dry-run
//
//   ...or skip .env and pass it inline:
//   N8N_WEBHOOK_URL=https://your-instance.app.n8n.cloud/webhook/arcvault-intake node scripts/batch_send.js
//
// No dependencies beyond Node built-ins (fetch, fs, path). CommonJS
// (require/__dirname) rather than ESM import syntax, so this runs on
// plain `node scripts/batch_send.js` without needing a package.json
// with "type": "module" anywhere in the repo.

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const DELAY_MS = 500;

// Minimal .env loader -- avoids pulling in the `dotenv` package for one
// variable. Repo-root .env always wins over a stray .env elsewhere on
// the machine; real environment variables (e.g. exported in CI) take
// precedence over anything in the file.
function loadDotEnv() {
  const envPath = join(__dirname, "..", ".env");
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (!(key in process.env) && value) process.env[key] = value;
  }
}

loadDotEnv();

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
