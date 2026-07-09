import { useState } from "react";
import Badge from "./Badge.jsx";
import {
  CATEGORY_STYLES,
  PRIORITY_STYLES,
  SOURCE_STYLES,
  QUEUE_STYLES,
  URGENCY_DOT,
  confidenceColor,
} from "../lib/colors.js";

const IDENTIFIER_LABELS = {
  account_id: "Account",
  invoice_number: "Invoice",
  error_code: "Error",
  affected_users: "Affected",
};

export default function RecordCard({ record, style }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const identifiers = Object.entries(record.identifiers || {}).filter(([, v]) => v !== null);

  const handleCopy = async (e) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(JSON.stringify(record, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      style={style}
      className={`animate-fade-in-up rounded-xl border bg-slate-900/60 p-5 transition-all duration-200 hover:border-slate-600 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30 cursor-pointer ${
        record.escalation_flag
          ? "border-red-500/40 animate-pulse-border"
          : "border-slate-800"
      }`}
      onClick={() => setExpanded((v) => !v)}
    >
      {record.escalation_flag && (
        <div className="mb-3 flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">
          <span className="mt-0.5">⚠</span>
          <div>
            <div className="font-semibold">Escalated — routed to human review</div>
            <div className="text-red-300/80 text-xs mt-0.5">{record.escalation_reason}</div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-2">
          <Badge className={SOURCE_STYLES[record.source]}>{record.source}</Badge>
          <Badge className={CATEGORY_STYLES[record.category]}>{record.category}</Badge>
          <Badge className={PRIORITY_STYLES[record.priority]}>{record.priority} priority</Badge>
        </div>
        <span className="text-xs text-slate-600 tabular-nums shrink-0">#{record.id}</span>
      </div>

      <p className="text-slate-200 text-sm leading-relaxed mb-3">{record.core_issue}</p>

      {identifiers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {identifiers.map(([key, value]) => (
            <span
              key={key}
              className="text-xs rounded-md bg-slate-800/80 border border-slate-700 px-2 py-1 text-slate-400"
            >
              <span className="text-slate-500">{IDENTIFIER_LABELS[key]}:</span>{" "}
              <span className="text-slate-300 font-mono">{value}</span>
            </span>
          ))}
        </div>
      )}

      <p className="text-slate-400 text-sm leading-relaxed mb-4">{record.summary}</p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs border-t border-slate-800 pt-3">
        <div className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${URGENCY_DOT[record.urgency_signal]}`} />
          <span className="text-slate-500">urgency: {record.urgency_signal}</span>
        </div>
        <div className={`font-semibold tabular-nums ${confidenceColor(record.confidence)}`}>
          {Math.round(record.confidence * 100)}% confidence
        </div>
        <Badge className={QUEUE_STYLES[record.destination_queue]}>
          → {record.destination_queue}
        </Badge>
        <div className="ml-auto flex items-center gap-3">
          <button
            onClick={handleCopy}
            className="text-slate-500 hover:text-white transition-colors"
          >
            {copied ? "Copied ✓" : "Copy JSON"}
          </button>
          <span className="text-slate-600">{expanded ? "Hide raw ▲" : "Show raw ▼"}</span>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 rounded-lg bg-slate-950 border border-slate-800 p-3">
          <div className="text-xs uppercase tracking-wide text-slate-600 mb-1.5">
            Raw message
          </div>
          <p className="text-sm text-slate-400 italic leading-relaxed">"{record.raw_message}"</p>
          <div className="text-xs text-slate-600 mt-2 tabular-nums">
            processed {new Date(record.processed_at).toLocaleString()}
          </div>
        </div>
      )}
    </div>
  );
}
