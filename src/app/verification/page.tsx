"use client";

import React, { useEffect, useState, useCallback } from "react";
import Papa from "papaparse";
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Upload,
  X,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { StatusPill, activityStatusTone } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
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
  source: string;
  pointsPreview: number;
  possibleDuplicate: boolean;
  student: { id: string; pid: string; rollNo: string; name: string; year: string; batch: string };
  rule: { id: string; category: string; subType: string; basePoints: number; semesterCap: number };
  term: { shortLabel: string };
}

const SAMPLE_GOOGLE_FORM_CSV = `pid,subType,title,organizer,domain,level,eventDate,proofUrl
231007,Technical Workshop / Bootcamp,FastAPI & Docker ML Deployment Workshop,SFIT AIML Dept,MLOps,2 to 5 Days,2026-10-12,https://drive.google.com/file/d/DEMO_CSV_1/view
241008,NPTEL / SWAYAM / Pro Cert,NPTEL Python for Data Science,NPTEL / SWAYAM,Data Analytics,Completed,2026-10-15,https://drive.google.com/file/d/DEMO_CSV_2/view
231001,Hackathon / AI Competition,Smart Mumbai Mobility AI Challenge,CSI Mumbai,Computer Vision,Top 3 Winner,2026-10-18,https://drive.google.com/file/d/DEMO_CSV_3/view
251007,Guest Lecture / Webinar / Quiz,Industry Talk on Responsible GenAI,SFIT NDLI Club,GenAI,Attended,2026-10-20,https://drive.google.com/file/d/DEMO_CSV_4/view`;

