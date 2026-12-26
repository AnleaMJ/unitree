import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/queries";

export async function GET() {
  const [rules, settings] = await Promise.all([
    prisma.rubricRule.findMany({ orderBy: { sortOrder: "asc" } }),
    getSettings(),
  ]);
  return NextResponse.json({ rules, settings });
}
