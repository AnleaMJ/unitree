"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { KnowledgeGraph, type GraphEdge, type GraphNode } from "@/components/KnowledgeGraph";
import { useApp } from "@/components/AppContext";

export default function GlobalGraphPage() {
  const { selectedTermId, openStudentDrawer } = useApp();
  const router = useRouter();
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/graph?termId=${selectedTermId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setNodes(json.nodes ?? []);
        setEdges(json.edges ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTermId]);

  useEffect(() => {
    load();
  }, [load]);

  function handleNodeClick(node: GraphNode) {
    if (node.studentId) {
      openStudentDrawer(node.studentId);
      return;
    }
    if (node.href) {
      router.push(node.href);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          Department knowledge graph
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Obsidian-style live map connecting cohorts, students, AI domains, rubric categories, faculty owners, outcomes, and labs. Toggle legend items to focus on specific clusters.
        </p>
      </div>

      {loading ? (
        <div className="rounded-lg border border-line bg-surface p-16 text-center text-[14px] text-muted">
          Building live department network from database entries...
        </div>
      ) : (
        <KnowledgeGraph
          title="SFIT AIML connected universe"
          subtitle="Click a student node to open the 360° drawer, or click any hub node to jump straight to that module."
          nodes={nodes}
          edges={edges}
          height={610}
          onNodeClick={handleNodeClick}
        />
      )}
    </div>
  );
}
