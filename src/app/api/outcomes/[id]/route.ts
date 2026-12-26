import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  verified: z.boolean().optional(),
  proofUrl: z.string().optional(),
  status: z.string().optional(),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const d = parsed.data;

  const outcome = await prisma.studentOutcome.update({
    where: { id },
    data: {
      ...(d.verified !== undefined ? { verified: d.verified } : {}),
      ...(d.proofUrl !== undefined ? { proofUrl: d.proofUrl } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    },
    include: { student: true },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: outcome.verified ? "OUTCOME_VERIFIED" : "OUTCOME_UPDATED",
      entityType: "StudentOutcome",
      entityId: id,
      summary: `${outcome.verified ? "Verified" : "Updated"} ${outcome.type.toLowerCase()} proof for ${outcome.student.name} (${outcome.organization}).`,
    },
  });

  return NextResponse.json({ outcome });
}
