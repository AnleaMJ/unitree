"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { ArrowUpDown, Download, Search, Calendar } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { downloadCsv } from "@/lib/utils";

interface StudentRow {
  id: string;
  pid: string;
  rollNo: string;
  name: string;
  year: string;
  batchLabel: string;
  batch: string;
  admissionType: string;
  mentorName: string;
  cgpa: number;
  attendancePct: number;
  cappedTotal: number;
  activityCount: number;
  pendingCount: number;
}

type SortKey = "rollNo" | "name" | "cappedTotal" | "activityCount";

export default function StudentsPage() {
  const { selectedTermId, openStudentDrawer } = useApp();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState("ALL");
  const [search, setSearch] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("cappedTotal");
  const [sortAsc, setSortAsc] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ termId: selectedTermId, year: "ALL", domain: "ALL" });
      const res = await fetch(`/api/analytics?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setStudents(json.students ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    return {
      ALL: students.length,
      FE: students.filter((s) => s.year === "FE").length,
      SE: students.filter((s) => s.year === "SE").length,
      TE: students.filter((s) => s.year === "TE").length,
      BE: students.filter((s) => s.year === "BE").length,
    };
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => (year === "ALL" ? true : s.year === year))
      .filter((s) => (onlyActive ? s.activityCount > 0 : true))
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.pid.toLowerCase().includes(q) ||
            s.rollNo.toLowerCase().includes(q) ||
            s.batch.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === "string" && typeof bv === "string") {
          return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        }
        return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
      });
  }, [students, year, onlyActive, search, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === "name" || key === "rollNo");
    }
  }

  function handleExport() {
    downloadCsv(
      `sfit-aiml-students-${year.toLowerCase()}.csv`,
      ["Roll No", "PID", "Name", "Year", "Batch", "Admission", "Activities", "Points"],
      filtered.map((s) => [s.rollNo, s.pid, s.name, s.year, s.batch, s.admissionType, s.activityCount, s.cappedTotal])
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">Students</h1>
          <p className="mt-1 text-[14px] text-muted">
            Clean roster across FE, SE, TE, and BE. Click any student to view or update their profile.
          </p>
        </div>
        <button
          onClick={handleExport}
          className="inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-md border border-line bg-surface px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-canvas sm:self-auto"
        >
          <Download className="h-4 w-4 text-muted" />
          Export CSV
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-md border border-line bg-surface p-0.5 text-[13px]">
          {(["ALL", "FE", "SE", "TE", "BE"] as const).map((y) => (
            <button
              key={y}
              onClick={() => setYear(y)}
              className={`rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                year === y
                  ? "bg-navy-900 dark:bg-teal-700 text-white"
                  : "text-muted hover:text-ink"
              }`}
            >
              {y === "ALL" ? "All" : y}{" "}
              <span className="opacity-70">{counts[y]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[13px] text-muted">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-700"
            />
            With points only
          </label>
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, PID, batch..."
              className="w-full sm:w-[230px] rounded-md border border-line bg-surface pl-9 pr-3 py-1.5 text-[13px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {year === "BE" ? (
        <div className="rounded-lg border border-line bg-surface px-6 py-14 text-center">
          <Calendar className="mx-auto h-6 w-6 text-teal-700" />
          <h2 className="mt-3 text-[17px] font-semibold text-ink">
            First BE-AIML batch arrives July 2027
          </h2>
          <p className="mx-auto mt-1 max-w-[460px] text-[14px] text-muted">
            The pioneer 2024–28 batch is currently in TE-AIML and graduates in May 2028.
          </p>
        </div>
      ) : loading ? (
        <div className="rounded-lg border border-line bg-surface px-6 py-14 text-center text-[14px] text-muted">
          Loading student roster...
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-canvas/70 text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">
                    <button onClick={() => toggleSort("rollNo")} className="inline-flex items-center gap-1 hover:text-ink">
                      Roll <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">
                    <button onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 hover:text-ink">
                      Student <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">PID</th>
                  <th className="px-3 py-2.5 font-medium">Batch</th>
                  <th className="px-3 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("activityCount")} className="inline-flex items-center gap-1 hover:text-ink">
                      Activities <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-2.5 font-medium text-right">
                    <button onClick={() => toggleSort("cappedTotal")} className="inline-flex items-center gap-1 hover:text-ink">
                      Points <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => openStudentDrawer(s.id)}
                    className="cursor-pointer transition-colors hover:bg-canvas/70"
                  >
                    <td className="px-5 py-3 font-medium text-muted whitespace-nowrap tabular-nums">
                      {s.rollNo}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-medium text-ink">{s.name}</span>
                      {s.admissionType === "DSE" && (
                        <span className="ml-2 text-[11px] font-medium text-muted">DSE</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted tabular-nums whitespace-nowrap">{s.pid}</td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">{s.batch}</td>
                    <td className="px-3 py-3 text-right text-muted tabular-nums">
                      {s.activityCount}
                      {s.pendingCount > 0 && (
                        <span className="ml-1 text-[12px] font-medium text-[#B45309] dark:text-[#FCD34D]">
                          (+{s.pendingCount})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">
                      <span className={s.cappedTotal > 0 ? "text-teal-700" : "text-muted"}>
                        {s.cappedTotal}
                      </span>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted">
                      No matching students.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-5 py-2.5 text-[12px] text-muted tabular-nums">
            Showing {filtered.length} of {students.length} students
          </div>
        </div>
      )}
    </div>
  );
}
