import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const year = req.nextUrl.searchParams.get("year") ?? "ALL";
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";

  const [students, marks] = await Promise.all([
    prisma.student.findMany({
      where: year !== "ALL" ? { year } : undefined,
      orderBy: [{ year: "asc" }, { rollNo: "asc" }],
    }),
    prisma.subjectMark.findMany({
      where: {
        ...(termId !== "all" ? { termId } : {}),
        ...(year !== "ALL" ? { student: { year } } : {}),
      },
      include: { student: true, term: true },
      orderBy: [{ subjectCode: "asc" }, { student: { rollNo: "asc" } }],
    }),
  ]);

  // Subject-level MSE vs ESE summary
  const bySubject = new Map<
    string,
    { code: string; name: string; count: number; msePctSum: number; esePctSum: number; isePctSum: number; mseRisk: number; improved: number }
  >();

  const rows = marks.map((m) => {
    const msePct = Math.round((m.mseMarks / Math.max(1, m.mseMax)) * 1000) / 10;
    const esePct = Math.round((m.eseMarks / Math.max(1, m.eseMax)) * 1000) / 10;
    const isePct = Math.round((m.iseMarks / Math.max(1, m.iseMax)) * 1000) / 10;
    const totalMarks = m.iseMarks + m.mseMarks + m.eseMarks;
    const totalMax = m.iseMax + m.mseMax + m.eseMax;
    const delta = Math.round((esePct - msePct) * 10) / 10;
    const isMseRisk = msePct < 40;
    const isImproved = delta >= 8;

    const s = bySubject.get(m.subjectCode) ?? {
      code: m.subjectCode,
      name: m.subjectName,
      count: 0,
      msePctSum: 0,
      esePctSum: 0,
      isePctSum: 0,
      mseRisk: 0,
      improved: 0,
    };
    s.count += 1;
    s.msePctSum += msePct;
    s.esePctSum += esePct;
    s.isePctSum += isePct;
    if (isMseRisk) s.mseRisk += 1;
    if (isImproved) s.improved += 1;
    bySubject.set(m.subjectCode, s);

    return {
      ...m,
      msePct,
      esePct,
      isePct,
      totalMarks,
      totalMax,
      delta,
      isMseRisk,
      isImproved,
    };
  });

  const subjectSummary = Array.from(bySubject.values()).map((s) => ({
    code: s.code,
    name: s.name,
    shortLabel: s.code,
    count: s.count,
    avgIsePct: Math.round((s.isePctSum / Math.max(1, s.count)) * 10) / 10,
    avgMsePct: Math.round((s.msePctSum / Math.max(1, s.count)) * 10) / 10,
    avgEsePct: Math.round((s.esePctSum / Math.max(1, s.count)) * 10) / 10,
    mseRisk: s.mseRisk,
    improved: s.improved,
  }));

  const avgDelta =
    rows.length > 0
      ? Math.round((rows.reduce((a, r) => a + r.delta, 0) / rows.length) * 10) / 10
      : 0;

  return NextResponse.json({
    summary: {
      totalStudents: students.length,
      totalRecords: rows.length,
      mseRiskRows: rows.filter((r) => r.isMseRisk).length,
      mseRiskStudents: new Set(rows.filter((r) => r.isMseRisk).map((r) => r.studentId)).size,
      improvedRows: rows.filter((r) => r.isImproved).length,
      avgDelta,
    },
    subjectSummary,
    rows,
  });
}
