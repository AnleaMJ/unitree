import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  status: z.enum(["WORKING", "UNDER_REPAIR", "ATTENTION"]),
  ticketNote: z.string().optional(),
  actorName: z.string().optional().default("Mr. Rajesh Kamble"),
  actorRole: z.string().optional().default("LAB_ASST"),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const d = parsed.data;

  const asset = await prisma.labAsset.update({
    where: { id },
    data: {
      status: d.status,
      ...(d.ticketNote !== undefined ? { ticketNote: d.ticketNote } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: "ASSET_STATUS_UPDATED",
      entityType: "LabAsset",
      entityId: asset.id,
      summary: `Set ${asset.assetTag} (${asset.room}) to ${asset.status}${d.ticketNote ? ` — ${d.ticketNote}` : ""}.`,
    },
  });

  return NextResponse.json({ asset });
}
