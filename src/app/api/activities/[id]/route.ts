import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "NEEDS_FIX"]),
  reviewNote: z.string().optional().default(""),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
  reviewerId: z.string().optional(),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { status, reviewNote, actorName, actorRole, reviewerId } = parsed.data;

  const existing = await prisma.studentActivity.findUnique({
    where: { id },
    include: { student: true, rule: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  }

  const updated = await prisma.studentActivity.update({
    where: { id },
    data: {
      status,
      reviewNote,
      reviewerId: reviewerId ?? null,
      reviewedAt: status === "PENDING" ? null : new Date(),
    },
    include: { student: true, rule: true },
  });

  await prisma.auditLog.create({
    data: {
      actorName,
      actorRole,
      action: `ACTIVITY_${status}`,
      entityType: "StudentActivity",
      entityId: id,
      summary: `Marked "${existing.title}" (${existing.student.name}) as ${status}${reviewNote ? ` — ${reviewNote}` : ""}.`,
    },
  });

  return NextResponse.json({ activity: updated });
}
