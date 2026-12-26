import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeCohortAnalytics } from "@/lib/queries";

// Returns ALL real students tagged with their year ("FE" | "SE" | "TE" | "BE")
// so the 3D KnowledgeGraph renders ONE hollow fullerene/buckyball glass sphere PER YEAR!
// Broad categories, outcomes, Professors & Staff, and Labs & Rooms stay as clean separate clusters.

export async function GET(req: NextRequest) {
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";

  const [analytics, tasks, approvedActs, outcomes, assets, staff] = await Promise.all([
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
    prisma.studentOutcome.findMany(),
    prisma.labAsset.findMany(),
    prisma.staffUser.findMany(),
  ]);

  const nodes: Array<{
    id: string;
    label: string;
    count: number;
    group: string;
    year?: string;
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

  // 1. ALL Students grouped cleanly into per-year hollow glass buckyball spheres!
  for (const s of analytics.students) {
    nodes.push({
      id: `stu-${s.id}`,
      label: s.name,
      count: Math.round(s.cappedTotal),
      group: s.tier === "Zero Activity" ? "risk" : "student",
      year: s.year,
      studentId: s.id,
      meta: `${s.year}-AIML (${s.batchLabel}) · ${s.batch} · ${s.cappedTotal} pts`,
    });
  }

  // 2. Cohort Hubs (positioned at the center of each year's hollow glass sphere)
  for (const yr of ["FE", "SE", "TE", "BE"]) {
    const cohortStudents = analytics.students.filter((s) => s.year === yr);
    nodes.push({
      id: `cohort-${yr}`,
      label: `${yr}-AIML`,
      count: cohortStudents.length,
      group: "cohort",
      year: yr,
      dashed: cohortStudents.length === 0,
      meta:
        yr === "BE" && cohortStudents.length === 0
          ? "First BE batch enters July 2027 (graduates May 2028)"
          : yr === "TE"
          ? `Pioneer 2024-28 batch · ${cohortStudents.length} students (May 2028)`
          : `${cohortStudents.length} students`,
      href: "/analytics",
    });
  }

  // 3. Broad Categories ONLY (no individual course names or rules!)
  const seenCats = new Set<string>();
  for (const cat of analytics.categoryTotals) {
    const cid = `cat-${cat.category}`;
    seenCats.add(cid);
    nodes.push({
      id: cid,
      label: cat.category,
      count: cat.count,
      group: "category",
      meta: `${cat.points} capped pts across ${cat.count} verified entries`,
      href: "/analytics",
    });
  }

  // Connect active students outward to their broad categories
  const studentCatEdges = new Set<string>();
  for (const act of approvedActs) {
    const cid = `cat-${act.rule.category}`;
    if (!seenCats.has(cid)) continue;
    const key = `stu-${act.studentId}|${cid}`;
    if (studentCatEdges.has(key)) continue;
    studentCatEdges.add(key);
    edges.push({ source: `stu-${act.studentId}`, target: cid, weight: 1, tone: "accent" });
  }

  // 4. Outcomes cluster (broad types only)
  const outcomeCounts = new Map<string, number>();
  for (const o of outcomes) {
    outcomeCounts.set(o.type, (outcomeCounts.get(o.type) ?? 0) + 1);
  }
  for (const [type, count] of outcomeCounts.entries()) {
    nodes.push({
      id: `out-${type}`,
      label: type.replace("_", " "),
      count,
      group: "outcome",
      meta: `${outcomes.filter((o) => o.type === type && o.verified).length}/${count} proof-verified`,
      href: "/operations?tab=outcomes",
    });
  }

  // 5. SEPARATE Professors & Staff cluster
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
  const activeStaff = staff.filter((stf) => (tasksByOwner.get(stf.id) ?? 0) > 0);
  if (activeStaff.length > 0) {
    nodes.push({
      id: "hub-faculty",
      label: "Professors & Staff",
      count: tasks.length,
      group: "faculty",
      meta: `${activeStaff.length} faculty & lab assistants · ${tasks.length} tasks`,
      href: "/tasks",
    });
    for (const stf of activeStaff) {
      const count = tasksByOwner.get(stf.id) ?? 0;
      const od = overdueByOwner.get(stf.id) ?? 0;
      nodes.push({
        id: `fac-${stf.id}`,
        label: stf.name.replace("Prof. (Dr.) ", "Dr. "),
        count,
        group: "faculty",
        meta: `${stf.portfolio} · ${count} tasks${od ? ` (${od} overdue)` : ""}`,
        href: "/tasks",
      });
      edges.push({
        source: "hub-faculty",
        target: `fac-${stf.id}`,
        weight: count,
        tone: od > 0 ? "alert" : "default",
      });
    }
  }

  // 6. SEPARATE Labs & Rooms cluster
  const roomsMap = new Map<string, { total: number; issues: number }>();
  for (const a of assets) {
    const prev = roomsMap.get(a.room) ?? { total: 0, issues: 0 };
    prev.total += 1;
    if (a.status !== "WORKING") prev.issues += 1;
    roomsMap.set(a.room, prev);
  }
  if (roomsMap.size > 0) {
    nodes.push({
      id: "hub-rooms",
      label: "Labs & Rooms",
      count: assets.length,
      group: "room",
      meta: `${roomsMap.size} rooms · ${assets.filter((a) => a.status !== "WORKING").length} attention/tickets`,
      href: "/operations?tab=labs",
    });
    for (const [room, info] of roomsMap.entries()) {
      nodes.push({
        id: `room-${room}`,
        label: room,
        count: info.total,
        group: "room",
        meta: info.issues > 0 ? `${info.issues} open ticket / attention` : "Healthy",
        href: "/operations?tab=labs",
      });
      edges.push({
        source: "hub-rooms",
        target: `room-${room}`,
        weight: info.total,
        tone: info.issues > 0 ? "alert" : "default",
      });
    }
  }

  return NextResponse.json({ nodes, edges });
}
