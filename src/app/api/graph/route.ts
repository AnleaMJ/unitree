import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeCohortAnalytics } from "@/lib/queries";

// Authentic Obsidian-style graph data:
// NO individual course/subject/rule clutter!
// The BIGGEST central constellation is strictly BROAD CATEGORIES connected organically to real students,
// bridged to Cohorts (FE/SE/TE/BE), Outcomes, Faculty, and Labs.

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

  // 1. BIGGEST CENTRAL CLUSTER — Broad Categories ONLY (no individual courses/rules!)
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

  // Link categories gently together to form the dense central Obsidian mesh
  const catIds = Array.from(seenCats);
  for (let i = 0; i < catIds.length; i++) {
    edges.push({
      source: catIds[i],
      target: catIds[(i + 1) % catIds.length],
      weight: 2,
      tone: "accent",
    });
  }

  // 2. Real connected Students radiating tightly around their Broad Categories!
  const connectedStudentIds = new Set<string>();
  const studentCatEdges = new Set<string>();
  const actCountByStudent = new Map<string, number>();

  for (const act of approvedActs) {
    actCountByStudent.set(act.studentId, (actCountByStudent.get(act.studentId) ?? 0) + 1);
  }

  // Include active students (capped neatly at ~65 highest-signal nodes for buttery 60fps)
  const activeStudents = analytics.students
    .filter((s) => (actCountByStudent.get(s.id) ?? 0) > 0)
    .slice(0, 65);

  for (const s of activeStudents) {
    connectedStudentIds.add(s.id);
    nodes.push({
      id: `stu-${s.id}`,
      label: s.name,
      count: Math.round(s.cappedTotal),
      group: "student",
      studentId: s.id,
      meta: `${s.year}-AIML · ${s.batch} · ${s.cappedTotal} pts (click for 360° drawer)`,
    });
  }

  // Also include up to 10 zero-activity attention dots linked only to their cohort
  const zeroSample = analytics.students
    .filter((s) => s.tier === "Zero Activity")
    .slice(0, 10);
  for (const s of zeroSample) {
    connectedStudentIds.add(s.id);
    nodes.push({
      id: `stu-${s.id}`,
      label: s.name,
      count: 0,
      group: "risk",
      studentId: s.id,
      dashed: true,
      meta: `${s.year}-AIML · No verified activities yet (mentor nudge)`,
    });
  }

  for (const act of approvedActs) {
    if (!connectedStudentIds.has(act.studentId)) continue;
    const cid = `cat-${act.rule.category}`;
    if (!seenCats.has(cid)) continue;
    const key = `stu-${act.studentId}|${cid}`;
    if (studentCatEdges.has(key)) continue;
    studentCatEdges.add(key);
    edges.push({ source: `stu-${act.studentId}`, target: cid, weight: 1 });
  }

  // 3. Cohorts cluster (FE / SE / TE / BE) bridged to their students
  for (const yr of ["FE", "SE", "TE", "BE"]) {
    const cohortStudents = analytics.students.filter((s) => s.year === yr);
    const metaNote =
      yr === "BE" && cohortStudents.length === 0
        ? "First BE batch joins July 2027 (graduates May 2028)"
        : yr === "TE"
        ? "Pioneer 2024-28 batch (graduates May 2028)"
        : `${cohortStudents.length} students`;
    nodes.push({
      id: `cohort-${yr}`,
      label: `${yr}-AIML`,
      count: cohortStudents.length,
      group: "cohort",
      meta: metaNote,
      href: "/analytics",
      dashed: cohortStudents.length === 0,
    });
  }
  for (const s of [...activeStudents, ...zeroSample]) {
    edges.push({
      source: `cohort-${s.year}`,
      target: `stu-${s.id}`,
      weight: 1,
      tone: s.tier === "Zero Activity" ? "alert" : "default",
    });
  }

  // 4. Outcomes cluster (broad types only)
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
    if (catIds[0]) edges.push({ source: oid, target: catIds[0], weight: 1, tone: "accent" });
  }

  // 5. SEPARATE FACULTY & STAFF CLUSTER (bottom-left constellation!)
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
      meta: `${activeStaff.length} faculty/staff · ${tasks.length} semester tasks`,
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
        meta: `${count} assigned tasks${od ? ` · ${od} overdue` : ""}`,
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

  // 6. SEPARATE LABS & ROOMS CLUSTER (bottom-right constellation!)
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
      meta: `${roomsMap.size} AIML rooms · ${assets.filter((a) => a.status !== "WORKING").length} attention/tickets`,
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
