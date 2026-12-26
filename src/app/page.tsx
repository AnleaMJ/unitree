"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  Printer,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from "recharts";
import { useApp } from "@/components/AppContext";
import { StatusPill, taskStatusLabel, taskStatusTone, tierTone } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { daysFromNow, downloadCsv, formatShortDate } from "@/lib/utils";

interface DashboardData {
  kpis: {
    pendingVerifications: number;
    verifiedActivities: number;
    taskCompletionPct: number;
    tasksDone: number;
    tasksTotal: number;
    overdueTasksCount: number;
    activeStudentsPct: number;
    zeroActivityCount: number;
    defaulterCount: number;
    avgScore: number;
    totalStudents: number;
    openTicketsCount: number;
    expiringAmcCount: number;
    unverifiedOutcomesCount: number;
  };
  redFlags: Array<{
    id: string;
    severity: "critical" | "warning" | "info";
    title: string;
    detail: string;
    href: string;
    cta: string;
  }>;
  cohortMix: Array<Record<string, string | number>>;
  categoryTotals: Array<{ category: string; points: number; count: number }>;
  tierDistribution: Array<{ tier: string; count: number }>;
  upcomingTasks: Array<{
    id: string;
    title: string;
    category: string;
    dueDate: string;
    status: string;
    priority: string;
    owner: { name: string };
  }>;
  blockedTasksCount: number;
  recentLogs: Array<{
    id: string;
    actorName: string;
    summary: string;
    createdAt: string;
  }>;
  topStudents: Array<{
    id: string;
    name: string;
    year: string;
    rollNo: string;
    cappedTotal: number;
    holisticIndex: number;
    tier: string;
    cgpa: number;
  }>;
}

const CHART_COLORS = ["#0F766E", "#102A43", "#2563EB", "#D97706", "#64748B", "#0D9488"];
const TIER_COLORS: Record<string, string> = {
  "Star Performer": "#0F766E",
  Active: "#15803D",
  Moderate: "#D97706",
  "Zero Activity": "#B91C1C",
};

