import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSettings, getTargetForYear } from "@/lib/queries";
import { computeStudentScore, type RubricRuleLike } from "@/lib/scoring";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const [student, rules, settings] = await Promise.all([
    prisma.student.findUnique({
      where: { id },
      include: {
        activities: {
          include: { rule: true, term: true, reviewer: true },
          orderBy: { eventDate: "desc" },
        },
        outcomes: { orderBy: { createdAt: "desc" } },
        subjectMarks: {
          include: { term: true },
          orderBy: { subjectCode: "asc" },
        },
      },
    }),
    prisma.rubricRule.findMany({ orderBy: { sortOrder: "asc" } }),
    getSettings(),
  ]);

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const rulesById = new Map<string, RubricRuleLike>(rules.map((r) => [r.id, r]));
  const yearTarget = Math.round(getTargetForYear(settings, student.year) * 1.5);
  const score = computeStudentScore(
    student.activities,
    rulesById,
    student.cgpa,
    settings.academicWeightPct,
    yearTarget,
    settings.cgpaQuadrantThreshold,
    Math.round(settings.activityQuadrantThreshold * 1.5)
  );

  return NextResponse.json({
    student,
    score,
    yearTarget,
    settings,
  });
}

const patchSchema = z.object({
  learnerTag: z.enum(["Fast", "On Track", "Slow"]).optional(),
  mentorNote: z.string().optional(),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const d = parsed.data;
  if (d.actorRole === "CLERK" || d.actorRole === "LAB_ASST") {
    return NextResponse.json({ error: "Mentor notes and learner tags are restricted to Faculty and HoD." }, { status: 403 });
  }

  const student = await prisma.student.update({
    where: { id },
    data: {
      ...(d.learnerTag ? { learnerTag: d.learnerTag } : {}),
      ...(d.mentorNote !== undefined ? { mentorNote: d.mentorNote } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: "MENTOR_RECORD_UPDATED",
      entityType: "Student",
      entityId: id,
      summary: `Updated learner tag/mentor note for ${student.name} (${student.year}-${student.rollNo}).`,
    },
  });

  return NextResponse.json({ student });
}
