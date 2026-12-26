import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const rowSchema = z.object({
  pid: z.string(),
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  iseMarks: z.number().min(0).max(100),
  iseMax: z.number().min(1).max(100).optional().default(20),
  mseMarks: z.number().min(0).max(100),
  mseMax: z.number().min(1).max(100).optional().default(20),
  eseMarks: z.number().min(0).max(100),
  eseMax: z.number().min(1).max(100).optional().default(60),
  twMarks: z.number().min(0).max(100).optional().default(0),
  twMax: z.number().min(1).max(100).optional().default(25),
});

const importSchema = z.object({
  termId: z.string(),
  rows: z.array(rowSchema).min(1),
  actorName: z.string().optional().default("Ms. Sayali Machado"),
  actorRole: z.string().optional().default("FACULTY"),
});

export async function POST(req: NextRequest) {
  const parsed = importSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { termId, rows, actorName, actorRole } = parsed.data;
  const students = await prisma.student.findMany();
  const byPid = new Map(students.map((s) => [s.pid.trim().toLowerCase(), s]));
  const byRoll = new Map(students.map((s) => [s.rollNo.trim().toLowerCase(), s]));

  let upserted = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const lookup = r.pid.trim().toLowerCase();
    const st = byPid.get(lookup) ?? byRoll.get(lookup);
    if (!st) {
      errors.push(`Row ${i + 1}: Student PID/Roll "${r.pid}" not found.`);
      continue;
    }

    await prisma.subjectMark.upsert({
      where: {
        studentId_termId_subjectCode: {
          studentId: st.id,
          termId,
          subjectCode: r.subjectCode.trim().toUpperCase(),
        },
      },
      update: {
        subjectName: r.subjectName.trim(),
        iseMarks: r.iseMarks,
        iseMax: r.iseMax,
        mseMarks: r.mseMarks,
        mseMax: r.mseMax,
        eseMarks: r.eseMarks,
        eseMax: r.eseMax,
        twMarks: r.twMarks,
        twMax: r.twMax,
      },
      create: {
        studentId: st.id,
        termId,
        subjectCode: r.subjectCode.trim().toUpperCase(),
        subjectName: r.subjectName.trim(),
        iseMarks: r.iseMarks,
        iseMax: r.iseMax,
        mseMarks: r.mseMarks,
        mseMax: r.mseMax,
        eseMarks: r.eseMarks,
        eseMax: r.eseMax,
        twMarks: r.twMarks,
        twMax: r.twMax,
      },
    });
    upserted += 1;
  }

  await prisma.auditLog.create({
    data: {
      actorName,
      actorRole,
      action: "MARKS_IMPORT",
      entityType: "SubjectMark",
      entityId: termId,
      summary: `Teacher MSE/ESE Excel import: ${upserted} record(s) saved, ${errors.length} error(s).`,
    },
  });

  return NextResponse.json({ upserted, errors });
}
