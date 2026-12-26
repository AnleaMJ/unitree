"use client";

import React, { useEffect, useState, useCallback } from "react";
import Papa from "papaparse";
import { Check, ExternalLink, FileSpreadsheet, Plus, SlidersHorizontal, X } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { StatusPill, activityStatusTone } from "@/components/StatusPill";
import { parseLevelOptions } from "@/lib/scoring";
import { formatDate } from "@/lib/utils";

interface ActivityRow {
  id: string;
  title: string;
  organizer: string;
  domain: string;
  level: string;
  multiplier: number;
  eventDate: string;
  proofUrl: string;
  status: string;
  reviewNote: string;
  pointsPreview: number;
  student: { id: string; pid: string; rollNo: string; name: string; year: string };
  rule: { id: string; category: string; subType: string; basePoints: number; semesterCap: number };
}

export default function ActivitiesPage() {
  const { selectedTermId, terms, rules, students, activeUser, refreshBootstrap, openStudentDrawer, showToast } = useApp();
  const [statusTab, setStatusTab] = useState<"PENDING" | "APPROVED" | "ALL">("PENDING");
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showPoints, setShowPoints] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importResult, setImportResult] = useState<{ inserted: number; duplicates: number; errors: string[] } | null>(null);

  const [manual, setManual] = useState({
    studentId: "",
    ruleId: "",
    level: "",
    title: "",
    organizer: "",
    eventDate: new Date().toISOString().slice(0, 10),
    proofUrl: "",
    autoApprove: true,
  });

  const [editableRules, setEditableRules] = useState(rules);
  useEffect(() => {
    setEditableRules(rules);
  }, [rules]);

  const activeTermId =
    selectedTermId !== "all" ? selectedTermId : terms.find((t) => t.isActive)?.id ?? terms[0]?.id ?? "";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/activities?status=${statusTab}&termId=${selectedTermId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setActivities(json.activities ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusTab, selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (rules.length > 0 && !manual.ruleId) {
      const first = rules[0];
      const opts = parseLevelOptions(first.levelOptions);
      setManual((m) => ({ ...m, ruleId: first.id, level: opts[0]?.label ?? "" }));
    }
    if (students.length > 0 && !manual.studentId) {
      setManual((m) => ({ ...m, studentId: students[0].id }));
    }
  }, [rules, students, manual.ruleId, manual.studentId]);

  async function updateStatus(id: string, status: "APPROVED" | "REJECTED" | "NEEDS_FIX") {
    const res = await fetch(`/api/activities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
        reviewerId: activeUser?.id,
      }),
    });
    if (res.ok) {
      showToast(status === "APPROVED" ? "Approved and points added" : `Marked ${status.replace("_", " ").toLowerCase()}`);
      await load();
    }
  }

  async function submitManual(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTermId) return;
    const res = await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentIds: [manual.studentId],
        termId: activeTermId,
        ruleId: manual.ruleId,
        level: manual.level,
        title: manual.title,
        organizer: manual.organizer || "SFIT AIML",
        domain: "Core AI",
        eventDate: manual.eventDate,
        proofUrl: manual.proofUrl,
        autoApprove: manual.autoApprove,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    if (res.ok) {
      showToast("Activity saved");
      setShowAdd(false);
      setManual((m) => ({ ...m, title: "", organizer: "", proofUrl: "" }));
      await load();
    }
  }

  async function runImport() {
    if (!csvText.trim() || !activeTermId) return;
    const parsed = Papa.parse<Record<string, string>>(csvText.trim(), { header: true, skipEmptyLines: true });
    const rows = parsed.data.map((r) => ({
      pid: r.pid ?? r.PID ?? r.rollNo ?? "",
      subType: r.subType ?? r.category ?? r.type ?? "",
      title: r.title ?? "",
      organizer: r.organizer ?? "External",
      domain: r.domain ?? "Core AI",
      level: r.level ?? "",
      eventDate: r.eventDate ?? r.date ?? new Date().toISOString().slice(0, 10),
      proofUrl: r.proofUrl ?? r.proof ?? "",
    }));
    const res = await fetch("/api/activities/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ termId: activeTermId, rows, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    const json = await res.json();
    setImportResult(json);
    if (res.ok && json.inserted > 0) {
      showToast(`Imported ${json.inserted} entries`);
      setStatusTab("PENDING");
      await load();
    }
  }

  async function saveRulePoints(ruleId: string, basePoints: number, semesterCap: number) {
    const res = await fetch(`/api/rubric/${ruleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        basePoints,
        semesterCap,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    if (res.ok) {
      showToast("Points updated");
      await refreshBootstrap();
    } else {
      const err = await res.json();
      showToast(err.error ?? "Only HoD can edit points");
    }
  }

  const chosenRule = rules.find((r) => r.id === manual.ruleId);
  const chosenLevels = chosenRule ? parseLevelOptions(chosenRule.levelOptions) : [];
  const isHod = activeUser?.role === "HOD";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">Activities</h1>
          <p className="mt-1 text-[14px] text-muted">
            Log achievements, review submitted proofs, and keep extracurricular points in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowPoints(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <SlidersHorizontal className="h-4 w-4 text-muted" />
            Points
          </button>
          <button
            onClick={() => {
              setImportResult(null);
              setShowImport(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <FileSpreadsheet className="h-4 w-4 text-muted" />
            Import CSV
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 dark:bg-teal-700 px-3.5 py-2 text-[13px] font-medium text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add activity
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-[13px]">
        {(
          [
            { key: "PENDING", label: "Pending review" },
            { key: "APPROVED", label: "Approved" },
            { key: "ALL", label: "All" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setStatusTab(t.key)}
            className={`rounded px-3.5 py-1.5 font-medium transition-colors ${
              statusTab === t.key ? "bg-navy-900 dark:bg-teal-700 text-white" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Calm List */}
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {loading ? (
          <div className="px-6 py-14 text-center text-[14px] text-muted">Loading activities...</div>
        ) : activities.length === 0 ? (
          <div className="px-6 py-14 text-center text-[14px] text-muted">
            Nothing here right now.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {activities.map((a) => (
              <div
                key={a.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[14px] text-ink">{a.title}</span>
                    <span className="text-[12px] font-semibold text-teal-700 tabular-nums">
                      +{a.pointsPreview} pts
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                    <button
                      onClick={() => openStudentDrawer(a.student.id)}
                      className="font-medium text-ink/85 hover:text-teal-700 hover:underline"
                    >
                      {a.student.name}
                    </button>
                    <span>· {a.student.year} {a.student.rollNo}</span>
                    <span>· {a.rule.category}</span>
                    <span>· {formatDate(a.eventDate)}</span>
                    {a.proofUrl && (
                      <a
                        href={a.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                      >
                        Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {a.status === "PENDING" ? (
                    <>
                      <button
                        onClick={() => updateStatus(a.id, "APPROVED")}
                        className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-3 py-1.5 text-[12px] font-medium text-white hover:opacity-90"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        onClick={() => updateStatus(a.id, "REJECTED")}
                        className="rounded-md border border-line px-2.5 py-1.5 text-[12px] font-medium text-muted hover:text-ink"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <StatusPill label={a.status.replace("_", " ")} tone={activityStatusTone(a.status)} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Activity Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/45 p-4">
          <form onSubmit={submitManual} className="w-full max-w-[480px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-ink">Add activity</h2>
              <button type="button" onClick={() => setShowAdd(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-[13px]">
              <label className="block">
                <span className="font-medium text-ink">Student</span>
                <select
                  value={manual.studentId}
                  onChange={(e) => setManual((m) => ({ ...m, studentId: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.year} · {s.rollNo})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-ink">Category</span>
                <select
                  value={manual.ruleId}
                  onChange={(e) => {
                    const rule = rules.find((r) => r.id === e.target.value);
                    const opts = rule ? parseLevelOptions(rule.levelOptions) : [];
                    setManual((m) => ({ ...m, ruleId: e.target.value, level: opts[0]?.label ?? "" }));
                  }}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>{r.subType}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-ink">Level</span>
                  <select
                    value={manual.level}
                    onChange={(e) => setManual((m) => ({ ...m, level: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                  >
                    {chosenLevels.map((l) => (
                      <option key={l.label} value={l.label}>{l.label} ({l.multiplier}x)</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-medium text-ink">Date</span>
                  <input
                    type="date"
                    required
                    value={manual.eventDate}
                    onChange={(e) => setManual((m) => ({ ...m, eventDate: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                  />
                </label>
              </div>
              <label className="block">
                <span className="font-medium text-ink">Title</span>
                <input
                  required
                  value={manual.title}
                  onChange={(e) => setManual((m) => ({ ...m, title: e.target.value }))}
                  placeholder="e.g., Smart India Hackathon Finalist"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </label>
              <label className="block">
                <span className="font-medium text-ink">Proof link (optional)</span>
                <input
                  value={manual.proofUrl}
                  onChange={(e) => setManual((m) => ({ ...m, proofUrl: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink">
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-navy-900 dark:bg-teal-700 px-4 py-2 text-[13px] font-medium text-white">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import CSV Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/45 p-4">
          <div className="w-full max-w-[560px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-ink">Import Google Form CSV</h2>
                <p className="text-[13px] text-muted">
                  Columns: <code>pid, subType, title, organizer, level, eventDate, proofUrl</code>
                </p>
              </div>
              <button onClick={() => setShowImport(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink">
              Choose .csv file
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) f.text().then((t) => setCsvText(t));
                }}
              />
            </label>
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={6}
              placeholder="Paste CSV rows exported from Google Sheets..."
              className="w-full rounded-md border border-line bg-canvas p-3 text-[12px] text-ink"
            />
            {importResult && (
              <div className="rounded-md bg-canvas px-3 py-2 text-[13px] text-ink tabular-nums">
                Added: {importResult.inserted} · Duplicates skipped: {importResult.duplicates} · Errors: {importResult.errors.length}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowImport(false)} className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink">
                Close
              </button>
              <button onClick={runImport} className="rounded-md bg-navy-900 dark:bg-teal-700 px-4 py-2 text-[13px] font-medium text-white">
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simple Points Drawer */}
      {showPoints && (
        <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/40">
          <div className="flex-1" onClick={() => setShowPoints(false)} />
          <aside className="flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[17px] font-semibold text-ink">Point weights</h2>
                <p className="text-[12px] text-muted">
                  {isHod ? "Editable by HoD" : "Switch to HoD role to edit"}
                </p>
              </div>
              <button onClick={() => setShowPoints(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 divide-y divide-line overflow-y-auto px-5 py-2">
              {editableRules.map((r, idx) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{r.subType}</div>
                    <div className="text-[12px] text-muted">{r.category}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="number"
                      disabled={!isHod}
                      value={r.basePoints}
                      onChange={(e) => {
                        const next = [...editableRules];
                        next[idx] = { ...r, basePoints: Number(e.target.value) };
                        setEditableRules(next);
                      }}
                      className="w-14 rounded border border-line bg-canvas px-2 py-1 text-center font-medium text-ink tabular-nums disabled:opacity-60"
                      title="Base points"
                    />
                    <input
                      type="number"
                      disabled={!isHod}
                      value={r.semesterCap}
                      onChange={(e) => {
                        const next = [...editableRules];
                        next[idx] = { ...r, semesterCap: Number(e.target.value) };
                        setEditableRules(next);
                      }}
                      className="w-14 rounded border border-line bg-canvas px-2 py-1 text-center text-muted tabular-nums disabled:opacity-60"
                      title="Semester cap"
                    />
                    {isHod && (
                      <button
                        onClick={() => saveRulePoints(r.id, r.basePoints, r.semesterCap)}
                        className="rounded bg-teal-700 px-2.5 py-1 text-[12px] font-medium text-white"
                      >
                        Save
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
