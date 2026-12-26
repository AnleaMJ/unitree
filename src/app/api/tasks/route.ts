import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createTaskSchema = z.object({
  termId: z.string(),
  title: z.string().min(3),
  category: z.string().min(2),
  ownerId: z.string(),
  dueDate: z.string(),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  evidenceNote: z.string().optional().default(""),
  sourceMeeting: z.string().optional().default(""),
  actorName: z.string().optional().default("Prof. (Dr.) Joanne Gomes"),
  actorRole: z.string().optional().default("HOD"),
});

export async function GET(req: NextRequest) {
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";
  const tasks = await prisma.hodTask.findMany({
    where: termId !== "all" ? { termId } : undefined,
    include: { owner: true, term: true },
    orderBy: [{ dueDate: "asc" }],
  });
  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest) {
  const parsed = createTaskSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const d = parsed.data;
  const task = await prisma.hodTask.create({
    data: {
      termId: d.termId,
      title: d.title,
      category: d.category,
      ownerId: d.ownerId,
      dueDate: new Date(d.dueDate),
      priority: d.priority,
      status: "NOT_STARTED",
      evidenceNote: d.evidenceNote,
      sourceMeeting: d.sourceMeeting,
    },
    include: { owner: true, term: true },
  });

  await prisma.auditLog.create({
    data: {
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: "TASK_CREATED",
      entityType: "HodTask",
      entityId: task.id,
      summary: `Created task "${task.title}" assigned to ${task.owner.name}.`,
    },
  });

  return NextResponse.json({ task });
}
