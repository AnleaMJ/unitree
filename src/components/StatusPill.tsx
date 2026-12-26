"use client";

import React from "react";
import { cn } from "@/lib/utils";

type Tone = "green" | "amber" | "red" | "teal" | "navy" | "slate";

const toneMap: Record<Tone, string> = {
  green: "bg-[#ECFDF3] text-[#166534] border-[#BBF7D0] dark:bg-[#052E1A] dark:text-[#86EFAC] dark:border-[#166534]",
  amber: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] dark:bg-[#2F1E04] dark:text-[#FCD34D] dark:border-[#854D0E]",
  red: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#331012] dark:text-[#FCA5A5] dark:border-[#991B1B]",
  teal: "bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] dark:bg-[#0D2B2A] dark:text-[#5EEAD4] dark:border-[#115E59]",
  navy: "bg-[#F2F6FA] text-[#102A43] border-[#D9E2EC] dark:bg-[#17283D] dark:text-[#BFDBFE] dark:border-[#2C4563]",
  slate: "bg-[#F4F6F8] text-[#486581] border-[#DCE3EA] dark:bg-[#192534] dark:text-[#CBD5E1] dark:border-[#2E3F54]",
};

export function StatusPill({
  label,
  tone = "slate",
  className,
}: {
  label: string;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-[12px] font-medium leading-tight",
        toneMap[tone],
        className
      )}
    >
      {label}
    </span>
  );
}

export function tierTone(tier: string): Tone {
  if (tier === "Star Performer") return "teal";
  if (tier === "Active") return "green";
  if (tier === "Moderate") return "amber";
  return "red";
}

export function activityStatusTone(status: string): Tone {
  if (status === "APPROVED") return "green";
  if (status === "PENDING") return "amber";
  if (status === "NEEDS_FIX") return "red";
  return "slate";
}

export function taskStatusTone(status: string): Tone {
  if (status === "DONE") return "green";
  if (status === "BLOCKED") return "red";
  if (status === "AWAITING_REVIEW") return "amber";
  if (status === "IN_PROGRESS") return "teal";
  return "slate";
}

export function taskStatusLabel(status: string): string {
  const map: Record<string, string> = {
    NOT_STARTED: "Not started",
    IN_PROGRESS: "In progress",
    BLOCKED: "Blocked",
    AWAITING_REVIEW: "Awaiting review",
    DONE: "Done",
  };
  return map[status] ?? status;
}

export function assetStatusTone(status: string): Tone {
  if (status === "WORKING") return "green";
  if (status === "UNDER_REPAIR") return "red";
  return "amber";
}

export function assetStatusLabel(status: string): string {
  const map: Record<string, string> = {
    WORKING: "Working",
    UNDER_REPAIR: "Under repair",
    ATTENTION: "Attention",
  };
  return map[status] ?? status;
}
