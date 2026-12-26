import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeCohortAnalytics } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const [analytics, tasks, pendingActivities, assets, outcomes, recentLogs] = await Promise.all([
    computeCohortAnalytics({ termId }),
    prisma.hodTask.findMany({
      where: termId !== "all" ? { termId } : undefined,
      include: { owner: true },
      orderBy: [{ dueDate: "asc" }],
    }),
    prisma.studentActivity.count({
      where: {
        status: "PENDING",
        ...(termId !== "all" ? { termId } : {}),
      },
    }),
    prisma.labAsset.findMany({ orderBy: { room: "asc" } }),
    prisma.studentOutcome.findMany(),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const doneTasks = tasks.filter((t) => t.status === "DONE").length;
  const overdueTasks = tasks.filter((t) => t.status !== "DONE" && new Date(t.dueDate) < now);
  const blockedTasks = tasks.filter((t) => t.status === "BLOCKED");
  const openTickets = assets.filter((a) => a.status !== "WORKING");
  const expiringAmc = assets.filter((a) => {
    if (!a.amcExpiry) return false;
    const diffDays = (new Date(a.amcExpiry).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays <= 35;
  });
  const unverifiedOutcomes = outcomes.filter((o) => !o.verified).length;

  const taskCompletionPct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;

  return NextResponse.json({
    kpis: {
      pendingVerifications: pendingActivities,
      verifiedActivities: analytics.summary.verifiedActivities,
      taskCompletionPct,
      tasksDone: doneTasks,
      tasksTotal: tasks.length,
      overdueTasksCount: overdueTasks.length,
      activeStudentsPct: analytics.summary.activeStudentsPct,
      zeroActivityCount: analytics.summary.zeroActivityCount,
      defaulterCount: analytics.summary.defaulterCount,
      avgScore: analytics.summary.avgScore,
      totalStudents: analytics.summary.totalStudents,
      openTicketsCount: openTickets.length,
      expiringAmcCount: expiringAmc.length,
      unverifiedOutcomesCount: unverifiedOutcomes,
    },
    redFlags: [
      overdueTasks.length > 0 && {
        id: "overdue-tasks",
        severity: "critical",
        title: `${overdueTasks.length} overdue semester ${overdueTasks.length === 1 ? "task" : "tasks"}`,
        detail: overdueTasks.slice(0, 2).map((t) => t.title).join(" · "),
        href: "/tasks",
        cta: "Open tasks",
      },
      pendingActivities > 0 && {
        id: "pending-proofs",
        severity: "warning",
        title: `${pendingActivities} student proofs awaiting verification`,
        detail: "Submitted via @sfit.ac.in Google Form / CSV import queue",
        href: "/verification",
        cta: "Review queue",
      },
      analytics.summary.zeroActivityCount > 0 && {
        id: "zero-activity",
        severity: "critical",
        title: `${analytics.summary.zeroActivityCount} students with zero verified activities`,
        detail: "Export list to mentors for proactive SE/TE/BE nudges",
        href: "/analytics?tier=Zero+Activity",
        cta: "View students",
      },
      (expiringAmc.length > 0 || openTickets.length > 0) && {
        id: "lab-amc",
        severity: "warning",
        title: `${openTickets.length} lab tickets & ${expiringAmc.length} AMC/license renewals due within 35 days`,
        detail: openTickets.map((a) => `${a.room}: ${a.name}`).slice(0, 2).join(" · ") || "Check renewals",
        href: "/operations?tab=labs",
        cta: "Inspect labs",
      },
      unverifiedOutcomes > 0 && {
        id: "outcomes-proof",
        severity: "info",
        title: `${unverifiedOutcomes} placement / internship outcomes missing proof PDFs`,
        detail: "Required before NBA Criterion 4 evidence lock",
        href: "/operations?tab=outcomes",
        cta: "Verify outcomes",
      },
    ].filter(Boolean),
    cohortMix: analytics.cohortMix,
    categoryTotals: analytics.categoryTotals,
    tierDistribution: analytics.tierDistribution,
    upcomingTasks: tasks
      .filter((t) => t.status !== "DONE")
      .slice(0, 6),
    blockedTasksCount: blockedTasks.length,
    recentLogs,
    topStudents: analytics.students.slice(0, 5),
    settings: analytics.settings,
  });
}
