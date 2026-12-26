import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  updates: z.record(z.string(), z.union([z.string(), z.number()])),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
});

export async function PATCH(req: NextRequest) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { updates, actorName, actorRole } = parsed.data;
  if (actorRole !== "HOD") {
    return NextResponse.json({ error: "Only the Head of Department can update policy settings." }, { status: 403 });
  }

  for (const [key, value] of Object.entries(updates)) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value: String(value) },
      create: { key, value: String(value) },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorName,
      actorRole,
      action: "SETTINGS_UPDATED",
      entityType: "SystemSetting",
      entityId: "policy",
      summary: `Updated scoring/threshold settings: ${Object.entries(updates).map(([k, v]) => `${k}=${v}`).join(", ")}.`,
    },
  });

  return NextResponse.json({ ok: true });
}
