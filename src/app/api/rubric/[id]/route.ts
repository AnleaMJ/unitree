import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  basePoints: z.number().min(0).max(200).optional(),
  semesterCap: z.number().min(1).max(500).optional(),
  isActive: z.boolean().optional(),
  proofRequired: z.string().optional(),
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
  if (d.actorRole !== "HOD") {
    return NextResponse.json({ error: "Only the Head of Department can modify rubric weightage." }, { status: 403 });
  }

  const rule = await prisma.rubricRule.update({
    where: { id },
    data: {
      ...(d.basePoints !== undefined ? { basePoints: d.basePoints } : {}),
      ...(d.semesterCap !== undefined ? { semesterCap: d.semesterCap } : {}),
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      ...(d.proofRequired !== undefined ? { proofRequired: d.proofRequired } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: "RUBRIC_UPDATED",
      entityType: "RubricRule",
      entityId: rule.id,
      summary: `Updated "${rule.subType}": base=${rule.basePoints} pts, sem cap=${rule.semesterCap} pts, active=${rule.isActive}.`,
    },
  });

  return NextResponse.json({ rule });
}
