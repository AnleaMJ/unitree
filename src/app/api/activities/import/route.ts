import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { makeDedupKey } from "@/lib/utils";
import { parseLevelOptions } from "@/lib/scoring";

const rowSchema = z.object({
  pid: z.string(),
  subType: z.string(),
  title: z.string(),
  organizer: z.string().optional().default("External Organizer"),
  domain: z.string().optional().default("Core AI"),
  level: z.string().optional().default(""),
  eventDate: z.string(),
  proofUrl: z.string().optional().default(""),
});

const importSchema = z.object({
  termId: z.string(),
  rows: z.array(rowSchema).min(1),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
});

export async function POST(req: NextRequest) {
  const parsed = importSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { termId, rows, actorName, actorRole } = parsed.data;

  const [students, rules] = await Promise.all([
    prisma.student.findMany(),
    prisma.rubricRule.findMany(),
  ]);
  const studentByPid = new Map(students.map((s) => [s.pid.trim().toLowerCase(), s]));
  const studentByRoll = new Map(students.map((s) => [s.rollNo.trim().toLowerCase(), s]));

  let inserted = 0;
  let duplicates = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const lookup = r.pid.trim().toLowerCase();
    const student = studentByPid.get(lookup) ?? studentByRoll.get(lookup);
    if (!student) {
      errors.push(`Row ${i + 1}: Student PID/Roll "${r.pid}" not found.`);
      continue;
    }

    const rule = rules.find(
      (ru) =>
        ru.subType.toLowerCase() === r.subType.trim().toLowerCase() ||
        ru.subType.toLowerCase().includes(r.subType.trim().toLowerCase()) ||
        ru.category.toLowerCase().includes(r.subType.trim().toLowerCase())
    );
    if (!rule) {
      errors.push(`Row ${i + 1}: Rubric type "${r.subType}" unmatched.`);
      continue;
    }

    const opts = parseLevelOptions(rule.levelOptions);
    const chosen =
      opts.find((o) => o.label.toLowerCase() === r.level.trim().toLowerCase()) ??
      opts.find((o) => o.label.toLowerCase().includes(r.level.trim().toLowerCase())) ??
      opts[0];

    const evDate = new Date(r.eventDate);
    if (Number.isNaN(evDate.getTime())) {
      errors.push(`Row ${i + 1}: Invalid date "${r.eventDate}".`);
      continue;
    }

    const dedupKey = makeDedupKey(student.pid, r.title, evDate.toISOString());
    const exists = await prisma.studentActivity.findUnique({ where: { dedupKey } });
    if (exists) {
      duplicates += 1;
      continue;
    }

    await prisma.studentActivity.create({
      data: {
        studentId: student.id,
        termId,
        ruleId: rule.id,
        title: r.title.trim(),
        organizer: r.organizer.trim(),
        domain: r.domain.trim() || "Core AI",
        level: chosen.label,
        multiplier: chosen.multiplier,
        eventDate: evDate,
        proofUrl: r.proofUrl.trim(),
        status: "PENDING",
        source: "GOOGLE_FORM",
        dedupKey,
      },
    });
    inserted += 1;
  }

  await prisma.auditLog.create({
    data: {
      actorName,
      actorRole,
      action: "CSV_IMPORT",
      entityType: "StudentActivity",
      entityId: termId,
      summary: `Google Form CSV import: ${inserted} queued for verification, ${duplicates} duplicate(s) skipped, ${errors.length} error(s).`,
    },
  });

  return NextResponse.json({ inserted, duplicates, errors });
}
