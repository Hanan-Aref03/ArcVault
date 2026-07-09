import Badge from "./Badge.jsx";
import { CATEGORY_STYLES } from "../lib/colors.js";

function StatTile({ label, value, accent = "text-white" }) {
  return (
    <div className="flex-1 min-w-[120px] rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
      <div className={`text-2xl font-semibold tabular-nums ${accent}`}>{value}</div>
      <div className="text-xs uppercase tracking-wide text-slate-500 mt-0.5">{label}</div>
    </div>
  );
}

export default function StatsBar({ records }) {
  const total = records.length;
  const escalated = records.filter((r) => r.escalation_flag).length;
  const avgConfidence =
    total === 0 ? 0 : records.reduce((sum, r) => sum + r.confidence, 0) / total;

  const byCategory = records.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-3 mb-8">
      <div className="flex flex-wrap gap-3">
        <StatTile label="Total Records" value={total} />
        <StatTile
          label="Escalated"
          value={escalated}
          accent={escalated > 0 ? "text-red-400" : "text-emerald-400"}
        />
        <StatTile label="Avg. Confidence" value={`${Math.round(avgConfidence * 100)}%`} />
        <StatTile label="Categories" value={Object.keys(byCategory).length} />
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(byCategory).map(([category, count]) => (
          <Badge key={category} className={CATEGORY_STYLES[category]}>
            {category}
            <span className="opacity-70">· {count}</span>
          </Badge>
        ))}
      </div>
    </div>
  );
}
