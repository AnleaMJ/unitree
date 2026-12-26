import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/queries";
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
      },
    }),
    prisma.rubricRule.findMany({ orderBy: { sortOrder: "asc" } }),
    getSettings(),
  ]);

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const rulesById = new Map<string, RubricRuleLike>(rules.map((r) => [r.id, r]));
  const score = computeStudentScore(
    student.activities,
    rulesById,
    student.cgpa,
    settings.academicWeightPct,
    Math.round(settings.targetFullPointsPerTerm * 1.6),
    settings.cgpaQuadrantThreshold,
    Math.round(settings.activityQuadrantThreshold * 1.6)
  );

  return NextResponse.json({
    student,
    score,
    settings,
  });
}
