"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Plus, Trash2, X, Download } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { StatusPill, taskStatusLabel, taskStatusTone } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { daysFromNow, downloadCsv, formatShortDate } from "@/lib/utils";

interface TaskItem {
  id: string;
  title: string;
  category: string;
  dueDate: string;
  priority: string;
  status: string;
  evidenceNote: string;
  sourceMeeting: string;
  owner: { id: string; name: string; role: string };
  term: { shortLabel: string };
}

const CATEGORIES = ["ALL", "Academic", "Committee", "Accreditation", "Event", "Infrastructure", "T&P", "Admin"];
const STATUSES = ["NOT_STARTED", "IN_PROGRESS", "AWAITING_REVIEW", "BLOCKED", "DONE"];

export default function TasksPage() {
  const { selectedTermId, terms, staff, activeUser, showToast } = useApp();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"list" | "board">("list");
  const [catFilter, setCatFilter] = useState("ALL");
  const [ownerFilter, setOwnerFilter] = useState("ALL");
  const [showNew, setShowNew] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: "Academic",
    ownerId: "",
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    priority: "MEDIUM",
    sourceMeeting: "",
    evidenceNote: "",
  });

  const activeTermId =
    selectedTermId !== "all" ? selectedTermId : terms.find((t) => t.isActive)?.id ?? terms[0]?.id ?? "";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks?termId=${selectedTermId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setTasks(json.tasks ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (staff.length > 0 && !form.ownerId) {
      setForm((f) => ({ ...f, ownerId: staff[0].id }));
    }
  }, [staff, form.ownerId]);

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => (catFilter === "ALL" ? true : t.category === catFilter))
      .filter((t) => (ownerFilter === "ALL" ? true : t.owner.id === ownerFilter));
  }, [tasks, catFilter, ownerFilter]);

  const taskGraph = useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    const overdueAll = filtered.filter((t) => t.status !== "DONE" && daysFromNow(t.dueDate) < 0).length;
    const nodes: GraphNode[] = [
      { id: "hub-tasks", label: "Semester Tasks", count: filtered.length, group: "hub", meta: `${overdueAll} overdue in current filter` },
    ];
    const edges: GraphEdge[] = [];
    const byCat = new Map<string, number>();
    const byOwner = new Map<string, { name: string; count: number; overdue: number }>();
    for (const t of filtered) {
      byCat.set(t.category, (byCat.get(t.category) ?? 0) + 1);
      const prev = byOwner.get(t.owner.id) ?? { name: t.owner.name.replace("Prof. (Dr.) ", "Dr. "), count: 0, overdue: 0 };
      prev.count += 1;
      if (t.status !== "DONE" && daysFromNow(t.dueDate) < 0) prev.overdue += 1;
      byOwner.set(t.owner.id, prev);
    }
    for (const [cat, cnt] of byCat.entries()) {
      nodes.push({ id: `cat-${cat}`, label: cat, count: cnt, group: "category", meta: "Click to filter category" });
      edges.push({ source: "hub-tasks", target: `cat-${cat}`, weight: cnt, tone: "accent" });
    }
    for (const [oid, info] of byOwner.entries()) {
      nodes.push({
        id: `own-${oid}`,
        label: info.name,
        count: info.count,
        group: info.overdue > 0 ? "risk" : "faculty",
        meta: info.overdue > 0 ? `${info.overdue} overdue · click to filter owner` : "On schedule · click to filter owner",
      });
      edges.push({ source: "hub-tasks", target: `own-${oid}`, weight: info.count, tone: info.overdue > 0 ? "alert" : "default" });
    }
    return { nodes, edges };
  }, [filtered]);

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    if (res.ok) {
      showToast(`Task moved to ${taskStatusLabel(status)}`);
      await load();
    }
  }

  async function removeTask(id: string) {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Task removed");
      await load();
    }
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTermId) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        termId: activeTermId,
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    if (res.ok) {
      showToast("Semester task added");
      setShowNew(false);
      setForm((f) => ({ ...f, title: "", sourceMeeting: "", evidenceNote: "" }));
      await load();
    }
  }

  function exportTasks() {
    downloadCsv(
      "sfit-aiml-semester-tasks.csv",
      ["Title", "Category", "Owner", "Priority", "Due Date", "Status", "Meeting/Source", "Notes"],
      filtered.map((t) => [t.title, t.category, t.owner.name, t.priority, t.dueDate.slice(0, 10), t.status, t.sourceMeeting, t.evidenceNote])
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Semester tasks &amp; action items
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Track BoS, PAC, DAB, IQAC, event, and lab deliverables across the full semester in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportTasks}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <Download className="h-4 w-4 text-muted" />
            Export CSV
          </button>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            New task
          </button>
        </div>
      </div>

      {/* Filters & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-md border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink"
            aria-label="Filter by category"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === "ALL" ? "All categories" : c}</option>
            ))}
          </select>

          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="rounded-md border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink"
            aria-label="Filter by owner"
          >
            <option value="ALL">All staff owners</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-[13px]">
          <button
            onClick={() => setView("list")}
            className={`rounded px-3 py-1 font-medium ${view === "list" ? "bg-navy-900 text-white" : "text-muted hover:text-ink"}`}
          >
            List view
          </button>
          <button
            onClick={() => setView("board")}
            className={`rounded px-3 py-1 font-medium ${view === "board" ? "bg-navy-900 text-white" : "text-muted hover:text-ink"}`}
          >
            Board view
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center text-[14px] text-muted">
          Loading semester tasks...
        </div>
      ) : view === "list" ? (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-canvas/70 text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Deliverable</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Owner</th>
                  <th className="px-3 py-2.5 font-medium">Due</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((t) => {
                  const diff = daysFromNow(t.dueDate);
                  const overdue = t.status !== "DONE" && diff < 0;
                  return (
                    <tr key={t.id} className="hover:bg-canvas/45">
                      <td className="px-5 py-3">
                        <div className="font-medium text-ink">{t.title}</div>
                        <div className="text-[12px] text-muted">
                          {t.sourceMeeting ? `${t.sourceMeeting} · ` : ""}
                          {t.evidenceNote || "No remarks yet"}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted whitespace-nowrap">{t.category}</td>
                      <td className="px-3 py-3 text-ink whitespace-nowrap">{t.owner.name}</td>
                      <td className={`px-3 py-3 whitespace-nowrap tabular-nums ${overdue ? "font-semibold text-[#B91C1C] dark:text-[#FCA5A5]" : "text-muted"}`}>
                        {formatShortDate(t.dueDate)}
                        {overdue ? ` (${Math.abs(diff)}d late)` : ""}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={t.status}
                          onChange={(e) => updateStatus(t.id, e.target.value)}
                          className="rounded border border-line bg-canvas px-2 py-1 text-[12px] font-medium text-ink focus:border-teal-700 focus:outline-none"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{taskStatusLabel(s)}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => removeTask(t.id)}
                          className="rounded p-1.5 text-muted hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {STATUSES.map((st) => {
            const col = filtered.filter((t) => t.status === st);
            return (
              <div key={st} className="rounded-lg border border-line bg-surface p-3 space-y-2.5">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <StatusPill label={taskStatusLabel(st)} tone={taskStatusTone(st)} />
                  <span className="text-[12px] font-semibold text-muted tabular-nums">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((t) => {
                    const diff = daysFromNow(t.dueDate);
                    const overdue = t.status !== "DONE" && diff < 0;
                    return (
                      <div key={t.id} className="rounded-md border border-line bg-canvas/55 p-3 text-[13px] space-y-2">
                        <div className="font-medium text-ink leading-snug">{t.title}</div>
                        <div className="flex items-center justify-between text-[12px] text-muted tabular-nums">
                          <span>{t.owner.name.split(" ").slice(-1)[0]}</span>
                          <span className={overdue ? "font-semibold text-[#B91C1C]" : ""}>
                            {formatShortDate(t.dueDate)}
                          </span>
                        </div>
                        <select
                          value={t.status}
                          onChange={(e) => updateStatus(t.id, e.target.value)}
                          className="w-full rounded border border-line bg-surface px-2 py-1 text-[12px] text-ink"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{taskStatusLabel(s)}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                  {col.length === 0 && (
                    <div className="py-6 text-center text-[12px] text-muted">Empty</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dynamic Owner & Category Workload Graph */}
      <KnowledgeGraph
        title="Task workload & accountability graph"
        subtitle="Red links indicate overdue deliverables. Click any faculty or category node to filter the list/board."
        nodes={taskGraph.nodes}
        edges={taskGraph.edges}
        height={330}
        onNodeClick={(n) => {
          if (n.id.startsWith("cat-")) {
            const c = n.id.replace("cat-", "");
            setCatFilter((cur) => (cur === c ? "ALL" : c));
          } else if (n.id.startsWith("own-")) {
            const o = n.id.replace("own-", "");
            setOwnerFilter((cur) => (cur === o ? "ALL" : o));
          }
        }}
      />

      {/* Create Task Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4">
          <form
            onSubmit={createTask}
            className="w-full max-w-[520px] rounded-lg border border-line bg-surface p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-ink">Create semester task</h2>
              <button type="button" onClick={() => setShowNew(false)} className="text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[13px]">
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Task title</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Submit BoS draft minutes to Dean Academics"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div>
                <label className="block font-medium text-ink">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {CATEGORIES.filter((c) => c !== "ALL").map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink">Owner</label>
                <select
                  value={form.ownerId}
                  onChange={(e) => setForm((f) => ({ ...f, ownerId: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink">Due date</label>
                <input
                  required
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Source meeting / committee (optional)</label>
                <input
                  value={form.sourceMeeting}
                  onChange={(e) => setForm((f) => ({ ...f, sourceMeeting: e.target.value }))}
                  placeholder="e.g., PAC Review #2"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-ink">Notes / expected proof</label>
                <input
                  value={form.evidenceNote}
                  onChange={(e) => setForm((f) => ({ ...f, evidenceNote: e.target.value }))}
                  placeholder="e.g., Signed PDF in Drive folder"
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-ink"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-md border border-line px-4 py-2 text-[13px] font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-navy-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-navy-800"
              >
                Add task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
