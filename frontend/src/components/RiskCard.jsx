import { useState } from "react";

const LEVEL_STYLES = {
  high: { bar: "bg-red-400", badge: "bg-red-50 text-red-700", label: "High risk" },
  medium: { bar: "bg-amber-400", badge: "bg-amber-50 text-amber-700", label: "Medium risk" },
};

const ACTION_STYLES = {
  include: "bg-indigo-50 text-indigo-700 border-indigo-200",
  comment: "bg-sky-50 text-sky-700 border-sky-200",
  both: "bg-violet-50 text-violet-700 border-violet-200",
  dismiss: "bg-gray-100 text-gray-400 border-gray-200",
};

export default function RiskCard({ risk, decision, onAction, onNote }) {
  const [open, setOpen] = useState(false);
  const s = LEVEL_STYLES[risk.level] || LEVEL_STYLES.medium;
  const isDismissed = decision.action === "dismiss";
  const isActioned = ["include","comment","both"].includes(decision.action);

  return (
    <div className={`bg-white rounded-2xl border border-gray-200 overflow-hidden transition-opacity ${isDismissed ? "opacity-40" : ""}`}>
      {/* Left accent bar */}
      <div className="flex">
        <div className={`w-1 flex-shrink-0 ${s.bar}`} />
        <div className="flex-1 min-w-0">

          {/* Header row */}
          <button
            onClick={() => setOpen(o => !o)}
            className="w-full text-left px-4 py-3 flex items-center gap-3"
          >
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${s.badge}`}>
              {s.label}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{risk.title}</p>
              <p className="text-xs text-gray-400">{risk.clause}</p>
            </div>
            {isActioned && (
              <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ${ACTION_STYLES[decision.action]}`}>
                {decision.action === "include" ? "Track changes" : decision.action === "comment" ? "Comment" : "Both"}
              </span>
            )}
            <svg className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>

          {/* Expanded body */}
          {open && (
            <div className="px-4 pb-4 space-y-4 border-t border-gray-100">

              {/* Plain language */}
              <div className="pt-3">
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">What does this mean?</p>
                <p className="text-sm text-gray-700 leading-relaxed">{risk.simple}</p>
              </div>

              {/* Proposed change */}
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Proposed modification</p>
                <div className="bg-gray-50 rounded-xl px-3 py-2.5 text-sm text-gray-700 italic leading-relaxed border border-gray-100">
                  "{risk.proposed_change}"
                </div>
              </div>

              {/* Note */}
              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Your note (optional)</p>
                <textarea
                  className="w-full text-sm px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 placeholder-gray-300 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-300"
                  rows={2}
                  placeholder="Add context or adjust the proposal before applying…"
                  defaultValue={decision.note || ""}
                  onChange={e => onNote(e.target.value)}
                />
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2 items-center">
                <button
                  onClick={() => onAction(decision.action === "include" ? "pending" : "include")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${decision.action === "include" ? "bg-indigo-600 text-white border-indigo-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                  Track changes
                </button>
                <button
                  onClick={() => onAction(decision.action === "comment" ? "pending" : "comment")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${decision.action === "comment" ? "bg-sky-600 text-white border-sky-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
                  Comment only
                </button>
                <button
                  onClick={() => onAction(decision.action === "both" ? "pending" : "both")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${decision.action === "both" ? "bg-violet-600 text-white border-violet-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Both
                </button>
                <button
                  onClick={() => onAction(decision.action === "dismiss" ? "pending" : "dismiss")}
                  className={`ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${decision.action === "dismiss" ? "bg-gray-200 text-gray-500 border-gray-200" : "border-gray-200 text-gray-400 hover:bg-gray-50 hover:text-gray-600"}`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  Dismiss
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
