"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Papa from "papaparse";
import { Download, FileSpreadsheet, Upload, X, AlertTriangle, TrendingUp, Calendar } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { useApp } from "@/components/AppContext";
import { StatusPill } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { downloadCsv } from "@/lib/utils";

interface SubjectRow {
  id: string;
  subjectCode: string;
  subjectName: string;
  iseMarks: number;
  iseMax: number;
  mseMarks: number;
  mseMax: number;
  eseMarks: number;
  eseMax: number;
  twMarks: number;
  twMax: number;
  msePct: number;
  esePct: number;
  isePct: number;
  totalMarks: number;
  totalMax: number;
  delta: number;
  isMseRisk: boolean;
  isImproved: boolean;
  student: { id: string; pid: string; rollNo: string; name: string; year: string; batchLabel: string; learnerTag: string };
  term: { shortLabel: string };
}

interface AcademicsPayload {
  summary: {
    totalStudents: number;
    totalRecords: number;
    mseRiskRows: number;
    mseRiskStudents: number;
    improvedRows: number;
    avgDelta: number;
  };
  subjectSummary: Array<{
    code: string;
    name: string;
    shortLabel: string;
    count: number;
    avgIsePct: number;
    avgMsePct: number;
    avgEsePct: number;
    mseRisk: number;
    improved: number;
  }>;
  rows: SubjectRow[];
}

const SAMPLE_TEACHER_CSV = `pid,subjectCode,subjectName,iseMarks,iseMax,mseMarks,mseMax,eseMarks,eseMax,twMarks,twMax
241007,AML501,Machine Learning,14,20,7,20,38,60,19,25
241011,AML501,Machine Learning,12,20,6,20,34,60,18,25
251008,AML301,Data Structures & Algorithms,13,20,6,20,35,60,17,25
261007,FEC101,Engineering Mathematics I,13,20,7,20,39,60,18,25`;

