import React, { useEffect, useState } from "react";
import { CheckCircle2, FileText, Trash2, UploadCloud } from "lucide-react";
import { documentsApi } from "../api/client";

export default function DocumentsPage() {
  const [docs, setDocs] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [ocrOverride, setOcrOverride] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadDocs = async () => {
    try {
      const data = await documentsApi.list();
      setDocs(data);
      if (data.length > 0 && !selectedDoc) {
        setSelectedDoc(data[0]);
      }
    } catch {
      setErrorMsg("Unable to load scanned documents.");
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setConfirmMessage("");
    setErrorMsg("");
    try {
      const doc = await documentsApi.upload(file, ocrOverride);
      setOcrOverride("");
      setSelectedDoc(doc);
      await loadDocs();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Document upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const updateSuggestedField = (idx, field, value) => {
    if (!selectedDoc) return;
    const updated = selectedDoc.suggested_tasks.map((t, i) =>
      i === idx ? { ...t, [field]: value } : t
    );
    setSelectedDoc({ ...selectedDoc, suggested_tasks: updated });
  };

  const confirmTasks = async () => {
    if (!selectedDoc || confirming) return;
    setConfirming(true);
    setErrorMsg("");
    try {
      const res = await documentsApi.confirmTasks(
        selectedDoc.id,
        selectedDoc.suggested_tasks
      );
      setSelectedDoc({ ...selectedDoc, status: "confirmed" });
      setConfirmMessage(
        `Created ${res.created_tasks.length} task(s) from ${selectedDoc.filename}.`
      );
      await loadDocs();
    } catch {
      setErrorMsg("Could not confirm tasks from this document.");
    } finally {
      setConfirming(false);
    }
  };

  const removeDoc = async (id) => {
    try {
      await documentsApi.remove(id);
      if (selectedDoc?.id === id) setSelectedDoc(null);
      await loadDocs();
    } catch {
      setErrorMsg("Could not delete document.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6 text-cyan-400" /> Smart Document Scanner
        </h1>
        <p className="text-sm text-slate-400">
          Upload images, PDFs, or notes—OCR extracts deadlines and lets you review and edit tasks before saving
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Upload Box */}
      <div className="glass-card p-6 space-y-4">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 hover:border-indigo-500/60 rounded-2xl p-8 cursor-pointer transition bg-obsidian-900/50">
          <UploadCloud className="h-8 w-8 text-indigo-400 mb-2" />
          <p className="text-sm font-semibold">
            {uploading
              ? "Scanning & extracting actionable items..."
              : "Click to upload PDF, PNG, JPG, WEBP, or TXT"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Synced automatically with your Android mobile scanner
          </p>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
            onChange={handleUpload}
            className="hidden"
          />
        </label>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Optional OCR / Handwritten Note Context (for offline image testing)
          </label>
          <input
            type="text"
            value={ocrOverride}
            onChange={(e) => setOcrOverride(e.target.value)}
            placeholder="e.g., Submit CS401 Lab Report by 2026-12-20 5:00 PM"
            className="input-dark"
          />
        </div>
      </div>

      {confirmMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {confirmMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Document List */}
        <div className="glass-card p-4 space-y-2.5">
          <h2 className="font-semibold text-sm px-1">Scanned Documents ({docs.length})</h2>
          {docs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 px-1">No documents uploaded yet.</p>
          ) : (
            docs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => setSelectedDoc(doc)}
                className={`rounded-xl p-3 cursor-pointer flex items-center justify-between border transition ${
                  selectedDoc?.id === doc.id
                    ? "bg-indigo-600/15 border-indigo-500/40"
                    : "bg-obsidian-900/70 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{doc.filename}</p>
                  <p className="text-[11px] text-slate-400">
                    {doc.suggested_tasks?.length || 0} suggestions • {doc.status}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeDoc(doc.id);
                  }}
                  className="text-slate-400 hover:text-rose-400 p-1"
                  aria-label={`Delete document ${doc.filename}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Selected Document Inspector & Task Confirmation */}
        <div className="lg:col-span-2 glass-card p-5 space-y-5">
          {!selectedDoc ? (
            <p className="text-sm text-slate-400 py-10 text-center">
              Upload or select a scanned document to review extracted text and tasks.
            </p>
          ) : (
            <>
              <div>
                <h2 className="font-semibold text-base">{selectedDoc.filename}</h2>
                <p className="text-xs text-slate-400 mt-0.5">{selectedDoc.summary}</p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Extracted Text
                </p>
                <pre className="rounded-xl bg-obsidian-950 border border-slate-800 p-3.5 text-xs text-slate-300 whitespace-pre-wrap max-h-44 overflow-y-auto font-sans">
                  {selectedDoc.extracted_text}
                </pre>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    Suggested Tasks (Review, Edit & Confirm)
                  </p>
                  <button
                    onClick={confirmTasks}
                    disabled={confirming || selectedDoc.status === "confirmed"}
                    className="btn-primary text-xs py-2"
                  >
                    {confirming
                      ? "Saving Tasks..."
                      : selectedDoc.status === "confirmed"
                      ? "Tasks Confirmed"
                      : "Confirm & Create Tasks"}
                  </button>
                </div>

                {selectedDoc.suggested_tasks?.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-obsidian-900/80 border border-slate-800 p-3"
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) =>
                        updateSuggestedField(idx, "selected", e.target.checked)
                      }
                      className="h-4 w-4 accent-indigo-500"
                    />
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        updateSuggestedField(idx, "title", e.target.value)
                      }
                      className="input-dark text-xs py-1.5 flex-1"
                    />
                    <input
                      type="date"
                      value={item.due_date || ""}
                      onChange={(e) =>
                        updateSuggestedField(idx, "due_date", e.target.value)
                      }
                      className="input-dark text-xs py-1.5 sm:w-36"
                    />
                    <select
                      value={item.priority}
                      onChange={(e) =>
                        updateSuggestedField(idx, "priority", e.target.value)
                      }
                      className="input-dark text-xs py-1.5 sm:w-28"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
