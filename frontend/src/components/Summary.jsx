export default function Summary({ risks, decisions }) {
  const high = risks.filter(r => r.level === "high").length;
  const medium = risks.filter(r => r.level === "medium").length;
  const actioned = Object.values(decisions).filter(d => ["include","comment","both"].includes(d.action)).length;
  const dismissed = Object.values(decisions).filter(d => d.action === "dismiss").length;
  const pending = risks.length - actioned - dismissed;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">Risk analysis complete</p>
          <p className="text-xs text-gray-400 mt-0.5">Review each item and decide how to proceed</p>
        </div>
        <div className="flex gap-3">
          <Stat value={high} label="High risk" color="text-red-600" />
          <Stat value={medium} label="Medium" color="text-amber-600" />
          <Stat value={actioned} label="To apply" color="text-indigo-600" />
          <Stat value={dismissed} label="Dismissed" color="text-gray-400" />
          <Stat value={pending} label="Pending" color="text-gray-600" />
        </div>
      </div>
      {/* Progress bar */}
      <div className="mt-3 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all"
          style={{ width: `${risks.length ? ((actioned + dismissed) / risks.length) * 100 : 0}%` }}
        />
      </div>
    </div>
  );
}

function Stat({ value, label, color }) {
  return (
    <div className="text-center">
      <p className={`text-lg font-semibold ${color}`}>{value}</p>
      <p className="text-xs text-gray-400">{label}</p>
    </div>
  );
}