export default function AcademicsPage() {
  const { selectedTermId, terms, activeUser, openStudentDrawer, showToast } = useApp();
  const [year, setYear] = useState("ALL");
  const [filterMode, setFilterMode] = useState<"ALL" | "RISK" | "IMPROVED">("ALL");
  const [data, setData] = useState<AcademicsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importResult, setImportResult] = useState<{ upserted: number; errors: string[] } | null>(null);

  const activeTermId =
    selectedTermId !== "all" ? selectedTermId : terms.find((t) => t.isActive)?.id ?? terms[0]?.id ?? "";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ year, termId: selectedTermId });
      const res = await fetch(`/api/academics?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [year, selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRows = useMemo(() => {
    if (!data) return [];
    if (filterMode === "RISK") return data.rows.filter((r) => r.isMseRisk);
    if (filterMode === "IMPROVED") return data.rows.filter((r) => r.isImproved);
    return data.rows;
  }, [data, filterMode]);

  const graph = useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    if (!data) return { nodes: [], edges: [] };
    const nodes: GraphNode[] = [
      { id: "hub-acad", label: "MSE -> ESE Marks", count: data.summary.totalRecords, group: "hub", meta: `Avg delta: ${data.summary.avgDelta >= 0 ? "+" : ""}${data.summary.avgDelta}%` },
    ];
    const edges: GraphEdge[] = [];
    for (const s of data.subjectSummary) {
      nodes.push({
        id: `sub-${s.code}`,
        label: s.code,
        count: s.count,
        group: s.mseRisk > 0 ? "status" : "category",
        meta: `${s.name} · MSE ${s.avgMsePct}% -> ESE ${s.avgEsePct}% (${s.mseRisk} risk)`,
      });
      edges.push({
        source: "hub-acad",
        target: `sub-${s.code}`,
        weight: s.count,
        tone: s.mseRisk > 0 ? "alert" : "accent",
      });
    }
    if (data.summary.mseRiskRows > 0) {
      nodes.push({ id: "node-risk", label: "MSE Early Warnings", count: data.summary.mseRiskRows, group: "risk", meta: "Click to filter <40% MSE", dashed: true });
      edges.push({ source: "hub-acad", target: "node-risk", weight: data.summary.mseRiskRows, tone: "alert" });
    }
    if (data.summary.improvedRows > 0) {
      nodes.push({ id: "node-imp", label: "Improved (+8%+)", count: data.summary.improvedRows, group: "outcome", meta: "Click to filter MSE->ESE gains" });
      edges.push({ source: "hub-acad", target: "node-imp", weight: data.summary.improvedRows, tone: "accent" });
    }
    return { nodes, edges };
  }, [data]);

  async function runImport() {
    if (!csvText.trim() || !activeTermId) return;
    const parsed = Papa.parse<Record<string, string>>(csvText.trim(), { header: true, skipEmptyLines: true });
    const rows = parsed.data.map((r) => ({
      pid: r.pid ?? r.PID ?? r.rollNo ?? "",
      subjectCode: r.subjectCode ?? r.code ?? "",
      subjectName: r.subjectName ?? r.subject ?? r.subjectCode ?? "",
      iseMarks: Number(r.iseMarks ?? r.ISE ?? 0),
      iseMax: Number(r.iseMax ?? 20),
      mseMarks: Number(r.mseMarks ?? r.MSE ?? 0),
      mseMax: Number(r.mseMax ?? 20),
      eseMarks: Number(r.eseMarks ?? r.ESE ?? 0),
      eseMax: Number(r.eseMax ?? 60),
      twMarks: Number(r.twMarks ?? r.TW ?? 0),
      twMax: Number(r.twMax ?? 25),
    }));

    const res = await fetch("/api/academics/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ termId: activeTermId, rows, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    const json = await res.json();
    setImportResult(json);
    if (res.ok && json.upserted > 0) {
      showToast(`Saved ${json.upserted} subject marks rows`);
      await load();
    }
  }

  function exportMarks() {
    downloadCsv(
      `sfit-aiml-mse-ese-${year.toLowerCase()}.csv`,
      ["PID", "Roll No", "Student", "Year", "Batch", "Subject Code", "Subject", "ISE", "MSE", "MSE %", "ESE", "ESE %", "Delta %", "TW"],
      filteredRows.map((r) => [
        r.student.pid,
        r.student.rollNo,
        r.student.name,
        r.student.year,
        r.student.batchLabel,
        r.subjectCode,
        r.subjectName,
        `${r.iseMarks}/${r.iseMax}`,
        `${r.mseMarks}/${r.mseMax}`,
        r.msePct,
        `${r.eseMarks}/${r.eseMax}`,
        r.esePct,
        r.delta,
        `${r.twMarks}/${r.twMax}`,
      ])
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            MSE &amp; ESE teacher marks
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Import subject-wise teacher Excel sheets (ISE, MSE, ESE, TW) to spot early warnings after mid-sem and track recovery through end-sem.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => {
              setImportResult(null);
              setShowImport(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            Import teacher CSV
          </button>
          <button
            onClick={exportMarks}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Cohort Segmented Bar (FE / SE / TE / BE) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
        <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-[13px]">
          {[
            { k: "ALL", label: "All years" },
            { k: "FE", label: "FE (2026-30)" },
            { k: "SE", label: "SE (2025-29)" },
            { k: "TE", label: "TE (2024-28)" },
            { k: "BE", label: "BE (May '28)" },
          ].map((y) => (
            <button
              key={y.k}
              onClick={() => setYear(y.k)}
              className={`rounded px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                year === y.k ? "bg-navy-900 text-white" : "text-muted hover:text-ink"
              }`}
            >
              {y.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-[13px]">
          {[
            { k: "ALL" as const, label: "All rows" },
            { k: "RISK" as const, label: "MSE <40% warnings" },
            { k: "IMPROVED" as const, label: "Improved (+8%+)" },
          ].map((m) => (
            <button
              key={m.k}
              onClick={() => setFilterMode(m.k)}
              className={`rounded px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                filterMode === m.k ? "bg-teal-700 text-white" : "text-muted hover:text-ink"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {year === "BE" ? (
        <div className="rounded-lg border border-line bg-surface p-10 text-center space-y-2">
          <Calendar className="mx-auto h-7 w-7 text-teal-700" />
          <h2 className="text-[18px] font-semibold text-ink">First BE-AIML batch arrives in July 2027</h2>
          <p className="mx-auto max-w-[540px] text-[14px] text-muted">
            Your pioneer <strong>2024–28 batch</strong> is currently in <strong>TE-AIML</strong> and will graduate as the department&apos;s first BE cohort in <strong>May 2028</strong>. Switch to the <strong>TE (2024-28)</strong> tab to review their live MSE → ESE progression.
          </p>
        </div>
      ) : loading || !data ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center text-[14px] text-muted">
          Loading subject evaluation sheets...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Subject mark entries</div>
              <div className="mt-1 text-[24px] font-bold text-ink tabular-nums">{data.summary.totalRecords}</div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">MSE early warnings (&lt;40%)</div>
              <div className="mt-1 flex items-center gap-1.5 text-[24px] font-bold text-[#B91C1C] dark:text-[#FCA5A5] tabular-nums">
                <AlertTriangle className="h-5 w-5" />
                {data.summary.mseRiskStudents}
              </div>
              <div className="text-[12px] text-muted tabular-nums">{data.summary.mseRiskRows} subject entries</div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">MSE → ESE improved (+8%+)</div>
              <div className="mt-1 flex items-center gap-1.5 text-[24px] font-bold text-teal-700 tabular-nums">
                <TrendingUp className="h-5 w-5" />
                {data.summary.improvedRows}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Average MSE → ESE delta</div>
              <div className={`mt-1 text-[24px] font-bold tabular-nums ${data.summary.avgDelta >= 0 ? "text-[#15803D] dark:text-[#86EFAC]" : "text-[#B91C1C] dark:text-[#FCA5A5]"}`}>
                {data.summary.avgDelta >= 0 ? "+" : ""}
                {data.summary.avgDelta}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-[16px] font-semibold text-ink">Average MSE % vs. ESE % by subject</h2>
              <p className="text-[13px] text-muted">Spot difficult subjects early and confirm post-MSE mentoring impact</p>
              <div className="mt-4 h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.subjectSummary} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF2" vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#52606D" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#52606D" }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E3E7EC", borderRadius: "8px", fontSize: "13px" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="avgMsePct" name="Avg MSE %" fill="#D97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avgEsePct" name="Avg ESE %" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <KnowledgeGraph
              title="Evaluation & intervention graph"
              subtitle="Click warning or improved nodes to filter the sheet below."
              nodes={graph.nodes}
              edges={graph.edges}
              height={310}
              onNodeClick={(n) => {
                if (n.id === "node-risk") setFilterMode((m) => (m === "RISK" ? "ALL" : "RISK"));
                if (n.id === "node-imp") setFilterMode((m) => (m === "IMPROVED" ? "ALL" : "IMPROVED"));
              }}
            />
          </div>

          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="border-b border-line px-5 py-3.5 text-[14px] font-semibold text-ink">
              Subject-wise marks <span className="font-normal text-muted tabular-nums">({filteredRows.length})</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line bg-canvas/70 text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Student</th>
                    <th className="px-3 py-2.5 font-medium">Subject</th>
                    <th className="px-3 py-2.5 font-medium text-right">ISE</th>
                    <th className="px-3 py-2.5 font-medium text-right">MSE</th>
                    <th className="px-3 py-2.5 font-medium text-right">ESE</th>
                    <th className="px-3 py-2.5 font-medium text-right">TW</th>
                    <th className="px-3 py-2.5 font-medium text-right">MSE → ESE Δ</th>
                    <th className="px-5 py-2.5 font-medium text-right">Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredRows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => openStudentDrawer(r.student.id)}
                      className="cursor-pointer hover:bg-teal-50/45"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-ink">{r.student.name}</div>
                        <div className="text-[12px] text-muted tabular-nums">
                          {r.student.year} ({r.student.batchLabel}) · {r.student.rollNo}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-ink">{r.subjectCode}</div>
                        <div className="text-[12px] text-muted">{r.subjectName}</div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted">{r.iseMarks}/{r.iseMax}</td>
                      <td className={`px-3 py-3 text-right tabular-nums font-medium ${r.isMseRisk ? "text-[#B91C1C] dark:text-[#FCA5A5]" : "text-ink"}`}>
                        {r.mseMarks}/{r.mseMax} ({r.msePct}%)
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums font-medium text-ink">
                        {r.eseMarks}/{r.eseMax} ({r.esePct}%)
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted">{r.twMarks}/{r.twMax}</td>
                      <td className={`px-3 py-3 text-right tabular-nums font-semibold ${r.delta >= 8 ? "text-[#15803D] dark:text-[#86EFAC]" : r.delta <= -8 ? "text-[#B91C1C] dark:text-[#FCA5A5]" : "text-muted"}`}>
                        {r.delta >= 0 ? "+" : ""}
                        {r.delta}%
                      </td>
                      <td className="px-5 py-3 text-right">
                        <StatusPill
                          label={r.isImproved ? "Improved" : r.isMseRisk ? "MSE risk" : "Steady"}
                          tone={r.isImproved ? "teal" : r.isMseRisk ? "red" : "slate"}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Teacher CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/45 p-4">
          <div className="w-full max-w-[680px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-ink">Import teacher MSE/ESE Excel CSV</h2>
                <p className="text-[13px] text-muted">
                  Export your faculty Excel sheet as CSV with: <code>pid, subjectCode, subjectName, iseMarks, mseMarks, eseMarks, twMarks</code>
                </p>
              </div>
              <button onClick={() => setShowImport(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCsvText(SAMPLE_TEACHER_CSV)}
                className="inline-flex items-center gap-1.5 rounded-md border border-teal-700/40 bg-teal-50 px-3 py-1.5 text-[13px] font-medium text-teal-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Load sample teacher CSV
              </button>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink">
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
              rows={7}
              placeholder="Paste teacher marks CSV here..."
              className="w-full rounded-md border border-line bg-canvas p-3 text-[12px] text-ink focus:border-teal-700 focus:outline-none"
            />

            {importResult && (
              <div className="rounded-md border border-line bg-canvas p-3 text-[13px]">
                <div className="font-medium text-ink tabular-nums">
                  Upserted: {importResult.upserted} · Errors: {importResult.errors.length}
                </div>
                {importResult.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
                    {importResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setShowImport(false)} className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink">
                Close
              </button>
              <button onClick={runImport} className="rounded-md bg-navy-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-navy-800">
                Import &amp; update dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
