// Central color mapping so every badge/pill in the dashboard stays visually
// consistent without repeating Tailwind class strings across components.

export const CATEGORY_STYLES = {
  "Bug Report": "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/30",
  "Feature Request": "bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-500/30",
  "Billing Issue": "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  "Technical Question": "bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30",
  "Incident/Outage": "bg-red-500/20 text-red-300 ring-1 ring-inset ring-red-500/40",
};

export const PRIORITY_STYLES = {
  Low: "bg-slate-700/50 text-slate-300 ring-1 ring-inset ring-slate-600/50",
  Medium: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  High: "bg-red-500/20 text-red-300 ring-1 ring-inset ring-red-500/40",
};

export const SOURCE_STYLES = {
  Email: "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/30",
  "Web Form": "bg-purple-500/15 text-purple-300 ring-1 ring-inset ring-purple-500/30",
  "Support Portal": "bg-teal-500/15 text-teal-300 ring-1 ring-inset ring-teal-500/30",
};

export const QUEUE_STYLES = {
  Engineering: "bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-500/30",
  Product: "bg-violet-500/15 text-violet-300 ring-1 ring-inset ring-violet-500/30",
  Billing: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30",
  "IT-Security": "bg-indigo-500/15 text-indigo-300 ring-1 ring-inset ring-indigo-500/30",
  Escalation: "bg-red-500/20 text-red-300 ring-1 ring-inset ring-red-500/40",
};

export const URGENCY_DOT = {
  low: "bg-slate-500",
  medium: "bg-amber-400",
  high: "bg-orange-500",
  critical: "bg-red-500",
};

export function confidenceColor(confidence) {
  if (confidence < 0.7) return "text-red-400";
  if (confidence < 0.85) return "text-amber-400";
  return "text-emerald-400";
}
