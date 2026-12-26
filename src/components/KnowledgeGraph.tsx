"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Search, Sparkles } from "lucide-react";
import { useApp } from "./AppContext";

export interface GraphNode {
  id: string;
  label: string;
  count: number; // Displayed directly as numbered frequency badge / inside node
  group: string; // hub | cohort | category | domain | status | faculty | student | room | outcome | rule | risk
  meta?: string; // Subtitle shown in hover inspector
  href?: string;
  studentId?: string;
  color?: string;
  dashed?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight?: number; // Scales edge stroke width
  tone?: "default" | "alert" | "accent";
  label?: string;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fx?: number | null;
  fy?: number | null;
}

const GROUP_COLORS_DARK: Record<string, string> = {
  hub: "#14B8A6",
  cohort: "#38BDF8",
  category: "#2DD4BF",
  domain: "#818CF8",
  status: "#FBBF24",
  faculty: "#60A5FA",
  student: "#34D399",
  room: "#A78BFA",
  outcome: "#4ADE80",
  rule: "#22D3EE",
  risk: "#F87171",
};

const GROUP_COLORS_LIGHT: Record<string, string> = {
  hub: "#0F766E",
  cohort: "#0284C7",
  category: "#0D9488",
  domain: "#4F46E5",
  status: "#D97706",
  faculty: "#1D4ED8",
  student: "#059669",
  room: "#7C3AED",
  outcome: "#15803D",
  rule: "#0E7490",
  risk: "#DC2626",
};

function computeRadius(node: GraphNode, maxCount: number): number {
  if (node.group === "hub") return 34;
  const ratio = Math.sqrt(Math.max(0, node.count) / Math.max(1, maxCount));
  return 14 + ratio * 16;
}

