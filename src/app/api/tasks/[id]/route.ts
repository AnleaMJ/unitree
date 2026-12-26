import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "AWAITING_REVIEW", "DONE"]).optional(),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
  evidenceNote: z.string().optional(),
  ownerId: z.string().optional(),
  dueDate: z.string().optional(),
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
  const existing = await prisma.hodTask.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const task = await prisma.hodTask.update({
    where: { id },
    data: {
      ...(d.status ? { status: d.status } : {}),
      ...(d.priority ? { priority: d.priority } : {}),
      ...(d.evidenceNote !== undefined ? { evidenceNote: d.evidenceNote } : {}),
      ...(d.ownerId ? { ownerId: d.ownerId } : {}),
      ...(d.dueDate ? { dueDate: new Date(d.dueDate) } : {}),
    },
    include: { owner: true, term: true },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: "TASK_UPDATED",
      entityType: "HodTask",
      entityId: task.id,
      summary: `Updated "${task.title}" status to ${task.status}.`,
    },
  });

  return NextResponse.json({ task });
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const existing = await prisma.hodTask.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  await prisma.hodTask.delete({ where: { id } });
  await prisma.auditLog.create({
    data: {
      actorName: "Prof. (Dr.) Joanne Gomes",
      actorRole: "HOD",
      action: "TASK_DELETED",
      entityType: "HodTask",
      entityId: id,
      summary: `Removed task "${existing.title}".`,
    },
  });
  return NextResponse.json({ ok: true });
}
