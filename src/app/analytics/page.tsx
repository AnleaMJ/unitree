"use client";

import React, { useEffect, useMemo, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Download, Search, Printer } from "lucide-react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { useApp } from "@/components/AppContext";
import { StatusPill, tierTone } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { downloadCsv } from "@/lib/utils";

interface ScoredStudent {
  id: string;
  pid: string;
  rollNo: string;
  name: string;
  year: string;
  batch: string;
  admissionType: string;
  mentorName: string;
  cgpa: number;
  attendancePct: number;
  backlogCount: number;
  rawTotal: number;
  cappedTotal: number;
  normalizedActivity: number;
  holisticIndex: number;
  activityCount: number;
  pendingCount: number;
  tier: string;
  quadrant: string;
}

interface AnalyticsPayload {
  settings: { academicWeightPct: number; attendanceThreshold: number };
  thresholds: { targetFullPoints: number; cgpaThreshold: number; activityThreshold: number };
  summary: {
    totalStudents: number;
    verifiedActivities: number;
    avgScore: number;
    activeStudentsPct: number;
    zeroActivityCount: number;
    starCount: number;
    defaulterCount: number;
  };
  students: ScoredStudent[];
  categoryTotals: Array<{ category: string; points: number; count: number }>;
  domainTotals: Array<{ domain: string; count: number; points: number }>;
  tierDistribution: Array<{ tier: string; count: number }>;
  quadrantCounts: Record<string, number>;
}

const QUAD_COLORS: Record<string, string> = {
  "All-Rounder": "#0F766E",
  "Book-Smart Push": "#2563EB",
  "Practical Builder": "#D97706",
  "Priority Mentoring": "#B91C1C",
};

