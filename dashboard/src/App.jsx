import { useMemo, useState } from "react";
import records from "./data/records.json";
import StatsBar from "./components/StatsBar.jsx";
import FilterBar from "./components/FilterBar.jsx";
import RecordCard from "./components/RecordCard.jsx";

const INITIAL_FILTERS = { category: "all", priority: "all", escalation: "all", search: "" };

export default function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const filtered = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return records.filter((r) => {
      if (filters.category !== "all" && r.category !== filters.category) return false;
      if (filters.priority !== "all" && r.priority !== filters.priority) return false;
      if (filters.escalation === "escalated" && !r.escalation_flag) return false;
      if (filters.escalation === "standard" && r.escalation_flag) return false;
      if (search) {
        const haystack = `${r.raw_message} ${r.summary} ${r.core_issue}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  }, [filters]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <header className="mb-8">
          <div className="flex items-center gap-2 text-cyan-400 text-sm font-medium mb-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            ArcVault Intake Triage
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Agentic Support Pipeline — Live Records
          </h1>
          <p className="text-slate-500 mt-2 text-sm max-w-2xl">
            Five inbound requests, classified and routed with zero human sorting. Click any
            record to see the raw message that produced it.
          </p>
        </header>

        <StatsBar records={records} />
        <FilterBar filters={filters} setFilters={setFilters} resultCount={filtered.length} />

        {filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-600">
            No records match the current filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((record, i) => (
              <RecordCard key={record.id} record={record} style={{ animationDelay: `${i * 60}ms` }} />
            ))}
          </div>
        )}

        <footer className="mt-12 pt-6 border-t border-slate-900 text-xs text-slate-600">
          Built by Hanan Aref for the Valsoft AI Engineer technical assessment.
        </footer>
      </div>
    </div>
  );
}
