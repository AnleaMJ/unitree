import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/queries";

export async function GET() {
  const [terms, staff, rules, settings, students] = await Promise.all([
    prisma.academicTerm.findMany({ orderBy: { startDate: "desc" } }),
    prisma.staffUser.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.rubricRule.findMany({ orderBy: { sortOrder: "asc" } }),
    getSettings(),
    prisma.student.findMany({
      select: { id: true, pid: true, rollNo: true, name: true, year: true, batch: true },
      orderBy: [{ year: "asc" }, { rollNo: "asc" }],
    }),
  ]);
  return NextResponse.json({ terms, staff, rules, settings, students });
}
