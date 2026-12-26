import { prisma } from "./prisma";
import { computeStudentScore, type RubricRuleLike } from "./scoring";

export interface AppSettings {
  attendanceThreshold: number;
  condonationLow: number;
  academicWeightPct: number;
  targetFullPointsPerTerm: number;
  cgpaQuadrantThreshold: number;
  activityQuadrantThreshold: number;
}

export async function getSettings(): Promise<AppSettings> {
  const rows = await prisma.systemSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const num = (k: string, fallback: number) => {
    const v = Number(map.get(k));
    return Number.isFinite(v) ? v : fallback;
  };
  return {
    attendanceThreshold: num("attendanceThreshold", 75),
    condonationLow: num("condonationLow", 65),
    academicWeightPct: num("academicWeightPct", 60),
    targetFullPointsPerTerm: num("targetFullPointsPerTerm", 50),
    cgpaQuadrantThreshold: num("cgpaQuadrantThreshold", 7.5),
    activityQuadrantThreshold: num("activityQuadrantThreshold", 20),
  };
}

export async function getActiveTerm(termId?: string | null) {
  if (termId && termId !== "all") {
    const t = await prisma.academicTerm.findUnique({ where: { id: termId } });
    if (t) return t;
  }
  const active = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  if (active) return active;
  return prisma.academicTerm.findFirst({ orderBy: { startDate: "desc" } });
}

export async function computeCohortAnalytics(params: {
  termId?: string | null;
  year?: string | null;
  domain?: string | null;
}) {
  const [settings, rules, students, allActivities] = await Promise.all([
    getSettings(),
    prisma.rubricRule.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.student.findMany({
      where: params.year && params.year !== "ALL" ? { year: params.year } : undefined,
      orderBy: [{ year: "asc" }, { rollNo: "asc" }],
    }),
    prisma.studentActivity.findMany({
      where: {
        ...(params.termId && params.termId !== "all" ? { termId: params.termId } : {}),
        ...(params.domain && params.domain !== "ALL" ? { domain: params.domain } : {}),
      },
      include: { rule: true },
    }),
  ]);

  const rulesById = new Map<string, RubricRuleLike>(rules.map((r) => [r.id, r]));
  const actsByStudent = new Map<string, typeof allActivities>();
  for (const act of allActivities) {
    const list = actsByStudent.get(act.studentId) ?? [];
    list.push(act);
    actsByStudent.set(act.studentId, list);
  }

  // Scale targetFullPoints when viewing ALL terms combined
  const termMultiplier = !params.termId || params.termId === "all" ? 1.6 : 1.0;
  const targetPts = Math.round(settings.targetFullPointsPerTerm * termMultiplier);
  const actQuadThreshold = Math.round(settings.activityQuadrantThreshold * termMultiplier);

  const scoredStudents = students.map((s) => {
    const sActs = actsByStudent.get(s.id) ?? [];
    const score = computeStudentScore(
      sActs,
      rulesById,
      s.cgpa,
      settings.academicWeightPct,
      targetPts,
      settings.cgpaQuadrantThreshold,
      actQuadThreshold
    );
    const pendingCount = sActs.filter((a) => a.status === "PENDING").length;
    return {
      ...s,
      ...score,
      pendingCount,
    };
  });

  // Aggregate category totals
  const categoryTotalsMap = new Map<string, { category: string; points: number; count: number }>();
  const domainTotalsMap = new Map<string, { domain: string; count: number; points: number }>();
  const cohortMixMap = new Map<string, Record<string, number | string>>();

  for (const st of scoredStudents) {
    if (!cohortMixMap.has(st.year)) {
      cohortMixMap.set(st.year, { year: `${st.year}-AIML` });
    }
    const cm = cohortMixMap.get(st.year)!;
    for (const c of st.categoryBreakdown) {
      const prev = categoryTotalsMap.get(c.category) ?? { category: c.category, points: 0, count: 0 };
      prev.points = Math.round((prev.points + c.cappedPoints) * 10) / 10;
      prev.count += c.count;
      categoryTotalsMap.set(c.category, prev);

      cm[c.category] = Math.round((Number(cm[c.category] ?? 0) + c.cappedPoints) * 10) / 10;
    }
  }

  const approvedActs = allActivities.filter((a) => a.status === "APPROVED");
  for (const act of approvedActs) {
    const rule = rulesById.get(act.ruleId);
    if (!rule) continue;
    const prev = domainTotalsMap.get(act.domain) ?? { domain: act.domain, count: 0, points: 0 };
    prev.count += 1;
    prev.points = Math.round((prev.points + rule.basePoints * act.multiplier) * 10) / 10;
    domainTotalsMap.set(act.domain, prev);
  }

  const tierCounts = {
    "Star Performer": 0,
    Active: 0,
    Moderate: 0,
    "Zero Activity": 0,
  };
  const quadrantCounts = {
    "All-Rounder": 0,
    "Book-Smart Push": 0,
    "Practical Builder": 0,
    "Priority Mentoring": 0,
  };

  for (const s of scoredStudents) {
    tierCounts[s.tier] += 1;
    quadrantCounts[s.quadrant] += 1;
  }

  const sortedByScore = [...scoredStudents].sort((a, b) => b.cappedTotal - a.cappedTotal);
  const avgScore =
    scoredStudents.length > 0
      ? Math.round((scoredStudents.reduce((acc, s) => acc + s.cappedTotal, 0) / scoredStudents.length) * 10) / 10
      : 0;
  const activeStudentsPct =
    scoredStudents.length > 0
      ? Math.round(((scoredStudents.length - tierCounts["Zero Activity"]) / scoredStudents.length) * 100)
      : 0;

  return {
    settings,
    rules,
    thresholds: {
      targetFullPoints: targetPts,
      cgpaThreshold: settings.cgpaQuadrantThreshold,
      activityThreshold: actQuadThreshold,
    },
    summary: {
      totalStudents: scoredStudents.length,
      verifiedActivities: approvedActs.length,
      avgScore,
      activeStudentsPct,
      zeroActivityCount: tierCounts["Zero Activity"],
      starCount: tierCounts["Star Performer"],
      defaulterCount: scoredStudents.filter((s) => s.attendancePct < settings.attendanceThreshold).length,
    },
    students: sortedByScore,
    categoryTotals: Array.from(categoryTotalsMap.values()).sort((a, b) => b.points - a.points),
    domainTotals: Array.from(domainTotalsMap.values()).sort((a, b) => b.count - a.count),
    cohortMix: ["SE", "TE", "BE"].map((y) => cohortMixMap.get(y)).filter(Boolean),
    tierDistribution: [
      { tier: "Star Performer", count: tierCounts["Star Performer"] },
      { tier: "Active", count: tierCounts.Active },
      { tier: "Moderate", count: tierCounts.Moderate },
      { tier: "Zero Activity", count: tierCounts["Zero Activity"] },
    ],
    quadrantCounts,
  };
}
