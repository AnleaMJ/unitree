import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { makeDedupKey } from "@/lib/utils";
import { parseLevelOptions } from "@/lib/scoring";

const createSchema = z.object({
  studentIds: z.array(z.string()).min(1),
  termId: z.string(),
  ruleId: z.string(),
  title: z.string().min(3),
  organizer: z.string().min(2),
  domain: z.string().min(2),
  level: z.string().min(1),
  eventDate: z.string(),
  proofUrl: z.string().optional().default(""),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
  autoApprove: z.boolean().optional().default(false),
});

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status") ?? "ALL";
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";

  const activities = await prisma.studentActivity.findMany({
    where: {
      ...(status !== "ALL" ? { status } : {}),
      ...(termId !== "all" ? { termId } : {}),
    },
    include: {
      student: true,
      rule: true,
      term: true,
      reviewer: true,
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  // Compute soft duplicate indicators (same student + same rule + similar title word overlap)
  const titleCountByStudent = new Map<string, number>();
  for (const a of activities) {
    const key = `${a.studentId}|${a.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 18)}`;
    titleCountByStudent.set(key, (titleCountByStudent.get(key) ?? 0) + 1);
  }

  const enriched = activities.map((a) => {
    const key = `${a.studentId}|${a.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 18)}`;
    return {
      ...a,
      pointsPreview: Math.round(a.rule.basePoints * a.multiplier * 10) / 10,
      possibleDuplicate: (titleCountByStudent.get(key) ?? 0) > 1,
    };
  });

  return NextResponse.json({ activities: enriched });
}

export async function POST(req: NextRequest) {
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const body = parsed.data;
  const rule = await prisma.rubricRule.findUnique({ where: { id: body.ruleId } });
  if (!rule) return NextResponse.json({ error: "Invalid rubric rule" }, { status: 400 });

  const opts = parseLevelOptions(rule.levelOptions);
  const chosen = opts.find((o) => o.label === body.level) ?? opts[0];
  const evDate = new Date(body.eventDate);
  const students = await prisma.student.findMany({ where: { id: { in: body.studentIds } } });

  const created: string[] = [];
  const skipped: string[] = [];

  for (const st of students) {
    const dedupKey = makeDedupKey(st.pid, body.title, evDate.toISOString());
    const exists = await prisma.studentActivity.findUnique({ where: { dedupKey } });
    if (exists) {
      skipped.push(st.name);
      continue;
    }
    const act = await prisma.studentActivity.create({
      data: {
        studentId: st.id,
        termId: body.termId,
        ruleId: rule.id,
        title: body.title,
        organizer: body.organizer,
        domain: body.domain,
        level: chosen.label,
        multiplier: chosen.multiplier,
        eventDate: evDate,
        proofUrl: body.proofUrl || "",
        status: body.autoApprove ? "APPROVED" : "PENDING",
        source: "MANUAL",
        dedupKey,
        reviewedAt: body.autoApprove ? new Date() : null,
      },
    });
    created.push(act.id);
  }

  if (created.length > 0) {
    await prisma.auditLog.create({
      data: {
        actorName: body.actorName,
        actorRole: body.actorRole,
        action: "ACTIVITY_CREATED",
        entityType: "StudentActivity",
        entityId: created[0],
        summary: `Added "${body.title}" for ${created.length} student(s)${skipped.length ? ` (${skipped.length} duplicate skipped)` : ""}.`,
      },
    });
  }

  return NextResponse.json({ createdCount: created.length, skipped });
}
