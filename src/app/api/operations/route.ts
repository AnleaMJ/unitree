import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [outcomes, assets, auditLogs] = await Promise.all([
    prisma.studentOutcome.findMany({
      include: { student: true },
      orderBy: [{ verified: "asc" }, { createdAt: "desc" }],
    }),
    prisma.labAsset.findMany({ orderBy: [{ room: "asc" }, { assetTag: "asc" }] }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);

  return NextResponse.json({ outcomes, assets, auditLogs });
}