export default function VerificationPage() {
  const { selectedTermId, terms, rules, students, activeUser, showToast } = useApp();
  const [statusTab, setStatusTab] = useState("PENDING");
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importResult, setImportResult] = useState<{ inserted: number; duplicates: number; errors: string[] } | null>(null);

  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({
    studentId: "",
    ruleId: "",
    level: "",
    title: "",
    organizer: "",
    domain: "GenAI",
    eventDate: new Date().toISOString().slice(0, 10),
    proofUrl: "",
    autoApprove: false,
  });

  const activeTermId =
    selectedTermId !== "all" ? selectedTermId : terms.find((t) => t.isActive)?.id ?? terms[0]?.id ?? "";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusTab, termId: selectedTermId });
      const res = await fetch(`/api/activities?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setActivities(json.activities ?? []);
        setSelectedId((prev) =>
          (json.activities ?? []).some((a: ActivityRow) => a.id === prev)
            ? prev
            : json.activities?.[0]?.id ?? null
        );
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

  const selected = activities.find((a) => a.id === selectedId) ?? null;

  async function review(newStatus: "APPROVED" | "REJECTED" | "NEEDS_FIX" | "PENDING") {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/activities/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          reviewNote: note.trim(),
          actorName: activeUser?.name,
          actorRole: activeUser?.role,
          reviewerId: activeUser?.id,
        }),
      });
      if (res.ok) {
        showToast(`Marked "${selected.title}" as ${newStatus.replace("_", " ")}`);
        setNote("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function runCsvImport() {
    if (!csvText.trim() || !activeTermId) return;
    const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
      header: true,
      skipEmptyLines: true,
    });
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
      body: JSON.stringify({
        termId: activeTermId,
        rows,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    const json = await res.json();
    setImportResult(json);
    if (res.ok && json.inserted > 0) {
      showToast(`Imported ${json.inserted} submissions into Pending queue`);
      setStatusTab("PENDING");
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
        organizer: manual.organizer,
        domain: manual.domain,
        eventDate: manual.eventDate,
        proofUrl: manual.proofUrl,
        autoApprove: manual.autoApprove,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(json.createdCount > 0 ? "Activity recorded" : "Skipped duplicate submission");
      setShowManual(false);
      setManual((m) => ({ ...m, title: "", organizer: "", proofUrl: "" }));
      await load();
    }
  }

  const chosenRule = rules.find((r) => r.id === manual.ruleId);
  const chosenLevels = chosenRule ? parseLevelOptions(chosenRule.levelOptions) : [];

  const queueGraph = React.useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    const nodes: GraphNode[] = [
      { id: "hub-q", label: `${statusTab} Queue`, count: activities.length, group: "hub", meta: "Click a source or category node" },
    ];
    const edges: GraphEdge[] = [];
    const bySource = new Map<string, number>();
    const byRule = new Map<string, number>();
    const dupCount = activities.filter((a) => a.possibleDuplicate).length;
    for (const a of activities) {
      bySource.set(a.source, (bySource.get(a.source) ?? 0) + 1);
      byRule.set(a.rule.subType, (byRule.get(a.rule.subType) ?? 0) + 1);
    }
    for (const [src, cnt] of bySource.entries()) {
      const id = `src-${src}`;
      nodes.push({ id, label: src.replace("_", " "), count: cnt, group: "status", meta: "Submission channel" });
      edges.push({ source: "hub-q", target: id, weight: cnt, tone: "accent" });
    }
    for (const [r, cnt] of byRule.entries()) {
      const id = `rule-${r}`;
      nodes.push({ id, label: r, count: cnt, group: "rule", meta: `${cnt} entries in current view` });
      edges.push({ source: "hub-q", target: id, weight: cnt });
    }
    if (dupCount > 0) {
      nodes.push({ id: "dup", label: "Duplicate Flags", count: dupCount, group: "risk", meta: "Review carefully before approval", dashed: true });
      edges.push({ source: "hub-q", target: "dup", weight: dupCount, tone: "alert" });
    }
    return { nodes, edges };
  }, [activities, statusTab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Verification queue &amp; import
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Students submit via @sfit.ac.in Google Form — coordinators verify proof PDFs here with zero student login needed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setImportResult(null);
              setShowImport(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            Import Google Form CSV
          </button>
          <button
            onClick={() => setShowManual(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            Add activity
          </button>
        </div>
      </div>

      {/* Status Segmented Tabs */}
      <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-[13px]">
        {[
          { key: "PENDING", label: "Pending review" },
          { key: "NEEDS_FIX", label: "Needs fix" },
          { key: "APPROVED", label: "Approved" },
          { key: "REJECTED", label: "Rejected" },
          { key: "ALL", label: "All" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setStatusTab(t.key)}
            className={`rounded px-3.5 py-1.5 font-medium transition-colors ${
              statusTab === t.key ? "bg-navy-900 text-white" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Split Review Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="rounded-lg border border-line bg-surface lg:col-span-2">
          <div className="border-b border-line px-4 py-3 text-[13px] font-medium text-muted tabular-nums">
            {loading ? "Loading..." : `${activities.length} submission${activities.length === 1 ? "" : "s"}`}
          </div>
          <div className="max-h-[580px] divide-y divide-line overflow-y-auto">
            {!loading && activities.length === 0 && (
              <div className="px-5 py-12 text-center text-[13px] text-muted">
                Queue is clear for this status.
              </div>
            )}
            {activities.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  setSelectedId(a.id);
                  setNote(a.reviewNote ?? "");
                }}
                className={`block w-full px-4 py-3.5 text-left transition-colors ${
                  selectedId === a.id ? "bg-teal-50/75" : "hover:bg-canvas/70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-[14px] text-ink leading-snug">{a.title}</div>
                  <span className="shrink-0 text-[12px] font-semibold text-teal-700 tabular-nums">
                    +{a.pointsPreview}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-muted tabular-nums">
                  <span className="font-medium text-ink/80">{a.student.name}</span>
                  <span>· {a.student.year} {a.student.rollNo}</span>
                  <span>· {a.source.replace("_", " ")}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] text-muted">{a.rule.subType}</span>
                  <StatusPill label={a.status.replace("_", " ")} tone={activityStatusTone(a.status)} />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 lg:col-span-3">
          {!selected ? (
            <div className="flex h-full min-h-[300px] items-center justify-center text-[14px] text-muted">
              Select a submission from the left to inspect proof details and approve points.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-[19px] font-semibold text-ink">{selected.title}</h2>
                  <p className="mt-1 text-[13px] text-muted">
                    {selected.organizer} · {selected.domain} · {formatDate(selected.eventDate)}
                  </p>
                </div>
                <StatusPill label={selected.status.replace("_", " ")} tone={activityStatusTone(selected.status)} />
              </div>

              {selected.possibleDuplicate && (
                <div className="flex items-center gap-2 rounded-md border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#854D0E] dark:bg-[#2F1E04] px-3.5 py-2.5 text-[13px] text-[#92400E] dark:text-[#FCD34D]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Possible duplicate detected for this student — double-check certificate before approving.
                </div>
              )}

              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-[13px]">
                <div className="rounded-md bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Student</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {selected.student.name} ({selected.student.year}-AIML · {selected.student.rollNo} · PID {selected.student.pid})
                  </dd>
                </div>
                <div className="rounded-md bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Scoring rule</dt>
                  <dd className="mt-0.5 font-medium text-ink">{selected.rule.subType}</dd>
                </div>
                <div className="rounded-md bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Level &amp; calculated points</dt>
                  <dd className="mt-0.5 font-semibold text-teal-700 tabular-nums">
                    {selected.level} · {selected.rule.basePoints} base × {selected.multiplier} = {selected.pointsPreview} pts
                  </dd>
                </div>
                <div className="rounded-md bg-canvas px-3.5 py-2.5">
                  <dt className="text-muted">Proof attachment</dt>
                  <dd className="mt-0.5">
                    {selected.proofUrl ? (
                      <a
                        href={selected.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                      >
                        Open Drive / Proof PDF <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="font-medium text-[#B91C1C]">No proof link attached</span>
                    )}
                  </dd>
                </div>
              </dl>

              <div>
                <label className="block text-[13px] font-medium text-ink">
                  Reviewer note (saved in audit log)
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="e.g., Certificate ID verified on NPTEL portal, or explain why fix is needed..."
                  className="mt-1.5 w-full rounded-md border border-line bg-canvas px-3 py-2 text-[13px] text-ink focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  disabled={saving}
                  onClick={() => review("APPROVED")}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-[13px] font-medium text-white hover:bg-teal-600 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Approve &amp; award pts
                </button>
                <button
                  disabled={saving}
                  onClick={() => review("NEEDS_FIX")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#854D0E] dark:bg-[#2F1E04] px-3.5 py-2 text-[13px] font-medium text-[#92400E] dark:text-[#FCD34D] hover:bg-[#FEF3C7] dark:hover:bg-[#3F2906] disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  Request fix
                </button>
                <button
                  disabled={saving}
                  onClick={() => review("REJECTED")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] dark:border-[#991B1B] dark:bg-[#331012] px-3.5 py-2 text-[13px] font-medium text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#451518] disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                  Reject
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Queue Flow Graph */}
      <KnowledgeGraph
        title="Submission source & category graph"
        subtitle="Dynamically maps every submission in the active queue tab to its channel, rubric type, and duplicate warnings."
        nodes={queueGraph.nodes}
        edges={queueGraph.edges}
        height={310}
      />

      {/* Google Form CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4">
          <div className="w-full max-w-[660px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-ink">Import Google Form CSV</h2>
                <p className="text-[13px] text-muted">
                  Columns: <code>pid, subType, title, organizer, domain, level, eventDate, proofUrl</code>
                </p>
              </div>
              <button onClick={() => setShowImport(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCsvText(SAMPLE_GOOGLE_FORM_CSV)}
                className="inline-flex items-center gap-1.5 rounded-md border border-teal-700/40 bg-teal-50 px-3 py-1.5 text-[13px] font-medium text-teal-700 hover:bg-teal-100/60"
              >
                <Upload className="h-3.5 w-3.5" />
                Load sample Google Form CSV
              </button>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-line/50">
                Choose .csv file
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) f.text().then((txt) => setCsvText(txt));
                  }}
                />
              </label>
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={8}
              placeholder="Paste CSV content exported from Google Sheets..."
              className="w-full rounded-md border border-line bg-canvas p-3 text-[12px] text-ink focus:border-teal-700 focus:outline-none"
            />

            {importResult && (
              <div className="rounded-md border border-line bg-canvas p-3 text-[13px]">
                <div className="font-medium text-ink tabular-nums">
                  Queued: {importResult.inserted} · Duplicates skipped: {importResult.duplicates} · Errors: {importResult.errors.length}
                </div>
                {importResult.errors.length > 0 && (
                  <ul className="mt-1.5 list-disc pl-5 text-[12px] text-[#991B1B]">
                    {importResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImport(false)}
                className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
              >
                Close
              </button>
              <button
                onClick={runCsvImport}
                className="rounded-md bg-navy-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
              >
                Validate &amp; import to queue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Entry Modal */}
      {showManual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4">
          <form
            onSubmit={submitManual}
            className="w-full max-w-[540px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-ink">Record student activity</h2>
              <button type="button" onClick={() => setShowManual(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[13px]">
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Student</label>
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
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Activity type (rubric)</label>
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
                    <option key={r.id} value={r.id}>
                      {r.subType} ({r.basePoints} base pts)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink">Level / outcome</label>
                <select
                  value={manual.level}
                  onChange={(e) => setManual((m) => ({ ...m, level: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {chosenLevels.map((l) => (
                    <option key={l.label} value={l.label}>
                      {l.label} ({l.multiplier}x)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink">AI domain</label>
                <select
                  value={manual.domain}
                  onChange={(e) => setManual((m) => ({ ...m, domain: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {["GenAI", "Computer Vision", "NLP", "Data Analytics", "MLOps", "IoT & Edge", "Core AI"].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Title</label>
                <input
                  required
                  value={manual.title}
                  onChange={(e) => setManual((m) => ({ ...m, title: e.target.value }))}
                  placeholder="e.g., IEEE Paper on Federated Learning"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div>
                <label className="block font-medium text-ink">Organizer</label>
                <input
                  required
                  value={manual.organizer}
                  onChange={(e) => setManual((m) => ({ ...m, organizer: e.target.value }))}
                  placeholder="e.g., SFIT / IEEE / NPTEL"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div>
                <label className="block font-medium text-ink">Event date</label>
                <input
                  required
                  type="date"
                  value={manual.eventDate}
                  onChange={(e) => setManual((m) => ({ ...m, eventDate: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Proof URL (Google Drive / DOI / GitHub)</label>
                <input
                  value={manual.proofUrl}
                  onChange={(e) => setManual((m) => ({ ...m, proofUrl: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 text-ink">
                <input
                  type="checkbox"
                  checked={manual.autoApprove}
                  onChange={(e) => setManual((m) => ({ ...m, autoApprove: e.target.checked }))}
                />
                Approve immediately (skip pending queue)
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManual(false)}
                className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-navy-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
              >
                Save activity
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