type SortKey = "cappedTotal" | "holisticIndex" | "cgpa" | "attendancePct" | "activityCount" | "name";

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const { selectedTermId, openStudentDrawer } = useApp();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState("ALL");
  const [domain, setDomain] = useState("ALL");
  const [tierFilter, setTierFilter] = useState(searchParams.get("tier") ?? "ALL");
  const [quadFilter, setQuadFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [scoreMode, setScoreMode] = useState<"extracurricular" | "holistic">("extracurricular");
  const [sortKey, setSortKey] = useState<SortKey>("cappedTotal");
  const [sortAsc, setSortAsc] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ termId: selectedTermId, year, domain });
      const res = await fetch(`/api/analytics?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [selectedTermId, year, domain]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.students
      .filter((s) => (tierFilter === "ALL" ? true : s.tier === tierFilter))
      .filter((s) => (quadFilter === "ALL" ? true : s.quadrant === quadFilter))
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.rollNo.toLowerCase().includes(q) ||
            s.pid.toLowerCase().includes(q) ||
            s.mentorName.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === "string" && typeof bv === "string") {
          return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        }
        return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
      });
  }, [data, tierFilter, quadFilter, search, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === "name");
    }
  }

  const analyticsGraph = useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    if (!data) return { nodes: [], edges: [] };
    const nodes: GraphNode[] = [
      { id: "hub-act", label: "Filtered Cohort", count: filteredStudents.length, group: "hub", meta: `${data.summary.verifiedActivities} verified proofs` },
    ];
    const edges: GraphEdge[] = [];
    for (const c of data.categoryTotals) {
      nodes.push({ id: `cat-${c.category}`, label: c.category, count: c.count, group: "category", meta: `${c.points} capped pts` });
      edges.push({ source: "hub-act", target: `cat-${c.category}`, weight: c.count, tone: "accent" });
    }
    for (const d of data.domainTotals) {
      nodes.push({ id: `dom-${d.domain}`, label: d.domain, count: d.count, group: "domain", meta: `${d.points} pts` });
      edges.push({ source: "hub-act", target: `dom-${d.domain}`, weight: d.count });
    }
    for (const t of data.tierDistribution) {
      nodes.push({
        id: `tier-${t.tier}`,
        label: t.tier,
        count: t.count,
        group: t.tier === "Zero Activity" ? "risk" : "status",
        meta: "Click to filter table",
        dashed: t.tier === "Zero Activity" && t.count > 0,
      });
      edges.push({
        source: "hub-act",
        target: `tier-${t.tier}`,
        weight: Math.max(1, t.count),
        tone: t.tier === "Zero Activity" ? "alert" : "default",
      });
    }
    for (const s of filteredStudents.slice(0, 8)) {
      nodes.push({
        id: `stu-${s.id}`,
        label: s.name,
        count: Math.round(s.cappedTotal),
        group: "student",
        studentId: s.id,
        meta: `${s.year}-AIML · ${s.tier} · Click for 360° drawer`,
      });
      edges.push({ source: `tier-${s.tier}`, target: `stu-${s.id}`, weight: Math.max(1, s.activityCount) });
    }
    return { nodes, edges };
  }, [data, filteredStudents]);

  function exportFiltered() {
    downloadCsv(
      `sfit-aiml-extracurricular-report-${year.toLowerCase()}.csv`,
      [
        "PID",
        "Roll No",
        "Student Name",
        "Year",
        "Batch",
        "Mentor",
        "Verified Activities",
        "Raw Points",
        "Capped Weighted Score",
        "Holistic Index (0-100)",
        "CGPA",
        "Attendance %",
        "Backlogs",
        "Tier",
        "Quadrant",
      ],
      filteredStudents.map((s) => [
        s.pid,
        s.rollNo,
        s.name,
        s.year,
        s.batch,
        s.mentorName,
        s.activityCount,
        s.rawTotal,
        s.cappedTotal,
        s.holisticIndex,
        s.cgpa,
        s.attendancePct,
        s.backlogCount,
        s.tier,
        s.quadrant,
      ])
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Weighted extracurricular analytics
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Click any dot or row to inspect capped category points, proof links, and mentor context.
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <Printer className="h-4 w-4 text-muted" />
            Print
          </button>
          <button
            onClick={exportFiltered}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
          >
            <Download className="h-4 w-4" />
            Export CSV ({filteredStudents.length})
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Cohort Control (FE / SE / TE / BE) */}
          <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-[13px]">
            {["ALL", "FE", "SE", "TE", "BE"].map((y) => (
              <button
                key={y}
                onClick={() => setYear(y)}
                className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  year === y ? "bg-navy-900 text-white" : "text-muted hover:text-ink"
                }`}
              >
                {y === "ALL" ? "All years" : y}
              </button>
            ))}
          </div>

          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink focus:outline-none"
            aria-label="Filter by AI domain"
          >
            <option value="ALL">All domains</option>
            {["GenAI", "Computer Vision", "NLP", "Data Analytics", "MLOps", "IoT & Edge", "Core AI"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink focus:outline-none"
            aria-label="Filter by engagement tier"
          >
            <option value="ALL">All tiers</option>
            <option value="Star Performer">Star Performer</option>
            <option value="Active">Active</option>
            <option value="Moderate">Moderate</option>
            <option value="Zero Activity">Zero Activity</option>
          </select>

          <select
            value={quadFilter}
            onChange={(e) => setQuadFilter(e.target.value)}
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink focus:outline-none"
            aria-label="Filter by quadrant"
          >
            <option value="ALL">All quadrants</option>
            <option value="All-Rounder">All-Rounder</option>
            <option value="Book-Smart Push">Book-Smart Push</option>
            <option value="Practical Builder">Practical Builder</option>
            <option value="Priority Mentoring">Priority Mentoring</option>
          </select>
        </div>

        <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-[13px]">
          <button
            onClick={() => {
              setScoreMode("extracurricular");
              setSortKey("cappedTotal");
              setSortAsc(false);
            }}
            className={`rounded px-3 py-1 font-medium transition-colors ${
              scoreMode === "extracurricular" ? "bg-teal-700 text-white" : "text-muted hover:text-ink"
            }`}
          >
            Pure extracurricular
          </button>
          <button
            onClick={() => {
              setScoreMode("holistic");
              setSortKey("holisticIndex");
              setSortAsc(false);
            }}
            className={`rounded px-3 py-1 font-medium transition-colors ${
              scoreMode === "holistic" ? "bg-teal-700 text-white" : "text-muted hover:text-ink"
            }`}
          >
            Holistic ({data?.settings.academicWeightPct ?? 60}/{100 - (data?.settings.academicWeightPct ?? 60)})
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center text-[14px] text-muted">
          Computing weighted scores from live rubric rules...
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Average weighted score</div>
              <div className="mt-1 text-[24px] font-bold text-ink tabular-nums">
                {data.summary.avgScore} <span className="text-[13px] font-normal text-muted">pts</span>
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Star performers</div>
              <div className="mt-1 text-[24px] font-bold text-teal-700 tabular-nums">
                {data.summary.starCount}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Zero-activity students</div>
              <div className="mt-1 text-[24px] font-bold text-[#B91C1C] dark:text-[#FCA5A5] tabular-nums">
                {data.summary.zeroActivityCount}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Verified proofs counted</div>
              <div className="mt-1 text-[24px] font-bold text-ink tabular-nums">
                {data.summary.verifiedActivities}
              </div>
            </div>
          </div>

          {/* Quadrant Scatter + Category Totals */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-5 xl:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">
                    Academic vs. extracurricular quadrant
                  </h2>
                  <p className="text-[13px] text-muted tabular-nums">
                    Cutoffs: CGPA {data.thresholds.cgpaThreshold} · Activity {data.thresholds.activityThreshold} pts (click any student point)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[12px]">
                  {Object.entries(QUAD_COLORS).map(([q, color]) => (
                    <button
                      key={q}
                      onClick={() => setQuadFilter(quadFilter === q ? "ALL" : q)}
                      className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-opacity ${
                        quadFilter !== "ALL" && quadFilter !== q ? "opacity-40" : "opacity-100"
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                      <span className="text-ink font-medium">{q}</span>
                      <span className="text-muted tabular-nums">({data.quadrantCounts[q] ?? 0})</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4 h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 14, right: 16, left: -8, bottom: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF2" />
                    <XAxis
                      type="number"
                      dataKey="cgpa"
                      name="CGPA"
                      domain={[5.5, 10]}
                      tick={{ fontSize: 12, fill: "#52606D" }}
                      label={{ value: "CGPA (CoE summary)", position: "insideBottom", offset: -6, fontSize: 12, fill: "#52606D" }}
                    />
                    <YAxis
                      type="number"
                      dataKey="cappedTotal"
                      name="Weighted Score"
                      tick={{ fontSize: 12, fill: "#52606D" }}
                      label={{ value: "Capped pts", angle: -90, position: "insideLeft", offset: 18, fontSize: 12, fill: "#52606D" }}
                    />
                    <ZAxis type="number" dataKey="activityCount" range={[65, 220]} />
                    <ReferenceLine x={data.thresholds.cgpaThreshold} stroke="#94A3B8" strokeDasharray="4 4" />
                    <ReferenceLine y={data.thresholds.activityThreshold} stroke="#94A3B8" strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const s = payload[0].payload as ScoredStudent;
                        return (
                          <div className="rounded-lg border border-line bg-surface p-3 text-[13px] shadow-md">
                            <div className="font-semibold text-ink">{s.name}</div>
                            <div className="text-[12px] text-muted tabular-nums">
                              {s.year}-AIML · {s.rollNo} · {s.quadrant}
                            </div>
                            <div className="mt-1.5 space-y-0.5 tabular-nums text-[12px]">
                              <div>CGPA: <strong>{s.cgpa.toFixed(2)}</strong></div>
                              <div>Weighted Score: <strong>{s.cappedTotal} pts</strong> (raw {s.rawTotal})</div>
                              <div>Attendance: <strong>{s.attendancePct.toFixed(1)}%</strong></div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={filteredStudents}
                      onClick={(point) => {
                        if (point && point.id) openStudentDrawer(point.id);
                      }}
                      className="cursor-pointer"
                    >
                      {filteredStudents.map((s) => (
                        <Cell key={s.id} fill={QUAD_COLORS[s.quadrant] ?? "#0F766E"} fillOpacity={0.88} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-[16px] font-semibold text-ink">Points by category</h2>
              <p className="text-[13px] text-muted">Capped contribution across filtered cohort</p>
              <div className="mt-4 h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.categoryTotals}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF2" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 12, fill: "#52606D" }} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={126}
                      tick={{ fontSize: 12, fill: "#102A43" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E3E7EC",
                        borderRadius: "8px",
                        fontSize: "13px",
                      }}
                    />
                    <Bar dataKey="points" fill="#0F766E" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Dynamic Obsidian Activity Cluster Graph */}
          <KnowledgeGraph
            title="Student–category–domain cluster graph"
            subtitle="Recomputes instantly as you change cohort, domain, or tier filters. Click a tier node to filter or a student node for their 360° drawer."
            nodes={analyticsGraph.nodes}
            edges={analyticsGraph.edges}
            height={380}
            onNodeClick={(n) => {
              if (n.studentId) {
                openStudentDrawer(n.studentId);
              } else if (n.id.startsWith("tier-")) {
                const t = n.id.replace("tier-", "");
                setTierFilter((cur) => (cur === t ? "ALL" : t));
              } else if (n.id.startsWith("dom-")) {
                const d = n.id.replace("dom-", "");
                setDomain((cur) => (cur === d ? "ALL" : d));
              }
            }}
          />

          {/* Ranked Student Table */}
          <section className="rounded-lg border border-line bg-surface">
            <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">
                  Ranked student directory{" "}
                  <span className="font-normal text-muted tabular-nums">({filteredStudents.length})</span>
                </h2>
                <p className="text-[13px] text-muted">
                  Click any row to open the Student 360° drawer and printable transcript
                </p>
              </div>
              <div className="relative no-print">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, PID, mentor..."
                  className="w-full sm:w-[250px] rounded-md border border-line bg-canvas pl-9 pr-3 py-1.5 text-[13px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line bg-canvas/70 text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">
                      <button onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 hover:text-ink">
                        Student <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium">Cohort</th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      <button onClick={() => toggleSort("activityCount")} className="inline-flex items-center gap-1 hover:text-ink">
                        Acts <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      <button onClick={() => toggleSort("cappedTotal")} className="inline-flex items-center gap-1 hover:text-ink">
                        Weighted pts <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      <button onClick={() => toggleSort("holisticIndex")} className="inline-flex items-center gap-1 hover:text-ink">
                        Holistic <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      <button onClick={() => toggleSort("cgpa")} className="inline-flex items-center gap-1 hover:text-ink">
                        CGPA <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      <button onClick={() => toggleSort("attendancePct")} className="inline-flex items-center gap-1 hover:text-ink">
                        Att. <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 font-medium">Mentor</th>
                    <th className="px-5 py-2.5 font-medium text-right">Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredStudents.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => openStudentDrawer(s.id)}
                      className="cursor-pointer transition-colors hover:bg-teal-50/45"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-ink">{s.name}</div>
                        <div className="text-[12px] text-muted tabular-nums">
                          {s.rollNo} · PID {s.pid}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">
                        {s.year} · {s.batch}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">
                        {s.activityCount}
                        {s.pendingCount > 0 && (
                          <span className="ml-1 text-[12px] text-[#B45309]">(+{s.pendingCount})</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className={`font-semibold ${scoreMode === "extracurricular" ? "text-teal-700" : "text-ink"}`}>
                          {s.cappedTotal}
                        </span>
                        {s.rawTotal > s.cappedTotal && (
                          <div className="text-[11px] text-[#92400E]">raw {s.rawTotal}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className={`font-semibold ${scoreMode === "holistic" ? "text-teal-700" : "text-ink"}`}>
                          {s.holisticIndex}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink">{s.cgpa.toFixed(2)}</td>
                      <td
                        className={`px-3 py-3 text-right tabular-nums font-medium ${
                          s.attendancePct < data.settings.attendanceThreshold ? "text-[#B91C1C] dark:text-[#FCA5A5]" : "text-ink"
                        }`}
                      >
                        {s.attendancePct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">{s.mentorName}</td>
                      <td className="px-5 py-3 text-right">
                        <StatusPill label={s.tier} tone={tierTone(s.tier)} />
                      </td>
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-5 py-10 text-center text-muted">
                        {year === "BE"
                          ? "No BE-AIML cohort yet — the pioneer 2024–28 batch (currently in TE) enters BE in July 2027 and graduates May 2028."
                          : "No students match the selected filters."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[14px] text-muted">Loading analytics...</div>}>
      <AnalyticsContent />
    </Suspense>
  );
}
