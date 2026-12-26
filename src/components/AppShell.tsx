"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  ClipboardCheck,
  CheckSquare,
  SlidersHorizontal,
  Server,
  CalendarDays,
  UserCheck,
  Menu,
  X,
  Moon,
  Sun,
  Network,
  GraduationCap,
} from "lucide-react";
import { useApp } from "./AppContext";
import { StudentDrawer } from "./StudentDrawer";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "HoD Cockpit", icon: LayoutDashboard },
  { href: "/analytics", label: "Extracurricular Analytics", icon: BarChart3 },
  { href: "/academics", label: "MSE & ESE Marks", icon: GraduationCap },
  { href: "/verification", label: "Verification & Import", icon: ClipboardCheck },
  { href: "/tasks", label: "Semester Tasks", icon: CheckSquare },
  { href: "/rubric", label: "Weightage Rubric", icon: SlidersHorizontal },
  { href: "/operations", label: "Outcomes & Labs", icon: Server },
  { href: "/graph", label: "Knowledge Graph", icon: Network },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    terms,
    staff,
    selectedTermId,
    setSelectedTermId,
    activeUser,
    setActiveUserById,
    toast,
    theme,
    toggleTheme,
  } = useApp();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-navy-900 dark:bg-[#09111B] dark:border-r dark:border-line text-white">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-600 font-bold text-[14px] text-white tracking-tight">
            AI
          </div>
          <div className="min-w-0">
            <div className="truncate text-[16px] font-bold leading-tight tracking-tight">
              SFIT AIML Hub
            </div>
            <div className="truncate text-[12px] text-white/65">
              HoD Command Center
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-[14px] font-medium transition-colors",
                  active
                    ? "bg-teal-700 text-white"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-4 py-4 text-[12px] text-white/60 leading-relaxed">
          <div className="font-medium text-white/85">Staff-only workspace</div>
          <div className="mt-0.5">Complements ERP, CoE, Moodle &amp; EvalPro with zero duplicate entry.</div>
          <div className="mt-2 rounded bg-white/10 px-2.5 py-1.5 text-[11px] text-white/80">
            Demo mode · Synthetic sample data
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-navy-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-[256px] flex-col bg-navy-900 text-white">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <div className="text-[16px] font-bold">SFIT AIML Hub</div>
              <button onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                <X className="h-5 w-5 text-white/80" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {navItems.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-[14px] font-medium transition-colors",
                      active ? "bg-teal-700 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 sm:px-6 backdrop-blur supports-[backdrop-filter]:bg-surface/85 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-ink hover:bg-canvas lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block truncate text-[14px] font-medium text-muted">
              St. Francis Institute of Technology · Dept. of AIML (Autonomous)
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink transition-colors hover:bg-line/40"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-[#FCD34D]" /> : <Moon className="h-4 w-4 text-ink" />}
            </button>

            <label className="hidden sm:flex items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px]">
              <CalendarDays className="h-3.5 w-3.5 text-muted" />
              <select
                value={selectedTermId}
                onChange={(e) => setSelectedTermId(e.target.value)}
                className="bg-transparent font-medium text-ink focus:outline-none"
                aria-label="Select academic term"
              >
                <option value="all">All terms (AY 25-27)</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}{t.isActive ? " (Active)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px]">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <select
                value={activeUser?.id ?? ""}
                onChange={(e) => setActiveUserById(e.target.value)}
                className="w-full max-w-[180px] truncate bg-transparent font-medium text-ink focus:outline-none sm:max-w-[240px]"
                aria-label="Switch demo staff role"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <StudentDrawer />

      {toast && (
        <div className="fixed bottom-5 right-5 z-[60] rounded-md bg-navy-900 dark:bg-teal-700 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
