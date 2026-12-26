"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, CheckCircle2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { StatusPill, assetStatusLabel } from "@/components/StatusPill";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { daysFromNow, formatDate } from "@/lib/utils";

interface OperationsPayload {
  outcomes: Array<{
    id: string;
    type: string;
    title: string;
    organization: string;
    domain: string;
    status: string;
    valueLabel: string;
    proofUrl: string;
    verified: boolean;
    guideName: string;
    student: { id: string; name: string; year: string; rollNo: string };
  }>;
  assets: Array<{
    id: string;
    room: string;
    assetTag: string;
    name: string;
    category: string;
    status: string;
    amcExpiry: string | null;
    budgetCost: number;
    ticketNote: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    summary: string;
    createdAt: string;
  }>;
}

function OperationsContent() {
  const searchParams = useSearchParams();
  const { activeUser, openStudentDrawer, showToast } = useApp();
  const [tab, setTab] = useState<"outcomes" | "labs" | "audit">(
    (searchParams.get("tab") as "outcomes" | "labs" | "audit") ?? "outcomes"
  );
  const [data, setData] = useState<OperationsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/operations", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleOutcomeVerified(id: string, verified: boolean) {
    const res = await fetch(`/api/outcomes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verified, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    if (res.ok) {
      showToast(verified ? "Outcome proof marked verified" : "Marked pending proof");
      await load();
    }
  }

  async function updateAssetStatus(id: string, status: "WORKING" | "UNDER_REPAIR" | "ATTENTION") {
    const res = await fetch(`/api/assets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, actorName: activeUser?.name, actorRole: activeUser?.role }),
    });
    if (res.ok) {
      showToast(`Asset status updated to ${assetStatusLabel(status)}`);
      await load();
    }
  }

  const totalAssetValue =
    data?.assets.reduce((acc, a) => acc + (a.budgetCost || 0), 0) ?? 0;

  const opsGraph = React.useMemo<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() => {
    if (!data) return { nodes: [], edges: [] };
    const nodes: GraphNode[] = [
      { id: "hub-ops", label: "Outcomes & Labs", count: data.outcomes.length + data.assets.length, group: "hub", meta: `${data.outcomes.length} outcomes · ${data.assets.length} lab assets` },
    ];
    const edges: GraphEdge[] = [];
    const byOutcomeType = new Map<string, { total: number; unverified: number }>();
    for (const o of data.outcomes) {
      const p = byOutcomeType.get(o.type) ?? { total: 0, unverified: 0 };
      p.total += 1;
      if (!o.verified) p.unverified += 1;
      byOutcomeType.set(o.type, p);
    }
    for (const [type, info] of byOutcomeType.entries()) {
      nodes.push({
        id: `otype-${type}`,
        label: type.replace("_", " "),
        count: info.total,
        group: info.unverified > 0 ? "status" : "outcome",
        meta: `${info.total - info.unverified}/${info.total} proof-verified`,
      });
      edges.push({ source: "hub-ops", target: `otype-${type}`, weight: info.total, tone: info.unverified > 0 ? "alert" : "accent" });
    }
    const byRoom = new Map<string, { total: number; issues: number }>();
    for (const a of data.assets) {
      const p = byRoom.get(a.room) ?? { total: 0, issues: 0 };
      p.total += 1;
      if (a.status !== "WORKING") p.issues += 1;
      byRoom.set(a.room, p);
    }
    for (const [room, info] of byRoom.entries()) {
      nodes.push({
        id: `room-${room}`,
        label: room,
        count: info.total,
        group: info.issues > 0 ? "risk" : "room",
        meta: info.issues > 0 ? `${info.issues} ticket / attention` : "All healthy",
      });
      edges.push({ source: "hub-ops", target: `room-${room}`, weight: info.total, tone: info.issues > 0 ? "alert" : "default" });
    }
    return { nodes, edges };
  }, [data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          Outcomes, labs &amp; audit trail
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          NBA Criterion 4 outcome proofs (projects, internships, placements), Lab-320/321/322 assets, and immutable action history.
        </p>
      </div>

      <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-[13px]">
        {[
          { key: "outcomes" as const, label: "Projects, internships & placements" },
          { key: "labs" as const, label: "Labs, GPUs & AMC alerts" },
          { key: "audit" as const, label: "Immutable audit log" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded px-3.5 py-1.5 font-medium transition-colors ${
              tab === t.key ? "bg-navy-900 text-white" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center text-[14px] text-muted">
          Loading department records...
        </div>
      ) : tab === "outcomes" ? (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5 text-[13px]">
            <span className="font-semibold text-ink">
              Outcome proof vault{" "}
              <span className="font-normal text-muted tabular-nums">
                ({data.outcomes.filter((o) => o.verified).length}/{data.outcomes.length} proof-verified)
              </span>
            </span>
            <span className="text-muted">Only proof-verified rows count toward NBA Criterion 4 exports.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-canvas/70 text-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Student</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 font-medium">Title / role &amp; org</th>
                  <th className="px-3 py-2.5 font-medium">Metric</th>
                  <th className="px-3 py-2.5 font-medium">Proof</th>
                  <th className="px-5 py-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.outcomes.map((o) => (
                  <tr key={o.id} className="hover:bg-canvas/45">
                    <td className="px-5 py-3">
                      <button
                        onClick={() => openStudentDrawer(o.student.id)}
                        className="text-left font-medium text-ink hover:text-teal-700 hover:underline"
                      >
                        {o.student.name}
                      </button>
                      <div className="text-[12px] text-muted tabular-nums">
                        {o.student.year} · {o.student.rollNo}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      {o.type.replace("_", " ")}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink">{o.title}</div>
                      <div className="text-[12px] text-muted">{o.organization} · {o.domain}</div>
                    </td>
                    <td className="px-3 py-3 text-ink tabular-nums whitespace-nowrap">{o.valueLabel || "—"}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {o.proofUrl ? (
                        <a
                          href={o.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                        >
                          Open <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-[#B91C1C]">Missing</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => toggleOutcomeVerified(o.id, !o.verified)}
                        className="inline-flex items-center gap-1"
                        title="Toggle proof verification"
                      >
                        <StatusPill
                          label={o.verified ? "Verified" : "Pending proof"}
                          tone={o.verified ? "green" : "amber"}
                        />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "labs" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Registered asset value (demo)</div>
              <div className="mt-1 text-[22px] font-bold text-ink tabular-nums">
                ₹{(totalAssetValue / 100000).toFixed(2)} Lakh
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">Assets needing attention</div>
              <div className="mt-1 text-[22px] font-bold text-[#B91C1C] dark:text-[#FCA5A5] tabular-nums">
                {data.assets.filter((a) => a.status !== "WORKING").length}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="text-[12px] text-muted">AMC / license due (&le;35 days)</div>
              <div className="mt-1 text-[22px] font-bold text-[#92400E] dark:text-[#FCD34D] tabular-nums">
                {data.assets.filter((a) => a.amcExpiry && daysFromNow(a.amcExpiry) <= 35).length}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line bg-canvas/70 text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Room &amp; tag</th>
                    <th className="px-3 py-2.5 font-medium">Asset / license</th>
                    <th className="px-3 py-2.5 font-medium">AMC / renewal</th>
                    <th className="px-3 py-2.5 font-medium">Ticket / notes</th>
                    <th className="px-5 py-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.assets.map((a) => {
                    const diff = a.amcExpiry ? daysFromNow(a.amcExpiry) : null;
                    return (
                      <tr key={a.id} className="hover:bg-canvas/45">
                        <td className="px-5 py-3 whitespace-nowrap">
                          <div className="font-medium text-ink">{a.room}</div>
                          <div className="text-[12px] text-muted tabular-nums">{a.assetTag}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-ink">{a.name}</div>
                          <div className="text-[12px] text-muted">{a.category}</div>
                        </td>
                        <td className={`px-3 py-3 whitespace-nowrap tabular-nums ${diff !== null && diff <= 35 ? "font-semibold text-[#92400E] dark:text-[#FCD34D]" : "text-muted"}`}>
                          {a.amcExpiry ? `${formatDate(a.amcExpiry)} (${diff}d)` : "—"}
                        </td>
                        <td className="px-3 py-3 text-muted max-w-[260px]">{a.ticketNote}</td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <select
                            value={a.status}
                            onChange={(e) =>
                              updateAssetStatus(
                                a.id,
                                e.target.value as "WORKING" | "UNDER_REPAIR" | "ATTENTION"
                              )
                            }
                            aria-label={`Status for ${a.assetTag}`}
                            className={`rounded border px-2.5 py-1 text-[12px] font-medium whitespace-nowrap focus:outline-none ${
                              a.status === "WORKING"
                                ? "border-[#BBF7D0] bg-[#ECFDF3] text-[#166534] dark:border-[#166534] dark:bg-[#052E1A] dark:text-[#86EFAC]"
                                : a.status === "UNDER_REPAIR"
                                ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#991B1B] dark:bg-[#331012] dark:text-[#FCA5A5]"
                                : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] dark:border-[#854D0E] dark:bg-[#2F1E04] dark:text-[#FCD34D]"
                            }`}
                          >
                            <option value="WORKING">Working</option>
                            <option value="ATTENTION">Attention</option>
                            <option value="UNDER_REPAIR">Under repair</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line px-5 py-3.5 text-[13px] font-semibold text-ink">
            <CheckCircle2 className="h-4 w-4 text-teal-700" />
            Append-only audit trail (latest 40 actions)
          </div>
          <div className="divide-y divide-line">
            {data.auditLogs.map((l) => (
              <div key={l.id} className="flex flex-col gap-1 px-5 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-medium text-ink">{l.summary}</span>
                  <div className="text-[12px] text-muted">
                    {l.actorName} ({l.actorRole}) · {l.action} · {l.entityType}
                  </div>
                </div>
                <span className="shrink-0 text-[12px] text-muted tabular-nums">
                  {formatDate(l.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {data && (
        <KnowledgeGraph
          title="Outcomes & infrastructure map"
          subtitle="Tracks proof completeness per NBA outcome type and maintenance health across AIML rooms. Click any node to switch tab."
          nodes={opsGraph.nodes}
          edges={opsGraph.edges}
          height={320}
          onNodeClick={(n) => {
            if (n.id.startsWith("otype-")) setTab("outcomes");
            if (n.id.startsWith("room-")) setTab("labs");
          }}
        />
      )}
    </div>
  );
}

export default function OperationsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[14px] text-muted">Loading operations...</div>}>
      <OperationsContent />
    </Suspense>
  );
}
