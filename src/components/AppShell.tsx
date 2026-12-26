"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun, UserCheck } from "lucide-react";
import { useApp } from "./AppContext";
import { StudentDrawer } from "./StudentDrawer";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Students" },
  { href: "/activities", label: "Activities" },
  { href: "/tasks", label: "Tasks" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { staff, activeUser, setActiveUserById, toast, theme, toggleTheme } = useApp();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85 no-print">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-navy-900 dark:bg-teal-700 text-[12px] font-bold text-white">
                AI
              </span>
              <span className="text-[15px] font-bold tracking-tight text-ink">
                SFIT AIML
              </span>
            </Link>

            <nav className="flex items-center gap-1" aria-label="Primary">
              {navItems.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "whitespace-nowrap rounded-md px-3 py-1.5 text-[14px] font-medium transition-colors",
                      active
                        ? "bg-canvas text-ink"
                        : "text-muted hover:text-ink"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink transition-colors hover:bg-line/40"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-[#FCD34D]" />
              ) : (
                <Moon className="h-4 w-4 text-ink" />
              )}
            </button>

            <label className="hidden sm:flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1 text-[13px]">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <select
                value={activeUser?.id ?? ""}
                onChange={(e) => setActiveUserById(e.target.value)}
                className="max-w-[185px] truncate bg-transparent font-medium text-ink focus:outline-none"
                aria-label="Switch staff role"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name.replace("Prof. (Dr.) ", "Dr. ")}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-line py-4 text-center text-[12px] text-muted no-print">
        St. Francis Institute of Technology, Mumbai · Dept. of AIML (Autonomous)
      </footer>

      <StudentDrawer />

      {toast && (
        <div className="fixed bottom-5 right-5 z-[60] rounded-md bg-navy-900 dark:bg-teal-700 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
