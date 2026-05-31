import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import RiskCard from "./components/RiskCard";
import Summary from "./components/Summary";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function App() {
  const [stage, setStage] = useState("upload"); // upload | analyzing | review | applying | done
  const [filename, setFilename] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [risks, setRisks] = useState([]);
  const [decisions, setDecisions] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const onDrop = useCallback(async (files) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setFilename(file.name);
    setStage("analyzing");

    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch(`${API}/analyze`, { method: "POST", body: fd });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail); }
      const data = await res.json();
      setSessionId(data.session_id);
      setRisks(data.risks);
      setDecisions(Object.fromEntries(data.risks.map(r => [r.id, { action: "pending" }])));
      setStage("review");
    } catch (e) {
      setError(e.message);
      setStage("upload");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] },
    maxFiles: 1
  });

  const setDecision = (id, action) =>
    setDecisions(prev => ({ ...prev, [id]: { ...prev[id], action } }));

  const setNote = (id, note) =>
    setDecisions(prev => ({ ...prev, [id]: { ...prev[id], note } }));

  const toApply = risks.filter(r => ["include","comment","both"].includes(decisions[r.id]?.action));
  const dismissed = risks.filter(r => decisions[r.id]?.action === "dismiss");
  const pending = risks.filter(r => !decisions[r.id] || decisions[r.id].action === "pending");

  const applyAll = async () => {
    setStage("applying");
    const payload = toApply.map(r => ({
      id: r.id,
      action: decisions[r.id].action,
      note: decisions[r.id].note || "",
      clause: r.clause,
      proposed_change: r.proposed_change,
      comment: r.comment,
      anchor_text: r.anchor_text,
    }));
    try {
      const res = await fetch(`${API}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, decisions: payload }),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail); }
      const data = await res.json();
      setResult(data);
      setStage("done");
    } catch (e) {
      setError(e.message);
      setStage("review");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <div>
          <h1 className="text-sm font-semibold text-gray-900">Contract Risk Reviewer</h1>
          <p className="text-xs text-gray-500">Powered by Claude · Autoplanet Legal</p>
        </div>
        {filename && (
          <div className="ml-auto flex items-center gap-2 text-xs text-gray-500 bg-gray-100 px-3 py-1.5 rounded-full">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            {filename}
          </div>
        )}
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">

        {/* UPLOAD */}
        {stage === "upload" && (
          <div className="flex flex-col items-center justify-center py-16">
            <div {...getRootProps()} className={`w-full border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${isDragActive ? "border-indigo-400 bg-indigo-50" : "border-gray-300 bg-white hover:border-indigo-300 hover:bg-indigo-50/30"}`}>
              <input {...getInputProps()} />
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-indigo-50 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
              </div>
              <p className="text-sm font-medium text-gray-700 mb-1">
                {isDragActive ? "Drop the contract here" : "Drag & drop your contract"}
              </p>
              <p className="text-xs text-gray-400">Supports .docx — Spanish and English</p>
            </div>
            {error && <p className="mt-4 text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg">{error}</p>}
          </div>
        )}

        {/* ANALYZING */}
        {stage === "analyzing" && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-gray-700">Analyzing contract with Claude…</p>
            <p className="text-xs text-gray-400">Identifying risks, ambiguities and missing protections</p>
          </div>
        )}

        {/* APPLYING */}
        {stage === "applying" && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-gray-700">Applying changes to Word document…</p>
            <p className="text-xs text-gray-400">Inserting tracked changes and comments</p>
          </div>
        )}

        {/* REVIEW */}
        {stage === "review" && (
          <>
            <Summary risks={risks} decisions={decisions} />

            <div className="space-y-3 mt-6">
              {risks.map(r => (
                <RiskCard
                  key={r.id}
                  risk={r}
                  decision={decisions[r.id] || { action: "pending" }}
                  onAction={(action) => setDecision(r.id, action)}
                  onNote={(note) => setNote(r.id, note)}
                />
              ))}
            </div>

            {error && <p className="mt-4 text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg">{error}</p>}

            <div className="mt-8 flex items-center justify-between gap-4 bg-white border border-gray-200 rounded-2xl px-5 py-4">
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {toApply.length} change{toApply.length !== 1 ? "s" : ""} ready to apply
                </p>
                <p className="text-xs text-gray-400">
                  {dismissed.length} dismissed · {pending.length} pending review
                </p>
              </div>
              <button
                onClick={applyAll}
                disabled={toApply.length === 0}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-xl disabled:opacity-40 disabled:cursor-not-allowed hover:bg-indigo-700 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Apply to Word
              </button>
            </div>
          </>
        )}

        {/* DONE */}
        {stage === "done" && result && (
          <div className="flex flex-col items-center py-16 gap-6">
            <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center">
              <svg className="w-8 h-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            </div>
            <div className="text-center">
              <h2 className="text-lg font-semibold text-gray-900">Contract ready</h2>
              <p className="text-sm text-gray-500 mt-1">
                {result.changes_applied} tracked change{result.changes_applied !== 1 ? "s" : ""} · {result.comments_applied} comment{result.comments_applied !== 1 ? "s" : ""} inserted
              </p>
            </div>
            <a
              href={`${API}${result.download_url}`}
              download
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Download revised contract
            </a>
            <button
              onClick={() => { setStage("upload"); setFilename(""); setRisks([]); setDecisions({}); setResult(null); setError(null); }}
              className="text-sm text-gray-400 hover:text-gray-600"
            >
              Review another contract
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
