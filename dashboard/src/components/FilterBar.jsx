const CATEGORIES = [
  "Bug Report",
  "Feature Request",
  "Billing Issue",
  "Technical Question",
  "Incident/Outage",
];

const PRIORITIES = ["Low", "Medium", "High"];

const selectClass =
  "rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-200 " +
  "focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-shadow";

export default function FilterBar({ filters, setFilters, resultCount }) {
  const update = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const reset = () =>
    setFilters({ category: "all", priority: "all", escalation: "all", search: "" });

  const hasActiveFilters =
    filters.category !== "all" ||
    filters.priority !== "all" ||
    filters.escalation !== "all" ||
    filters.search !== "";

  return (
    <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Search messages, summaries, identifiers..."
          value={filters.search}
          onChange={update("search")}
          className={`${selectClass} flex-1 min-w-[220px]`}
        />

        <select value={filters.category} onChange={update("category")} className={selectClass}>
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select value={filters.priority} onChange={update("priority")} className={selectClass}>
          <option value="all">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select value={filters.escalation} onChange={update("escalation")} className={selectClass}>
          <option value="all">All records</option>
          <option value="escalated">Escalated only</option>
          <option value="standard">Standard routing</option>
        </select>

        {hasActiveFilters && (
          <button
            onClick={reset}
            className="text-sm text-slate-400 hover:text-white transition-colors underline underline-offset-4 decoration-slate-600 hover:decoration-white"
          >
            Reset filters
          </button>
        )}

        <span className="ml-auto text-sm text-slate-500 tabular-nums">
          {resultCount} shown
        </span>
      </div>
    </div>
  );
}
