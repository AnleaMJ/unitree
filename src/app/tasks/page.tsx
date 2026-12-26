"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { daysFromNow, formatShortDate } from "@/lib/utils";

interface TaskItem {
  id: string;
  title: string;
  category: string;
  dueDate: string;
  status: string;
  owner: { id: string; name: string };
}

export default function TasksPage() {
  const { selectedTermId, terms, staff, activeUser, showToast } = useApp();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDone, setShowDone] = useState(false);

  const [title, setTitle] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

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
    if (staff.length > 0 && !ownerId) setOwnerId(staff[0].id);
  }, [staff, ownerId]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !activeTermId || !ownerId) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        termId: activeTermId,
        title: title.trim(),
        category: "Academic",
        ownerId,
        dueDate,
        priority: "MEDIUM",
        actorName: activeUser?.name,
        actorRole: activeUser?.role,
      }),
    });
    if (res.ok) {
      setTitle("");
      showToast("Task added");
      await load();
    }
  }

  async function toggleDone(t: TaskItem) {
    const next = t.status === "DONE" ? "IN_PROGRESS" : "DONE";
    const res = await fetch(`/api/tasks/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    if (res.ok) await load();
  }

  async function deleteTask(id: string) {
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  const openTasks = tasks.filter((t) => t.status !== "DONE");
  const doneTasks = tasks.filter((t) => t.status === "DONE");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-ink">Tasks</h1>
        <p className="mt-1 text-[14px] text-muted">
          One quiet checklist for semester deliverables across faculty and lab assistants.
        </p>
      </div>

      {/* Quick Add Bar */}
      <form
        onSubmit={addTask}
        className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-center"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a semester task..."
          className="flex-1 rounded-md bg-transparent px-2.5 py-1.5 text-[14px] text-ink placeholder:text-muted focus:outline-none"
        />
        <select
          value={ownerId}
          onChange={(e) => setOwnerId(e.target.value)}
          className="rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink"
          aria-label="Task owner"
        >
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name.replace("Prof. (Dr.) ", "Dr. ")}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink"
          aria-label="Due date"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-navy-900 dark:bg-teal-700 px-3.5 py-1.5 text-[13px] font-medium text-white hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      {/* Open Tasks */}
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {loading ? (
          <div className="px-6 py-12 text-center text-[14px] text-muted">Loading tasks...</div>
        ) : openTasks.length === 0 ? (
          <div className="px-6 py-12 text-center text-[14px] text-muted">All caught up.</div>
        ) : (
          <div className="divide-y divide-line">
            {openTasks.map((t) => {
              const diff = daysFromNow(t.dueDate);
              const late = diff < 0;
              return (
                <div
                  key={t.id}
                  className="group flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-canvas/50"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      onClick={() => toggleDone(t)}
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-canvas transition-colors hover:border-teal-700"
                      aria-label={`Mark ${t.title} done`}
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-ink">{t.title}</div>
                      <div className="mt-0.5 text-[12px] text-muted tabular-nums">
                        {t.owner.name.replace("Prof. (Dr.) ", "Dr. ")} ·{" "}
                        <span className={late ? "font-medium text-[#B91C1C] dark:text-[#FCA5A5]" : ""}>
                          {formatShortDate(t.dueDate)}
                          {late ? ` (${Math.abs(diff)}d overdue)` : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteTask(t.id)}
                    className="rounded p-1.5 text-muted opacity-0 transition-opacity hover:text-[#B91C1C] group-hover:opacity-100"
                    aria-label={`Delete ${t.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Completed Tasks */}
      {doneTasks.length > 0 && (
        <div>
          <button
            onClick={() => setShowDone((v) => !v)}
            className="text-[13px] font-medium text-muted hover:text-ink tabular-nums"
          >
            {showDone ? "Hide" : "Show"} completed ({doneTasks.length})
          </button>
          {showDone && (
            <div className="mt-2 overflow-hidden rounded-lg border border-line bg-surface divide-y divide-line">
              {doneTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 opacity-70">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => toggleDone(t)}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white"
                      aria-label={`Reopen ${t.title}`}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <span className="truncate text-[14px] text-muted line-through">{t.title}</span>
                  </div>
                  <span className="shrink-0 text-[12px] text-muted">
                    {t.owner.name.replace("Prof. (Dr.) ", "Dr. ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
