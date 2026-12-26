import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeCohortAnalytics } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";

  const [analytics, tasks, pendingActs, outcomes, assets, staff] = await Promise.all([
    computeCohortAnalytics({ termId }),
    prisma.hodTask.findMany({
      where: termId !== "all" ? { termId } : undefined,
      include: { owner: true },
    }),
    prisma.studentActivity.findMany({
      where: {
        status: "APPROVED",
        ...(termId !== "all" ? { termId } : {}),
      },
      include: { rule: true, student: true },
    }),
    prisma.studentOutcome.findMany({ include: { student: true } }),
    prisma.labAsset.findMany(),
    prisma.staffUser.findMany(),
  ]);

  const nodes: Array<{
    id: string;
    label: string;
    count: number;
    group: string;
    meta?: string;
    href?: string;
    studentId?: string;
    dashed?: boolean;
  }> = [];
  const edges: Array<{
    source: string;
    target: string;
    weight?: number;
    tone?: "default" | "alert" | "accent";
  }> = [];

  const totalEntries =
    analytics.summary.totalStudents +
    analytics.summary.verifiedActivities +
    tasks.length +
    outcomes.length +
    assets.length;

  // Central Obsidian hub
  nodes.push({
    id: "hub-aiml",
    label: "SFIT AIML Dept",
    count: totalEntries,
    group: "hub",
    meta: `${analytics.summary.totalStudents} students · ${analytics.summary.verifiedActivities} verified acts · ${tasks.length} tasks`,
  });

  // Cohorts (Real FE/SE/TE/BE — first BE batch graduates May 2028)
  for (const yr of ["FE", "SE", "TE", "BE"]) {
    const cohortStudents = analytics.students.filter((s) => s.year === yr);
    const metaNote =
      yr === "BE" && cohortStudents.length === 0
        ? "First BE batch joins July 2027 (graduates May 2028)"
        : yr === "TE"
        ? "Pioneer 2024-28 batch (graduates May 2028)"
        : `Avg score: ${(cohortStudents.reduce((a, s) => a + s.cappedTotal, 0) / Math.max(1, cohortStudents.length)).toFixed(1)} pts`;
    nodes.push({
      id: `cohort-${yr}`,
      label: `${yr}-AIML`,
      count: cohortStudents.length,
      group: "cohort",
      meta: metaNote,
      href: "/analytics",
      dashed: cohortStudents.length === 0,
    });
    edges.push({ source: "hub-aiml", target: `cohort-${yr}`, weight: Math.max(1, cohortStudents.length) });
  }

  // Categories
  for (const cat of analytics.categoryTotals) {
    const cid = `cat-${cat.category}`;
    nodes.push({
      id: cid,
      label: cat.category,
      count: cat.count,
      group: "category",
      meta: `${cat.points} capped pts awarded`,
      href: "/analytics",
    });
    edges.push({ source: "hub-aiml", target: cid, weight: cat.count, tone: "accent" });
  }

  // AI Domains
  for (const dom of analytics.domainTotals) {
    const did = `dom-${dom.domain}`;
    nodes.push({
      id: did,
      label: dom.domain,
      count: dom.count,
      group: "domain",
      meta: `${dom.points} total weighted pts`,
      href: "/analytics",
    });
    edges.push({ source: "hub-aiml", target: did, weight: dom.count });
  }

  // Faculty Owners connected to tasks
  const tasksByOwner = new Map<string, number>();
  const overdueByOwner = new Map<string, number>();
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (const t of tasks) {
    tasksByOwner.set(t.ownerId, (tasksByOwner.get(t.ownerId) ?? 0) + 1);
    if (t.status !== "DONE" && new Date(t.dueDate) < now) {
      overdueByOwner.set(t.ownerId, (overdueByOwner.get(t.ownerId) ?? 0) + 1);
    }
  }
  for (const stf of staff) {
    const count = tasksByOwner.get(stf.id) ?? 0;
    const od = overdueByOwner.get(stf.id) ?? 0;
    nodes.push({
      id: `fac-${stf.id}`,
      label: stf.name.replace("Prof. (Dr.) ", "Dr. "),
      count,
      group: "faculty",
      meta: `${stf.portfolio}${od ? ` · ${od} overdue` : ""}`,
      href: "/tasks",
    });
    edges.push({
      source: "hub-aiml",
      target: `fac-${stf.id}`,
      weight: Math.max(1, count),
      tone: od > 0 ? "alert" : "default",
    });
  }

  // Rooms & Assets
  const roomsMap = new Map<string, { total: number; issues: number }>();
  for (const a of assets) {
    const prev = roomsMap.get(a.room) ?? { total: 0, issues: 0 };
    prev.total += 1;
    if (a.status !== "WORKING") prev.issues += 1;
    roomsMap.set(a.room, prev);
  }
  for (const [room, info] of roomsMap.entries()) {
    const rid = `room-${room}`;
    nodes.push({
      id: rid,
      label: room,
      count: info.total,
      group: "room",
      meta: info.issues > 0 ? `${info.issues} open ticket/attention` : "All systems healthy",
      href: "/operations?tab=labs",
    });
    edges.push({
      source: "hub-aiml",
      target: rid,
      weight: info.total,
      tone: info.issues > 0 ? "alert" : "default",
    });
  }

  // Outcomes
  const outcomeCounts = new Map<string, number>();
  for (const o of outcomes) {
    outcomeCounts.set(o.type, (outcomeCounts.get(o.type) ?? 0) + 1);
  }
  for (const [type, count] of outcomeCounts.entries()) {
    const oid = `out-${type}`;
    nodes.push({
      id: oid,
      label: type.replace("_", " "),
      count,
      group: "outcome",
      meta: `${outcomes.filter((o) => o.type === type && o.verified).length}/${count} proof-verified`,
      href: "/operations?tab=outcomes",
    });
    edges.push({ source: "hub-aiml", target: oid, weight: count, tone: "accent" });
  }

  // Top + zero-activity spotlight students linked to cohorts & domains
  const topStudents = analytics.students.slice(0, 10);
  const zeroStudents = analytics.students.filter((s) => s.tier === "Zero Activity");
  const spotlight = [...topStudents, ...zeroStudents];
  const seenEdge = new Set<string>();

  for (const s of spotlight) {
    const sid = `stu-${s.id}`;
    nodes.push({
      id: sid,
      label: s.name,
      count: Math.round(s.cappedTotal),
      group: s.tier === "Zero Activity" ? "risk" : "student",
      studentId: s.id,
      meta: `${s.year}-AIML · ${s.tier} · CGPA ${s.cgpa.toFixed(2)} (click for 360° drawer)`,
      dashed: s.tier === "Zero Activity",
    });
    edges.push({
      source: `cohort-${s.year}`,
      target: sid,
      weight: Math.max(1, s.activityCount),
      tone: s.tier === "Zero Activity" ? "alert" : "default",
    });
  }

  // Connect spotlight students to categories & domains based on real activity rows
  const spotlightIds = new Set(spotlight.map((s) => s.id));
  for (const act of pendingActs) {
    if (!spotlightIds.has(act.studentId)) continue;
    const e1 = `stu-${act.studentId}|cat-${act.rule.category}`;
    if (!seenEdge.has(e1) && nodes.some((n) => n.id === `cat-${act.rule.category}`)) {
      seenEdge.add(e1);
      edges.push({ source: `stu-${act.studentId}`, target: `cat-${act.rule.category}`, weight: 1 });
    }
    const e2 = `stu-${act.studentId}|dom-${act.domain}`;
    if (!seenEdge.has(e2) && nodes.some((n) => n.id === `dom-${act.domain}`)) {
      seenEdge.add(e2);
      edges.push({ source: `stu-${act.studentId}`, target: `dom-${act.domain}`, weight: 1 });
    }
  }

  return NextResponse.json({ nodes, edges });
}
