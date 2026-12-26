"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export interface TermOption {
  id: string;
  label: string;
  shortLabel: string;
  isActive: boolean;
}

export interface StaffOption {
  id: string;
  name: string;
  email: string;
  role: string;
  designation: string;
  portfolio: string;
  initials: string;
}

export interface RubricOption {
  id: string;
  category: string;
  subType: string;
  basePoints: number;
  semesterCap: number;
  levelOptions: string;
  proofRequired: string;
  isActive: boolean;
}

export interface StudentOption {
  id: string;
  pid: string;
  rollNo: string;
  name: string;
  year: string;
  batch: string;
}

export interface AppSettings {
  attendanceThreshold: number;
  condonationLow: number;
  academicWeightPct: number;
  targetFullPointsPerTerm: number;
  targetFE: number;
  targetSE: number;
  targetTE: number;
  targetBE: number;
  cgpaQuadrantThreshold: number;
  activityQuadrantThreshold: number;
}

interface AppContextValue {
  ready: boolean;
  terms: TermOption[];
  staff: StaffOption[];
  rules: RubricOption[];
  students: StudentOption[];
  settings: AppSettings;
  selectedTermId: string;
  setSelectedTermId: (id: string) => void;
  activeUser: StaffOption | null;
  setActiveUserById: (id: string) => void;
  refreshBootstrap: () => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  openStudentId: string | null;
  openStudentDrawer: (id: string | null) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
}

const defaultSettings: AppSettings = {
  attendanceThreshold: 75,
  condonationLow: 65,
  academicWeightPct: 60,
  targetFullPointsPerTerm: 50,
  targetFE: 20,
  targetSE: 35,
  targetTE: 50,
  targetBE: 55,
  cgpaQuadrantThreshold: 7.5,
  activityQuadrantThreshold: 20,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [terms, setTerms] = useState<TermOption[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [rules, setRules] = useState<RubricOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [selectedTermId, setSelectedTermId] = useState<string>("all");
  const [activeUserId, setActiveUserId] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem("sfit-aiml-theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    const res = await fetch("/api/bootstrap", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setTerms(data.terms ?? []);
    setStaff(data.staff ?? []);
    setRules(data.rules ?? []);
    setStudents(data.students ?? []);
    if (data.settings) setSettings(data.settings);
    setActiveUserId((prev) => {
      if (prev && (data.staff ?? []).some((s: StaffOption) => s.id === prev)) return prev;
      const hod = (data.staff ?? []).find((s: StaffOption) => s.role === "HOD");
      return hod?.id ?? data.staff?.[0]?.id ?? "";
    });
    setReady(true);
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const activeUser = staff.find((s) => s.id === activeUserId) ?? staff[0] ?? null;

  return (
    <AppContext.Provider
      value={{
        ready,
        terms,
        staff,
        rules,
        students,
        settings,
        selectedTermId,
        setSelectedTermId,
        activeUser,
        setActiveUserById: setActiveUserId,
        refreshBootstrap,
        toast,
        showToast,
        openStudentId,
        openStudentDrawer: setOpenStudentId,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
