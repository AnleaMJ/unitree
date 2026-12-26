import { NextRequest, NextResponse } from "next/server";
import { computeCohortAnalytics } from "@/lib/queries";

export async function GET(req: NextRequest) {
  const termId = req.nextUrl.searchParams.get("termId") ?? "all";
  const year = req.nextUrl.searchParams.get("year") ?? "ALL";
  const domain = req.nextUrl.searchParams.get("domain") ?? "ALL";
  const data = await computeCohortAnalytics({ termId, year, domain });
  return NextResponse.json(data);
}
