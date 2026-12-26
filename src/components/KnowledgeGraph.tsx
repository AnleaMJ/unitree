"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Search, Sparkles } from "lucide-react";
import { useApp } from "./AppContext";

export interface GraphNode {
  id: string;
  label: string;
  count: number;
  group: string; // hub | category | cohort | student | faculty | room | outcome | status | risk | domain | rule
  meta?: string;
  href?: string;
  studentId?: string;
  color?: string;
  dashed?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight?: number;
  tone?: "default" | "alert" | "accent";
  label?: string;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  degree: number;
  fx?: number | null;
  fy?: number | null;
}

// Crisp Obsidian-inspired palette (jewel tones against deep obsidian canvas)
const GROUP_COLORS_DARK: Record<string, string> = {
  hub: "#2DD4BF",
  category: "#14B8A6",
  cohort: "#38BDF8",
  student: "#A78BFA",
  faculty: "#60A5FA",
  room: "#C084FC",
  outcome: "#4ADE80",
  status: "#FBBF24",
  risk: "#F87171",
  domain: "#818CF8",
  rule: "#22D3EE",
};

const GROUP_COLORS_LIGHT: Record<string, string> = {
  hub: "#0F766E",
  category: "#0D9488",
  cohort: "#0284C7",
  student: "#7C3AED",
  faculty: "#2563EB",
  room: "#9333EA",
  outcome: "#16A34A",
  status: "#D97706",
  risk: "#DC2626",
  domain: "#4F46E5",
  rule: "#0891B2",
};

// Organic constellation cluster anchors (normalized -1..1 offsets from center)
const CLUSTER_ANCHORS: Record<string, [number, number]> = {
  hub: [0, -0.04],
  category: [0, -0.08], // Biggest central cluster!
  domain: [0.18, -0.34],
  student: [0, 0.04],
  cohort: [-0.34, -0.32],
  outcome: [0.38, -0.28],
  faculty: [-0.66, 0.32], // Separate Professors cluster!
  room: [0.66, 0.32],     // Separate Labs & Rooms cluster!
  status: [0.12, 0.34],
  risk: [-0.14, 0.38],
  rule: [0.06, -0.32],
};

function isMajorGroup(nodeOrGroup: string | GraphNode): boolean {
  if (typeof nodeOrGroup !== "string") {
    if (nodeOrGroup.id.startsWith("hub-")) return true;
    return isMajorGroup(nodeOrGroup.group);
  }
  return nodeOrGroup === "hub" || nodeOrGroup === "category" || nodeOrGroup === "cohort" || nodeOrGroup === "outcome" || nodeOrGroup === "room";
}

function computeRadius(node: GraphNode, maxCount: number, degree: number): number {
  if (node.group === "hub" || node.id.startsWith("hub-")) return 18;
  const freqFactor = Math.sqrt(Math.max(0, node.count) / Math.max(1, maxCount));
  const degFactor = Math.sqrt(Math.max(1, degree)) * 1.45;
  if (node.group === "category") return Math.min(19, 9 + freqFactor * 8 + degFactor * 0.45);
  if (isMajorGroup(node)) return Math.min(15, 7 + freqFactor * 6 + degFactor * 0.35);
  if (node.group === "student") return Math.min(9.5, 3.6 + freqFactor * 4.5 + degFactor * 0.25);
  return Math.min(12, 5 + freqFactor * 5.5);
}