export function KnowledgeGraph({
  title,
  subtitle,
  nodes,
  edges,
  height = 430,
  onNodeClick,
  showSearch = true,
  legendGroups,
}: {
  title?: string;
  subtitle?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  height?: number;
  onNodeClick?: (node: GraphNode) => void;
  showSearch?: boolean;
  legendGroups?: Array<{ key: string; label: string }>;
}) {
  const { theme } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<{
    nodes: SimNode[];
    edges: GraphEdge[];
    alpha: number;
    zoom: number;
    panX: number;
    panY: number;
    hoverId: string | null;
    dragId: string | null;
    isPanning: boolean;
    lastX: number;
    lastY: number;
    dragMoved: boolean;
    width: number;
    height: number;
  }>({
    nodes: [],
    edges: [],
    alpha: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    hoverId: null,
    dragId: null,
    isPanning: false,
    lastX: 0,
    lastY: 0,
    dragMoved: false,
    width: 800,
    height,
  });

  const [hovered, setHovered] = useState<GraphNode | null>(null);
  const [query, setQuery] = useState("");
  const [hiddenGroups, setHiddenGroups] = useState<Set<string>>(new Set());
  const [reheatTick, setReheatTick] = useState(0);

  const visibleData = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeNodes = nodes.filter((n) => {
      if (hiddenGroups.has(n.group)) return false;
      if (q && n.group !== "hub" && !n.label.toLowerCase().includes(q) && !(n.meta ?? "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    const ids = new Set(activeNodes.map((n) => n.id));
    const activeEdges = edges.filter((e) => ids.has(e.source) && ids.has(e.target));
    return { activeNodes, activeEdges };
  }, [nodes, edges, query, hiddenGroups]);

  const groupsPresent = useMemo(() => {
    if (legendGroups) return legendGroups;
    const seen = Array.from(new Set(nodes.map((n) => n.group)));
    const labelMap: Record<string, string> = {
      hub: "Core hub",
      cohort: "Cohorts",
      category: "Categories",
      domain: "AI domains",
      status: "Statuses",
      faculty: "Faculty / staff",
      student: "Students",
      room: "Rooms / labs",
      outcome: "Outcomes",
      rule: "Rubric rules",
      risk: "Alerts / risks",
    };
    return seen.map((k) => ({ key: k, label: labelMap[k] ?? k }));
  }, [nodes, legendGroups]);

  // Seed / update simulation positions smoothly when data changes
  useEffect(() => {
    const st = simRef.current;
    const prevMap = new Map(st.nodes.map((n) => [n.id, n]));
    const maxCount = Math.max(1, ...visibleData.activeNodes.map((n) => n.count));
    const cx = st.width / 2;
    const cy = st.height / 2;

    const total = visibleData.activeNodes.length;
    st.nodes = visibleData.activeNodes.map((n, idx) => {
      const prev = prevMap.get(n.id);
      const radius = computeRadius(n, maxCount);
      if (prev) {
        return { ...n, x: prev.x, y: prev.y, vx: prev.vx * 0.4, vy: prev.vy * 0.4, radius };
      }
      if (n.group === "hub") {
        return { ...n, x: cx, y: cy, vx: 0, vy: 0, radius };
      }
      const angle = (idx / Math.max(1, total - 1)) * Math.PI * 2;
      const distX = (n.group === "category" || n.group === "cohort" || n.group === "status" ? 135 : 195);
      const distY = (n.group === "category" || n.group === "cohort" || n.group === "status" ? 78 : 112);
      return {
        ...n,
        x: cx + Math.cos(angle) * Math.min(distX, st.width * 0.38) + (Math.random() - 0.5) * 16,
        y: cy + Math.sin(angle) * Math.min(distY, st.height * 0.32) + (Math.random() - 0.5) * 14,
        vx: 0,
        vy: 0,
        radius,
      };
    });
    st.edges = visibleData.activeEdges;
    st.alpha = 1;
  }, [visibleData, reheatTick]);

  // Main physics + canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const dark = theme === "dark";
    const palette = dark ? GROUP_COLORS_DARK : GROUP_COLORS_LIGHT;

    function resize() {
      if (!canvas || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.round(rect.width));
      const h = height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      simRef.current.width = w;
      simRef.current.height = h;
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;

    function tick() {
      const st = simRef.current;
      const { nodes: ns, edges: es, width: w, height: h } = st;
      const byId = new Map(ns.map((n) => [n.id, n]));

      // Force simulation step
      if (st.alpha > 0.008) {
        const cx = w / 2;
        const cy = h / 2;
        const step = reducedMotion ? 0.9 : st.alpha;
        const repulsion = ns.length > 45 ? 1900 : 2800;

        // Pairwise repulsion
        for (let i = 0; i < ns.length; i++) {
          const a = ns[i];
          for (let j = i + 1; j < ns.length; j++) {
            const b = ns[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let d2 = dx * dx + dy * dy;
            if (d2 < 1) {
              dx = (Math.random() - 0.5) * 2;
              dy = (Math.random() - 0.5) * 2;
              d2 = 4;
            }
            const dist = Math.sqrt(d2);
            const minGap = a.radius + b.radius + 26;
            const force = (repulsion / d2) * step + (dist < minGap ? (minGap - dist) * 0.25 : 0);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (a.fx == null) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (b.fx == null) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }

        // Spring attraction along edges (slightly tighter vertically so wide cards fit comfortably)
        const compact = h < 440;
        for (const e of es) {
          const a = byId.get(e.source);
          const b = byId.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
          const ideal = (a.group === "hub" || b.group === "hub" ? (compact ? 102 : 128) : (compact ? 78 : 96)) + (a.radius + b.radius) * 0.35;
          const f = (dist - ideal) * 0.05 * step;
          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;
          if (a.fx == null) {
            a.vx += fx;
            a.vy += fy;
          }
          if (b.fx == null) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }

        // Elliptical center gravity + velocity integration + soft boundary padding (keeps labels inside canvas!)
        const padX = 68;
        const padTop = 36;
        const padBottom = 38;
        const gravYMult = compact ? 2.4 : 1.35;
        for (const n of ns) {
          if (n.fx != null && n.fy != null) {
            n.x = n.fx;
            n.y = n.fy;
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          const grav = n.group === "hub" ? 0.08 : 0.015;
          n.vx += (cx - n.x) * grav * step;
          n.vy += (cy - n.y) * grav * gravYMult * step;
          n.vx *= 0.80;
          n.vy *= 0.80;
          n.x += n.vx;
          n.y += n.vy;

          const minX = n.radius + padX;
          const maxX = w - n.radius - padX;
          const minY = n.radius + padTop;
          const maxY = h - n.radius - padBottom;
          if (n.x < minX) { n.x = minX; n.vx *= -0.25; }
          if (n.x > maxX) { n.x = maxX; n.vx *= -0.25; }
          if (n.y < minY) { n.y = minY; n.vy *= -0.25; }
          if (n.y > maxY) { n.y = maxY; n.vy *= -0.25; }
        }

        st.alpha *= reducedMotion ? 0.5 : 0.986;
      }

      // Build hover neighbor set
      const neighborSet = new Set<string>();
      if (st.hoverId) {
        neighborSet.add(st.hoverId);
        for (const e of es) {
          if (e.source === st.hoverId) neighborSet.add(e.target);
          if (e.target === st.hoverId) neighborSet.add(e.source);
        }
      }

      // Render backdrop
      ctx!.save();
      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = dark ? "#0B131E" : "#F8FAFC";
      ctx!.fillRect(0, 0, w, h);

      // Subtle Obsidian dot grid
      const dotGap = 28 * st.zoom;
      if (dotGap >= 14) {
        ctx!.fillStyle = dark ? "rgba(148,163,184,0.12)" : "rgba(16,42,67,0.06)";
        const offX = ((st.panX % dotGap) + dotGap) % dotGap;
        const offY = ((st.panY % dotGap) + dotGap) % dotGap;
        for (let gx = offX; gx < w; gx += dotGap) {
          for (let gy = offY; gy < h; gy += dotGap) {
            ctx!.fillRect(gx, gy, 1.5, 1.5);
          }
        }
      }

      ctx!.translate(st.panX, st.panY);
      ctx!.scale(st.zoom, st.zoom);

      // Draw edges
      for (const e of es) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        const isConnected = st.hoverId ? e.source === st.hoverId || e.target === st.hoverId : false;
        const dim = st.hoverId && !isConnected;
        const widthPx = Math.min(4.2, 1 + Math.sqrt(Math.max(1, e.weight ?? 1)) * 0.45);

        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(b.x, b.y);
        if (e.tone === "alert") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(248,113,113,0.10)" : "rgba(220,38,38,0.08)"
            : isConnected
            ? dark ? "#F87171" : "#DC2626"
            : dark ? "rgba(248,113,113,0.52)" : "rgba(220,38,38,0.42)";
        } else if (isConnected || e.tone === "accent") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(20,184,166,0.10)" : "rgba(15,118,110,0.08)"
            : dark ? "rgba(45,212,191,0.85)" : "rgba(15,118,110,0.72)";
        } else {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(148,163,184,0.07)" : "rgba(100,116,139,0.07)"
            : dark ? "rgba(148,163,184,0.28)" : "rgba(100,116,139,0.26)";
        }
        ctx!.lineWidth = isConnected ? widthPx + 0.8 : widthPx;
        ctx!.stroke();
      }

      // Draw nodes
      for (const n of ns) {
        const isHovered = st.hoverId === n.id;
        const dim = st.hoverId ? !neighborSet.has(n.id) : false;
        const baseColor = n.color ?? palette[n.group] ?? "#14B8A6";

        ctx!.save();
        ctx!.globalAlpha = dim ? 0.2 : 1;

        // Soft Obsidian glow on hub / hovered node
        if (isHovered || n.group === "hub") {
          ctx!.shadowColor = baseColor;
          ctx!.shadowBlur = isHovered ? 24 : dark ? 18 : 8;
        }

        // Outer ring
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.radius + (isHovered ? 3 : 0), 0, Math.PI * 2);
        ctx!.fillStyle = dark ? "#111C2B" : "#FFFFFF";
        ctx!.fill();
        ctx!.lineWidth = isHovered ? 3 : n.group === "hub" ? 3 : 2;
        if (n.dashed) ctx!.setLineDash([4, 3]);
        ctx!.strokeStyle = baseColor;
        ctx!.stroke();
        ctx!.setLineDash([]);

        // Tinted inner circle
        ctx!.shadowBlur = 0;
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, Math.max(4, n.radius - 3.5), 0, Math.PI * 2);
        ctx!.fillStyle = baseColor;
        ctx!.globalAlpha = dim ? 0.12 : n.group === "hub" ? 0.94 : dark ? 0.24 : 0.16;
        ctx!.fill();

        // Numbered frequency value inside node!
        ctx!.globalAlpha = dim ? 0.25 : 1;
        const countText = Number.isInteger(n.count) ? String(n.count) : n.count.toFixed(1);
        const fontSize = n.group === "hub" ? 13 : n.radius >= 22 ? 12 : 10.5;
        ctx!.font = `700 ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
        ctx!.textAlign = "center";
        ctx!.textBaseline = "middle";
        ctx!.fillStyle = n.group === "hub" ? "#FFFFFF" : dark ? "#F1F5F9" : "#102A43";
        ctx!.fillText(countText, n.x, n.y + 0.5);

        // Node label below circle
        const labelFont = n.group === "hub" ? 12.5 : isHovered ? 12 : 11;
        ctx!.font = `${n.group === "hub" || isHovered ? "600" : "500"} ${labelFont}px ${getComputedStyle(document.body).fontFamily}`;
        const shortLabel = n.label.length > 26 && !isHovered ? `${n.label.slice(0, 24)}…` : n.label;
        ctx!.fillStyle = dark ? "#E2E8F0" : "#102A43";
        ctx!.fillText(shortLabel, n.x, n.y + n.radius + 13);

        ctx!.restore();
      }

      ctx!.restore();
      rafId = requestAnimationFrame(tick);
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = simRef.current;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.min(2.6, Math.max(0.45, st.zoom * factor));
      const scale = nextZoom / st.zoom;
      st.panX = mx - (mx - st.panX) * scale;
      st.panY = my - (my - st.panY) * scale;
      st.zoom = nextZoom;
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("wheel", onWheel);
      ro.disconnect();
    };
  }, [theme, height]);

  function toWorld(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const st = simRef.current;
    return {
      x: (clientX - rect.left - st.panX) / st.zoom,
      y: (clientY - rect.top - st.panY) / st.zoom,
    };
  }

  function findNodeAt(wx: number, wy: number): SimNode | null {
    const ns = simRef.current.nodes;
    for (let i = ns.length - 1; i >= 0; i--) {
      const n = ns[i];
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= (n.radius + 5) * (n.radius + 5)) return n;
    }
    return null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toWorld(e.clientX, e.clientY);
    const hit = findNodeAt(x, y);
    const st = simRef.current;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.dragMoved = false;
    if (hit) {
      st.dragId = hit.id;
      hit.fx = hit.x;
      hit.fy = hit.y;
      st.alpha = Math.max(st.alpha, 0.35);
    } else {
      st.isPanning = true;
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = simRef.current;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) st.dragMoved = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    if (st.dragId) {
      const n = st.nodes.find((item) => item.id === st.dragId);
      if (n) {
        const w = toWorld(e.clientX, e.clientY);
        n.fx = w.x;
        n.fy = w.y;
        n.x = w.x;
        n.y = w.y;
        st.alpha = Math.max(st.alpha, 0.25);
      }
      return;
    }

    if (st.isPanning) {
      st.panX += dx;
      st.panY += dy;
      return;
    }

    const { x, y } = toWorld(e.clientX, e.clientY);
    const hit = findNodeAt(x, y);
    st.hoverId = hit?.id ?? null;
    setHovered(hit ? { id: hit.id, label: hit.label, count: hit.count, group: hit.group, meta: hit.meta, href: hit.href, studentId: hit.studentId } : null);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit ? "pointer" : "grab";
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = simRef.current;
    if (st.dragId) {
      const n = st.nodes.find((item) => item.id === st.dragId);
      if (n) {
        n.fx = null;
        n.fy = null;
        if (!st.dragMoved && onNodeClick) {
          onNodeClick({
            id: n.id,
            label: n.label,
            count: n.count,
            group: n.group,
            meta: n.meta,
            href: n.href,
            studentId: n.studentId,
          });
        }
      }
    }
    st.dragId = null;
    st.isPanning = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  function resetView() {
    simRef.current.zoom = 1;
    simRef.current.panX = 0;
    simRef.current.panY = 0;
    setReheatTick((t) => t + 1);
  }

  function zoomBy(factor: number) {
    const st = simRef.current;
    const cx = st.width / 2;
    const cy = st.height / 2;
    const nextZoom = Math.min(2.6, Math.max(0.45, st.zoom * factor));
    const scale = nextZoom / st.zoom;
    st.panX = cx - (cx - st.panX) * scale;
    st.panY = cy - (cy - st.panY) * scale;
    st.zoom = nextZoom;
  }

  function toggleGroup(key: string) {
    setHiddenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const palette = theme === "dark" ? GROUP_COLORS_DARK : GROUP_COLORS_LIGHT;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 border-b border-line px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            <Sparkles className="h-4 w-4 text-teal-700" />
            {title ?? "Dynamic knowledge graph"}
          </h2>
          <p className="text-[12px] text-muted tabular-nums">
            {subtitle ?? "Node size & number reflect live entry frequency."} · {visibleData.activeNodes.length} nodes · {visibleData.activeEdges.length} links · Drag, hover, zoom, click
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {showSearch && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Highlight / filter node..."
                className="w-[175px] rounded-md border border-line bg-canvas pl-8 pr-2.5 py-1 text-[12px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
          <div className="inline-flex items-center rounded-md border border-line bg-canvas">
            <button
              onClick={() => zoomBy(1.18)}
              className="p-1.5 text-muted hover:text-ink"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => zoomBy(0.84)}
              className="border-l border-line p-1.5 text-muted hover:text-ink"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={resetView}
              className="border-l border-line p-1.5 text-muted hover:text-ink"
              title="Re-layout & reset view"
              aria-label="Reset graph layout"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Container */}
      <div ref={wrapRef} className="relative w-full overflow-hidden select-none" style={{ height }}>
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            simRef.current.hoverId = null;
            setHovered(null);
          }}
          className="block touch-none"
        />

        {/* Floating Obsidian Hover Readout */}
        {hovered && (
          <div className="pointer-events-none absolute left-4 top-4 max-w-[260px] rounded-md border border-line bg-surface/95 px-3 py-2 text-[12px] shadow-lg backdrop-blur">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: palette[hovered.group] ?? "#14B8A6" }}
              />
              <span className="truncate">{hovered.label}</span>
            </div>
            <div className="mt-1 text-muted tabular-nums">
              Frequency / count: <strong className="text-ink">{hovered.count}</strong>
            </div>
            {hovered.meta && <div className="mt-0.5 text-muted">{hovered.meta}</div>}
          </div>
        )}
      </div>

      {/* Interactive Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-5 py-2.5 text-[12px]">
        {groupsPresent.map((g) => {
          const isHidden = hiddenGroups.has(g.key);
          return (
            <button
              key={g.key}
              onClick={() => toggleGroup(g.key)}
              className={`inline-flex items-center gap-1.5 transition-opacity ${
                isHidden ? "opacity-35 line-through" : "opacity-100"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: palette[g.key] ?? "#14B8A6" }}
              />
              <span className="text-ink font-medium">{g.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
