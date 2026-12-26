"use client";

import React, { useEffect, useState } from "react";
import { Lock, Save } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { parseLevelOptions } from "@/lib/scoring";

interface EditableRule {
  id: string;
  category: string;
  subType: string;
  basePoints: number;
  semesterCap: number;
  levelOptions: string;
  proofRequired: string;
  isActive: boolean;
}

export default function RubricPage() {
  const { activeUser, refreshBootstrap, showToast } = useApp();
  const [rules, setRules] = useState<EditableRule[]>([]);
  const [policy, setPolicy] = useState({
    academicWeightPct: 60,
    attendanceThreshold: 75,
    cgpaQuadrantThreshold: 7.5,
    activityQuadrantThreshold: 20,
    targetFullPointsPerTerm: 50,
    targetFE: 20,
    targetSE: 35,
    targetTE: 50,
    targetBE: 55,
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const isHod = activeUser?.role === "HOD";

  const rubricGraph = React.useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    const activeCount = rules.filter((r) => r.isActive).length;
    const nodes: GraphNode[] = [
      { id: "hub-rubric", label: "Rubric Framework", count: activeCount, group: "hub", meta: `${rules.length} active broad rule weights` },
    ];
    const edges: GraphEdge[] = [];
    const seenCat = new Map<string, { capSum: number; ruleCount: number }>();
    for (const r of rules) {
      const prev = seenCat.get(r.category) ?? { capSum: 0, ruleCount: 0 };
      prev.capSum += r.isActive ? r.semesterCap : 0;
      prev.ruleCount += 1;
      seenCat.set(r.category, prev);
    }
    const catKeys = Array.from(seenCat.keys());
    for (let i = 0; i < catKeys.length; i++) {
      const cat = catKeys[i];
      const info = seenCat.get(cat)!;
      nodes.push({
        id: `rcat-${cat}`,
        label: cat,
        count: info.capSum,
        group: "category",
        meta: `${info.ruleCount} rule(s) · Combined sem cap: ${info.capSum} pts`,
      });
      edges.push({ source: "hub-rubric", target: `rcat-${cat}`, weight: Math.max(1, Math.round(info.capSum / 12)), tone: "accent" });
      if (catKeys.length > 2) {
        edges.push({ source: `rcat-${cat}`, target: `rcat-${catKeys[(i + 1) % catKeys.length]}`, weight: 1 });
      }
    }
    return { nodes, edges };
  }, [rules]);

  async function load() {
    const res = await fetch("/api/rubric", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setRules(json.rules ?? []);
      if (json.settings) setPolicy(json.settings);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveRule(r: EditableRule) {
    setSavingId(r.id);
    try {
      const res = await fetch(`/api/rubric/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          basePoints: Number(r.basePoints),
          semesterCap: Number(r.semesterCap),
          isActive: r.isActive,
          proofRequired: r.proofRequired,
          actorName: activeUser?.name,
          actorRole: activeUser?.role,
        }),
      });
      if (res.ok) {
        showToast(`Updated "${r.subType}" — scores recalculated live`);
        await refreshBootstrap();
      } else {
        const err = await res.json();
        showToast(err.error ?? "Update blocked");
      }
    } finally {
      setSavingId(null);
    }
  }

  async function savePolicy() {
    setSavingPolicy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: policy,
          actorName: activeUser?.name,
          actorRole: activeUser?.role,
        }),
      });
      if (res.ok) {
        showToast("Scoring policy thresholds saved");
        await refreshBootstrap();
      } else {
        const err = await res.json();
        showToast(err.error ?? "Update blocked");
      }
    } finally {
      setSavingPolicy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          Weightage rubric &amp; policy settings
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Adjust base points, per-semester anti-inflation caps, and holistic index thresholds. Changes apply immediately and are logged in the audit trail.
        </p>
      </div>

      {!isHod && (
        <div className="flex items-center gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] dark:border-[#854D0E] dark:bg-[#2F1E04] px-4 py-3 text-[13px] text-[#92400E] dark:text-[#FCD34D]">
          <Lock className="h-4 w-4 shrink-0" />
          Read-only view: switch to <strong>Prof. (Dr.) Joanne Gomes (HOD)</strong> in the top bar to edit weights and thresholds.
        </div>
      )}

      {/* Global Scoring Policy */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">Holistic index &amp; alert thresholds</h2>
            <p className="text-[13px] text-muted">Zero hardcoded numbers — configure exact SFIT AIML benchmarks</p>
          </div>
          <button
            disabled={!isHod || savingPolicy}
            onClick={savePolicy}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save thresholds
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 text-[13px]">
          <label className="block">
            <span className="text-muted">FE Target pts / term</span>
            <input
              type="number"
              disabled={!isHod}
              min={5}
              max={150}
              value={policy.targetFE}
              onChange={(e) => setPolicy((p) => ({ ...p, targetFE: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="text-muted">SE Target pts / term</span>
            <input
              type="number"
              disabled={!isHod}
              min={5}
              max={150}
              value={policy.targetSE}
              onChange={(e) => setPolicy((p) => ({ ...p, targetSE: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="text-muted">TE Target pts / term</span>
            <input
              type="number"
              disabled={!isHod}
              min={5}
              max={150}
              value={policy.targetTE}
              onChange={(e) => setPolicy((p) => ({ ...p, targetTE: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="text-muted">BE Target pts / term</span>
            <input
              type="number"
              disabled={!isHod}
              min={5}
              max={150}
              value={policy.targetBE}
              onChange={(e) => setPolicy((p) => ({ ...p, targetBE: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-[13px]">
          <label className="block">
            <span className="text-muted">Academic blend (%)</span>
            <input
              type="number"
              disabled={!isHod}
              min={0}
              max={100}
              value={policy.academicWeightPct}
              onChange={(e) => setPolicy((p) => ({ ...p, academicWeightPct: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
            <span className="mt-0.5 block text-[11px] text-muted">
              Activity gets {100 - policy.academicWeightPct}%
            </span>
          </label>
          <label className="block">
            <span className="text-muted">Quadrant CGPA cutoff</span>
            <input
              type="number"
              step="0.1"
              disabled={!isHod}
              min={4}
              max={10}
              value={policy.cgpaQuadrantThreshold}
              onChange={(e) => setPolicy((p) => ({ ...p, cgpaQuadrantThreshold: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="text-muted">Quadrant activity cutoff</span>
            <input
              type="number"
              disabled={!isHod}
              min={1}
              max={100}
              value={policy.activityQuadrantThreshold}
              onChange={(e) => setPolicy((p) => ({ ...p, activityQuadrantThreshold: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="text-muted">Attendance defaulter (%)</span>
            <input
              type="number"
              disabled={!isHod}
              min={50}
              max={95}
              value={policy.attendanceThreshold}
              onChange={(e) => setPolicy((p) => ({ ...p, attendanceThreshold: Number(e.target.value) }))}
              className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 font-medium text-ink tabular-nums disabled:opacity-60"
            />
          </label>
        </div>
      </section>

      {/* Rubric Table */}
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="border-b border-line px-5 py-3.5">
          <h2 className="text-[16px] font-semibold text-ink">Category weightage &amp; semester caps</h2>
          <p className="text-[13px] text-muted">
            Formula per student: sum of <code>base × level multiplier</code>, capped per activity type per semester to prevent webinar inflation.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-canvas/70 text-muted">
              <tr>
                <th className="px-5 py-2.5 font-medium">Category &amp; activity type</th>
                <th className="px-3 py-2.5 font-medium">Level multipliers</th>
                <th className="px-3 py-2.5 font-medium">Base pts</th>
                <th className="px-3 py-2.5 font-medium">Sem cap</th>
                <th className="px-3 py-2.5 font-medium">Active</th>
                <th className="px-5 py-2.5 font-medium text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rules.map((r, idx) => {
                const levels = parseLevelOptions(r.levelOptions);
                return (
                  <tr key={r.id} className={!r.isActive ? "opacity-55" : ""}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-ink">{r.subType}</div>
                      <div className="text-[12px] text-muted">{r.category} · Proof: {r.proofRequired}</div>
                    </td>
                    <td className="px-3 py-3 text-[12px] text-muted tabular-nums">
                      {levels.map((l) => `${l.label} (${l.multiplier}x)`).join(" · ")}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        disabled={!isHod}
                        value={r.basePoints}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, basePoints: Number(e.target.value) };
                          setRules(next);
                        }}
                        className="w-20 rounded border border-line bg-canvas px-2 py-1 font-medium text-ink tabular-nums disabled:opacity-60"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        disabled={!isHod}
                        value={r.semesterCap}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, semesterCap: Number(e.target.value) };
                          setRules(next);
                        }}
                        className="w-20 rounded border border-line bg-canvas px-2 py-1 font-medium text-ink tabular-nums disabled:opacity-60"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        disabled={!isHod}
                        checked={r.isActive}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, isActive: e.target.checked };
                          setRules(next);
                        }}
                        className="h-4 w-4 accent-teal-700"
                      />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        disabled={!isHod || savingId === r.id}
                        onClick={() => saveRule(r)}
                        className="rounded-md bg-teal-700 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-teal-600 disabled:opacity-40"
                      >
                        {savingId === r.id ? "Saving..." : "Apply"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {/* Live Weightage Map */}
      <KnowledgeGraph
        title="Rubric weightage & cap hierarchy"
        subtitle="Category nodes display combined semester cap; rule nodes show base points (dashed = paused). Edits below reshape this graph live."
        nodes={rubricGraph.nodes}
        edges={rubricGraph.edges}
        height={350}
      />
    </div>
  );
}