export function KnowledgeGraph({
  title,
  subtitle,
  nodes,
  edges,
  height = 460,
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
    time: number;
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
    time: 0,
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
      category: "Broad categories",
      cohort: "Cohorts",
      domain: "Themes",
      status: "Statuses",
      faculty: "Faculty / staff",
      student: "Students",
      room: "Labs / rooms",
      outcome: "Outcomes",
      rule: "Weight groups",
      risk: "Attention / risk",
    };
    return seen.map((k) => ({ key: k, label: labelMap[k] ?? k }));
  }, [nodes, legendGroups]);

  // Seed organic constellation positions clustered by group
  useEffect(() => {
    const st = simRef.current;
    const prevMap = new Map(st.nodes.map((n) => [n.id, n]));
    const maxCount = Math.max(1, ...visibleData.activeNodes.map((n) => n.count));
    const degMap = new Map<string, number>();
    for (const e of visibleData.activeEdges) {
      degMap.set(e.source, (degMap.get(e.source) ?? 0) + 1);
      degMap.set(e.target, (degMap.get(e.target) ?? 0) + 1);
    }

    const cx = st.width / 2;
    const cy = st.height / 2;
    const spreadX = st.width * 0.44;
    const spreadY = st.height * 0.40;

    st.nodes = visibleData.activeNodes.map((n) => {
      const prev = prevMap.get(n.id);
      const degree = degMap.get(n.id) ?? 0;
      const radius = computeRadius(n, maxCount, degree);
      if (prev) {
        return { ...n, x: prev.x, y: prev.y, vx: prev.vx * 0.35, vy: prev.vy * 0.35, radius, degree };
      }
      const [ax, ay] = CLUSTER_ANCHORS[n.group] ?? [0, 0];
      const jitter = n.group === "category" ? 115 : n.group === "student" ? 150 : 62;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * jitter;
      return {
        ...n,
        x: cx + ax * spreadX + Math.cos(a) * r,
        y: cy + ay * spreadY + Math.sin(a) * r,
        vx: 0,
        vy: 0,
        radius,
        degree,
      };
    });
    st.edges = visibleData.activeEdges;
    st.alpha = 1;
  }, [visibleData, reheatTick]);

  // Physics + authentic Obsidian Canvas render loop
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
      st.time += 0.015;
      const { nodes: ns, edges: es, width: w, height: h } = st;
      const byId = new Map(ns.map((n) => [n.id, n]));

      // Force simulation (clustered Obsidian physics!)
      if (st.alpha > 0.006) {
        const cx = w / 2;
        const cy = h / 2;
        const spreadX = w * 0.42;
        const spreadY = h * 0.36;
        const step = reducedMotion ? 0.9 : st.alpha;
        const dense = ns.length > 35;
        const repulsion = dense ? 980 : 1750;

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
            const minGap = a.radius + b.radius + (dense ? 12 : 24);
            const force = (repulsion / d2) * step + (dist < minGap ? (minGap - dist) * 0.28 : 0);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (a.fx == null) { a.vx -= fx; a.vy -= fy; }
            if (b.fx == null) { b.vx += fx; b.vy += fy; }
          }
        }

        // Spring attraction along links (pulls clusters organically together!)
        for (const e of es) {
          const a = byId.get(e.source);
          const b = byId.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
          const sameCluster = a.group === b.group || (a.group === "category" && b.group === "student") || (b.group === "category" && a.group === "student");
          const ideal = sameCluster ? (dense ? 46 : 64) : dense ? 92 : 108;
          const strength = sameCluster ? 0.068 : 0.032;
          const f = (dist - ideal) * strength * step;
          const fx = (dx / dist) * f;
          const fy = (dy / dist) * f;
          if (a.fx == null) { a.vx += fx; a.vy += fy; }
          if (b.fx == null) { b.vx -= fx; b.vy -= fy; }
        }

        // Soft cluster-anchor gravity + elliptical bounds
        const padX = 34;
        const padY = 28;
        for (const n of ns) {
          if (n.fx != null && n.fy != null) {
            n.x = n.fx;
            n.y = n.fy;
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          const [ax, ay] = CLUSTER_ANCHORS[n.group] ?? [0, 0];
          const tx = cx + ax * spreadX;
          const ty = cy + ay * spreadY;
          const g =
            n.group === "hub" || n.id.startsWith("hub-")
              ? 0.065
              : n.group === "faculty" || n.group === "room"
              ? 0.04
              : n.group === "category"
              ? 0.025
              : 0.014;
          n.vx += (tx - n.x) * g * step;
          n.vy += (ty - n.y) * g * step;
          n.vx *= 0.82;
          n.vy *= 0.82;
          n.x += n.vx;
          n.y += n.vy;

          if (n.x < n.radius + padX) { n.x = n.radius + padX; n.vx *= -0.3; }
          if (n.x > w - n.radius - padX) { n.x = w - n.radius - padX; n.vx *= -0.3; }
          if (n.y < n.radius + padY) { n.y = n.radius + padY; n.vy *= -0.3; }
          if (n.y > h - n.radius - padY) { n.y = h - n.radius - padY; n.vy *= -0.3; }
        }

        st.alpha *= reducedMotion ? 0.5 : 0.988;
      }

      // Hover neighbor lookup
      const neighborSet = new Set<string>();
      if (st.hoverId) {
        neighborSet.add(st.hoverId);
        for (const e of es) {
          if (e.source === st.hoverId) neighborSet.add(e.target);
          if (e.target === st.hoverId) neighborSet.add(e.source);
        }
      }

      // Draw deep Obsidian backdrop
      ctx!.save();
      ctx!.clearRect(0, 0, w, h);
      ctx!.fillStyle = dark ? "#0A1019" : "#F8FAFC";
      ctx!.fillRect(0, 0, w, h);

      // Faint ambient nebula glow behind the central broad-category cluster
      const grad = ctx!.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.45);
      if (dark) {
        grad.addColorStop(0, "rgba(20,184,166,0.08)");
        grad.addColorStop(0.5, "rgba(56,189,248,0.03)");
        grad.addColorStop(1, "rgba(10,16,25,0)");
      } else {
        grad.addColorStop(0, "rgba(15,118,110,0.05)");
        grad.addColorStop(1, "rgba(248,250,252,0)");
      }
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, w, h);

      ctx!.translate(st.panX, st.panY);
      ctx!.scale(st.zoom, st.zoom);

      // Draw delicate Obsidian filaments
      for (const e of es) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        const isConnected = st.hoverId ? e.source === st.hoverId || e.target === st.hoverId : false;
        const dim = st.hoverId && !isConnected;
        const baseW = Math.min(2.2, 0.75 + Math.sqrt(Math.max(1, e.weight ?? 1)) * 0.22);

        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(b.x, b.y);
        if (e.tone === "alert") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(248,113,113,0.05)" : "rgba(220,38,38,0.05)"
            : isConnected
            ? dark ? "rgba(248,113,113,0.95)" : "rgba(220,38,38,0.85)"
            : dark ? "rgba(248,113,113,0.34)" : "rgba(220,38,38,0.3)";
        } else if (isConnected) {
          ctx!.strokeStyle = dark ? "rgba(45,212,191,0.9)" : "rgba(15,118,110,0.82)";
        } else if (e.tone === "accent") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(45,212,191,0.04)" : "rgba(15,118,110,0.04)"
            : dark ? "rgba(45,212,191,0.28)" : "rgba(15,118,110,0.24)";
        } else {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(148,163,184,0.04)" : "rgba(100,116,139,0.04)"
            : dark ? "rgba(148,163,184,0.18)" : "rgba(100,116,139,0.18)";
        }
        ctx!.lineWidth = isConnected ? baseW + 0.9 : baseW;
        ctx!.stroke();
      }

      // Draw crisp solid glowing Obsidian dots
      for (const n of ns) {
        const isHovered = st.hoverId === n.id;
        const isNeighbor = st.hoverId ? neighborSet.has(n.id) : false;
        const dim = st.hoverId && !isNeighbor;
        const baseColor = n.color ?? palette[n.group] ?? "#14B8A6";
        const major = isMajorGroup(n);

        ctx!.save();
        ctx!.globalAlpha = dim ? 0.14 : 1;

        // Soft glowing aura on hovered / major hubs
        if (isHovered || (dark && major)) {
          ctx!.shadowColor = baseColor;
          ctx!.shadowBlur = isHovered ? 22 : n.group === "hub" ? 20 : 12;
        }

        // Solid node dot (authentic Obsidian style!)
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.radius + (isHovered ? 2.5 : 0), 0, Math.PI * 2);
        ctx!.fillStyle = baseColor;
        ctx!.fill();

        if (n.dashed) {
          ctx!.shadowBlur = 0;
          ctx!.setLineDash([3, 2]);
          ctx!.strokeStyle = dark ? "#F8FAFC" : "#102A43";
          ctx!.lineWidth = 1.25;
          ctx!.stroke();
          ctx!.setLineDash([]);
        } else if (isHovered || n.group === "hub") {
          ctx!.shadowBlur = 0;
          ctx!.strokeStyle = dark ? "rgba(255,255,255,0.65)" : "rgba(16,42,67,0.35)";
          ctx!.lineWidth = 1.5;
          ctx!.stroke();
        }

        ctx!.shadowBlur = 0;

        // Smart Obsidian label visibility: always show major/hub/hovered/zoomed labels, hide tiny satellite noise until hover/zoom
        const showLabel =
          isHovered ||
          (st.hoverId && isNeighbor) ||
          major ||
          ns.length <= 20 ||
          st.zoom >= 1.35;

        if (showLabel) {
          const isBig = n.group === "hub" || n.group === "category";
          const fontSize = isHovered ? 12.5 : isBig ? 11.5 : 10.5;
          ctx!.font = `${isBig || isHovered ? "600" : "500"} ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
          ctx!.textAlign = "center";
          ctx!.textBaseline = "top";
          const countTag = n.count > 0 ? ` (${Number.isInteger(n.count) ? n.count : n.count.toFixed(1)})` : "";
          const rawLabel = n.label.length > 24 && !isHovered ? `${n.label.slice(0, 22)}…` : n.label;
          const fullText = `${rawLabel}${isBig || isHovered ? countTag : ""}`;

          // Subtle halo text background for effortless readability over filaments
          const metrics = ctx!.measureText(fullText);
          const lx = n.x;
          const ly = n.y + n.radius + 5;
          ctx!.fillStyle = dark ? "rgba(10,16,25,0.72)" : "rgba(248,250,252,0.78)";
          ctx!.fillRect(lx - metrics.width / 2 - 3, ly - 1, metrics.width + 6, fontSize + 3);
          ctx!.fillStyle = dark ? (isHovered ? "#FFFFFF" : "#DCE6F2") : (isHovered ? "#07111C" : "#1E3A5F");
          ctx!.fillText(fullText, lx, ly);
        }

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
      const factor = e.deltaY < 0 ? 1.13 : 0.88;
      const nextZoom = Math.min(2.8, Math.max(0.42, st.zoom * factor));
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
      const hitR = Math.max(10, n.radius + 5);
      if (dx * dx + dy * dy <= hitR * hitR) return n;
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
    const nextZoom = Math.min(2.8, Math.max(0.42, st.zoom * factor));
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
      <div className="flex flex-col gap-3 border-b border-line px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            <Sparkles className="h-4 w-4 text-teal-700" />
            {title ?? "Knowledge constellation"}
          </h2>
          <p className="text-[12px] text-muted tabular-nums">
            {subtitle ?? "Clustered Obsidian-style graph — zoom or hover any dot to inspect linked entries."} · {visibleData.activeNodes.length} nodes · {visibleData.activeEdges.length} links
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
                placeholder="Search node..."
                className="w-[165px] rounded-md border border-line bg-canvas pl-8 pr-2.5 py-1 text-[12px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
          <div className="inline-flex items-center rounded-md border border-line bg-canvas">
            <button onClick={() => zoomBy(1.18)} className="p-1.5 text-muted hover:text-ink" title="Zoom in" aria-label="Zoom in">
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => zoomBy(0.84)} className="border-l border-line p-1.5 text-muted hover:text-ink" title="Zoom out" aria-label="Zoom out">
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button onClick={resetView} className="border-l border-line p-1.5 text-muted hover:text-ink" title="Re-cluster & reset" aria-label="Reset graph layout">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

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

        {hovered && (
          <div className="pointer-events-none absolute left-4 top-4 max-w-[270px] rounded-md border border-line bg-surface/95 px-3 py-2 text-[12px] shadow-lg backdrop-blur">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: palette[hovered.group] ?? "#14B8A6" }}
              />
              <span className="truncate">{hovered.label}</span>
            </div>
            <div className="mt-1 text-muted tabular-nums">
              Connections / count: <strong className="text-ink">{hovered.count}</strong>
            </div>
            {hovered.meta && <div className="mt-0.5 text-muted">{hovered.meta}</div>}
          </div>
        )}
      </div>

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