export default function DashboardPage() {
  const { selectedTermId, openStudentDrawer, activeUser, terms } = useApp();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?termId=${selectedTermId}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  const activeTermLabel =
    selectedTermId === "all"
      ? "All Terms (AY 2025-27)"
      : terms.find((t) => t.id === selectedTermId)?.label ?? "Active Term";

  const categoryKeys = data
    ? data.categoryTotals.slice(0, 5).map((c) => c.category)
    : [];

  const cockpitGraph = React.useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    if (!data) return { nodes: [], edges: [] };
    const total =
      data.kpis.totalStudents +
      data.kpis.verifiedActivities +
      data.kpis.pendingVerifications +
      data.kpis.tasksTotal +
      data.kpis.openTicketsCount;
    const nodes: GraphNode[] = [
      { id: "hub", label: "AIML Cockpit", count: total, group: "hub", meta: `${activeTermLabel} live summary` },
      { id: "n-students", label: "Active Students", count: data.kpis.totalStudents - data.kpis.zeroActivityCount, group: "student", href: "/analytics", meta: `${data.kpis.activeStudentsPct}% engaged` },
      { id: "n-zero", label: "Zero-Activity", count: data.kpis.zeroActivityCount, group: "risk", href: "/analytics?tier=Zero+Activity", meta: "Needs mentor nudge", dashed: data.kpis.zeroActivityCount > 0 },
      { id: "n-verified", label: "Verified Proofs", count: data.kpis.verifiedActivities, group: "outcome", href: "/verification", meta: `Avg ${data.kpis.avgScore} pts/student` },
      { id: "n-pending", label: "Pending Queue", count: data.kpis.pendingVerifications, group: "status", href: "/verification", meta: "Awaiting faculty check" },
      { id: "n-tasks", label: "Semester Tasks", count: data.kpis.tasksTotal, group: "faculty", href: "/tasks", meta: `${data.kpis.tasksDone} completed (${data.kpis.taskCompletionPct}%)` },
      { id: "n-overdue", label: "Overdue Tasks", count: data.kpis.overdueTasksCount, group: "risk", href: "/tasks", meta: `${data.blockedTasksCount} blocked` },
      { id: "n-def", label: "Defaulters (<75%)", count: data.kpis.defaulterCount, group: "risk", href: "/analytics", meta: "Attendance watch" },
      { id: "n-labs", label: "Lab Tickets", count: data.kpis.openTicketsCount, group: "room", href: "/operations?tab=labs", meta: `${data.kpis.expiringAmcCount} AMC/license due` },
    ];
    const edges: GraphEdge[] = [
      { source: "hub", target: "n-students", weight: data.kpis.totalStudents, tone: "accent" },
      { source: "hub", target: "n-verified", weight: data.kpis.verifiedActivities, tone: "accent" },
      { source: "hub", target: "n-pending", weight: Math.max(1, data.kpis.pendingVerifications) },
      { source: "hub", target: "n-tasks", weight: data.kpis.tasksTotal },
      { source: "hub", target: "n-labs", weight: Math.max(1, data.kpis.openTicketsCount), tone: data.kpis.openTicketsCount > 0 ? "alert" : "default" },
      { source: "n-students", target: "n-zero", weight: Math.max(1, data.kpis.zeroActivityCount), tone: "alert" },
      { source: "n-students", target: "n-def", weight: Math.max(1, data.kpis.defaulterCount), tone: "alert" },
      { source: "n-tasks", target: "n-overdue", weight: Math.max(1, data.kpis.overdueTasksCount), tone: "alert" },
    ];
    for (const c of data.categoryTotals) {
      const cid = `cat-${c.category}`;
      nodes.push({ id: cid, label: c.category, count: c.count, group: "category", href: "/analytics", meta: `${c.points} capped pts` });
      edges.push({ source: "n-verified", target: cid, weight: c.count });
    }
    return { nodes, edges };
  }, [data, activeTermLabel]);

  function handleExportSummary() {
    if (!data) return;
    downloadCsv(
      "sfit-aiml-hod-snapshot.csv",
      ["Metric", "Value", "Term"],
      [
        ["Total Students", data.kpis.totalStudents, activeTermLabel],
        ["Verified Activities", data.kpis.verifiedActivities, activeTermLabel],
        ["Pending Verifications", data.kpis.pendingVerifications, activeTermLabel],
        ["Average Weighted Score", data.kpis.avgScore, activeTermLabel],
        ["Students With >=1 Activity (%)", data.kpis.activeStudentsPct, activeTermLabel],
        ["Zero-Activity Students", data.kpis.zeroActivityCount, activeTermLabel],
        ["Attendance Defaulters (<75%)", data.kpis.defaulterCount, activeTermLabel],
        ["Semester Tasks Completed (%)", data.kpis.taskCompletionPct, activeTermLabel],
        ["Overdue Tasks", data.kpis.overdueTasksCount, activeTermLabel],
        ["Open Lab Tickets", data.kpis.openTicketsCount, activeTermLabel],
      ]
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Department cockpit
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            {activeUser ? `Signed in as ${activeUser.name} · ` : ""}
            {activeTermLabel} · Live overview of tasks, student activity scores, and department risks.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 no-print">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-canvas"
          >
            <Printer className="h-4 w-4 shrink-0 text-muted" />
            Print briefing
          </button>
          <button
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-navy-800"
          >
            <Download className="h-4 w-4 shrink-0" />
            Export snapshot
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center text-[14px] text-muted">
          Loading department overview...
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              href="/analytics"
              className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-teal-600/50"
            >
              <div className="flex items-center justify-between text-[13px] font-medium text-muted">
                <span>Student engagement</span>
                <Users className="h-4 w-4 text-teal-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[30px] font-bold tracking-tight text-ink tabular-nums">
                  {data.kpis.activeStudentsPct}%
                </span>
                <span className="text-[13px] text-muted tabular-nums">
                  {data.kpis.totalStudents - data.kpis.zeroActivityCount}/{data.kpis.totalStudents} active
                </span>
              </div>
              <div className="mt-1 text-[13px] text-[#991B1B] dark:text-[#FCA5A5] tabular-nums">
                {data.kpis.zeroActivityCount} zero-activity students need nudge
              </div>
            </Link>

            <Link
              href="/verification"
              className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-teal-600/50"
            >
              <div className="flex items-center justify-between text-[13px] font-medium text-muted">
                <span>Pending verifications</span>
                <ClipboardList className="h-4 w-4 text-[#B45309]" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[30px] font-bold tracking-tight text-ink tabular-nums">
                  {data.kpis.pendingVerifications}
                </span>
                <span className="text-[13px] text-muted tabular-nums">
                  {data.kpis.verifiedActivities} verified
                </span>
              </div>
              <div className="mt-1 text-[13px] text-muted tabular-nums">
                Avg weighted score: {data.kpis.avgScore} pts
              </div>
            </Link>

            <Link
              href="/tasks"
              className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-teal-600/50"
            >
              <div className="flex items-center justify-between text-[13px] font-medium text-muted">
                <span>Semester task progress</span>
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[30px] font-bold tracking-tight text-ink tabular-nums">
                  {data.kpis.taskCompletionPct}%
                </span>
                <span className="text-[13px] text-muted tabular-nums">
                  {data.kpis.tasksDone}/{data.kpis.tasksTotal} done
                </span>
              </div>
              <div className="mt-1 text-[13px] text-[#991B1B] dark:text-[#FCA5A5] tabular-nums">
                {data.kpis.overdueTasksCount} overdue · {data.blockedTasksCount} blocked
              </div>
            </Link>

            <Link
              href="/operations"
              className="group rounded-lg border border-line bg-surface p-5 transition-colors hover:border-teal-600/50"
            >
              <div className="flex items-center justify-between text-[13px] font-medium text-muted">
                <span>Defaulters &amp; lab risks</span>
                <TrendingUp className="h-4 w-4 text-navy-700" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[30px] font-bold tracking-tight text-ink tabular-nums">
                  {data.kpis.defaulterCount}
                </span>
                <span className="text-[13px] text-muted">under 75% att.</span>
              </div>
              <div className="mt-1 text-[13px] text-muted tabular-nums">
                {data.kpis.openTicketsCount} lab tickets · {data.kpis.expiringAmcCount} AMC due
              </div>
            </Link>
          </section>

          {/* Red-Flag Escalation Strip */}
          {data.redFlags.length > 0 && (
            <section className="rounded-lg border border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <AlertTriangle className="h-4 w-4 text-[#B45309]" />
                  Action required
                </h2>
                <span className="text-[13px] text-muted tabular-nums">
                  {data.redFlags.length} active signals
                </span>
              </div>
              <div className="divide-y divide-line">
                {data.redFlags.map((flag) => (
                  <div
                    key={flag.id}
                    className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          flag.severity === "critical"
                            ? "bg-[#B91C1C]"
                            : flag.severity === "warning"
                            ? "bg-[#D97706]"
                            : "bg-navy-700"
                        }`}
                      />
                      <div>
                        <div className="text-[14px] font-medium text-ink">{flag.title}</div>
                        <div className="text-[13px] text-muted">{flag.detail}</div>
                      </div>
                    </div>
                    <Link
                      href={flag.href}
                      className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-teal-700 hover:underline no-print"
                    >
                      {flag.cta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Charts Row */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-5 xl:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">
                    Weighted points by cohort and category
                  </h2>
                  <p className="text-[13px] text-muted">
                    Capped semester points across SE, TE, and BE AIML divisions
                  </p>
                </div>
                <Link href="/analytics" className="text-[13px] font-medium text-teal-700 hover:underline no-print">
                  Full analytics
                </Link>
              </div>
              <div className="mt-4 h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.cohortMix} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF2" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 13, fill: "#52606D" }} axisLine={{ stroke: "#E3E7EC" }} />
                    <YAxis tick={{ fontSize: 13, fill: "#52606D" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E3E7EC",
                        borderRadius: "8px",
                        fontSize: "13px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                    {categoryKeys.map((cat, idx) => (
                      <Bar
                        key={cat}
                        dataKey={cat}
                        stackId="pts"
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        radius={idx === categoryKeys.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface p-5">
              <h2 className="text-[16px] font-semibold text-ink">Engagement tiers</h2>
              <p className="text-[13px] text-muted">Student count by capped activity score</p>
              <div className="mt-4 h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.tierDistribution}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF2" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 13, fill: "#52606D" }} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="tier"
                      width={106}
                      tick={{ fontSize: 13, fill: "#102A43" }}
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
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {data.tierDistribution.map((entry) => (
                        <Cell key={entry.tier} fill={TIER_COLORS[entry.tier] ?? "#0F766E"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Dynamic Department Relationship Graph */}
          <KnowledgeGraph
            title="Live department signal network"
            subtitle="Node sizes reflect real counts across proofs, tasks, categories, and risk signals. Click any node to drill straight into that view."
            nodes={cockpitGraph.nodes}
            edges={cockpitGraph.edges}
            height={360}
            onNodeClick={(n) => {
              if (n.href) router.push(n.href);
            }}
          />

          {/* Bottom Split: Upcoming Tasks + Top Students & Audit Trail */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface xl:col-span-2">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h2 className="text-[16px] font-semibold text-ink">Priority semester tasks</h2>
                <Link href="/tasks" className="text-[13px] font-medium text-teal-700 hover:underline no-print">
                  Manage all tasks
                </Link>
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-line bg-canvas/70 text-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Task</th>
                      <th className="px-3 py-2.5 font-medium">Owner</th>
                      <th className="px-3 py-2.5 font-medium">Due</th>
                      <th className="px-5 py-2.5 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.upcomingTasks.map((t) => {
                      const diff = daysFromNow(t.dueDate);
                      return (
                        <tr key={t.id} className="hover:bg-canvas/50">
                          <td className="px-5 py-3">
                            <div className="font-medium text-ink">{t.title}</div>
                            <div className="text-[12px] text-muted">{t.category}</div>
                          </td>
                          <td className="px-3 py-3 text-muted whitespace-nowrap">{t.owner.name}</td>
                          <td
                            className={`px-3 py-3 whitespace-nowrap tabular-nums font-medium ${
                              diff < 0 ? "text-[#B91C1C] dark:text-[#FCA5A5]" : "text-muted"
                            }`}
                          >
                            {formatShortDate(t.dueDate)}
                            {diff < 0 ? ` (${Math.abs(diff)}d late)` : ""}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <StatusPill label={taskStatusLabel(t.status)} tone={taskStatusTone(t.status)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-line sm:hidden">
                {data.upcomingTasks.map((t) => {
                  const diff = daysFromNow(t.dueDate);
                  return (
                    <div key={t.id} className="px-4 py-3 text-[13px] space-y-1.5">
                      <div className="font-medium text-ink leading-snug">{t.title}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="text-muted">
                          {t.owner.name.split(" ").slice(-1)[0]} ·{" "}
                          <span className={`tabular-nums font-medium ${diff < 0 ? "text-[#B91C1C]" : "text-muted"}`}>
                            {formatShortDate(t.dueDate)}
                            {diff < 0 ? ` (${Math.abs(diff)}d late)` : ""}
                          </span>
                        </span>
                        <StatusPill label={taskStatusLabel(t.status)} tone={taskStatusTone(t.status)} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-lg border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <h2 className="text-[16px] font-semibold text-ink">Top co-curricular leaders</h2>
                  <Link href="/analytics" className="text-[13px] font-medium text-teal-700 hover:underline no-print">
                    Rankings
                  </Link>
                </div>
                <div className="divide-y divide-line">
                  {data.topStudents.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => openStudentDrawer(s.id)}
                      className="flex w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-canvas/70"
                    >
                      <div>
                        <div className="text-[14px] font-medium text-ink">{s.name}</div>
                        <div className="text-[12px] text-muted tabular-nums">
                          {s.year}-AIML · {s.rollNo} · CGPA {s.cgpa.toFixed(2)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[15px] font-semibold text-teal-700 tabular-nums">
                          {s.cappedTotal} pts
                        </div>
                        <StatusPill label={s.tier} tone={tierTone(s.tier)} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <h2 className="text-[15px] font-semibold text-ink">Recent audit trail</h2>
                  <Link href="/operations?tab=audit" className="text-[12px] font-medium text-teal-700 hover:underline no-print">
                    Full log
                  </Link>
                </div>
                <div className="divide-y divide-line">
                  {data.recentLogs.slice(0, 4).map((l) => (
                    <div key={l.id} className="px-5 py-2.5 text-[13px]">
                      <div className="text-ink leading-snug">{l.summary}</div>
                      <div className="mt-0.5 text-[12px] text-muted tabular-nums">
                        {l.actorName} · {formatShortDate(l.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
