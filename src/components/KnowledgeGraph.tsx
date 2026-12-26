"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Search, Sparkles, Pause, Play } from "lucide-react";
import { useApp } from "./AppContext";

export interface GraphNode {
  id: string;
  label: string;
  count: number;
  group: string;
  year?: string;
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
  tone?: "default" | "alert" | "accent" | "strut";
  label?: string;
}

interface Node3D extends GraphNode {
  x: number;
  y: number;
  z: number;
  baseRadius: number;
  isGlassBead?: boolean;
}

interface ProjectedNode extends Node3D {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  r: number;
}

const GROUP_COLORS_DARK: Record<string, string> = {
  hub: "#2DD4BF",
  category: "#14B8A6",
  cohort: "#94A3B8",
  student: "#CBD5E1", // Glass fullerene bead tint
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
  cohort: "#334155",
  student: "#64748B",
  faculty: "#2563EB",
  room: "#9333EA",
  outcome: "#16A34A",
  status: "#D97706",
  risk: "#DC2626",
  domain: "#4F46E5",
  rule: "#0891B2",
};

function isHubNode(n: GraphNode): boolean {
  return n.group === "hub" || n.id.startsWith("hub-");
}

function isMajorNode(n: GraphNode): boolean {
  return (
    isHubNode(n) ||
    n.group === "category" ||
    n.group === "cohort" ||
    n.group === "outcome" ||
    n.group === "room" ||
    n.group === "faculty"
  );
}

// Builds a hollow C60-style geodesic fullerene sphere with 3-nearest-neighbor glass struts!
function buildBuckyballSphere(
  students: GraphNode[],
  center: { x: number; y: number; z: number },
  radius: number,
  placed: Node3D[],
  struts: GraphEdge[]
) {
  const n = students.length;
  if (n === 0) return;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const localNodes: Node3D[] = [];

  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const yNorm = 1 - t * 2;
    const ringR = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const theta = goldenAngle * i;
    const st = students[i];
    const node: Node3D = {
      ...st,
      x: center.x + Math.cos(theta) * ringR * radius,
      y: center.y + yNorm * radius,
      z: center.z + Math.sin(theta) * ringR * radius,
      baseRadius: n > 40 ? 6.2 : 7.5,
      isGlassBead: true,
    };
    localNodes.push(node);
    placed.push(node);
  }

  // Connect each glass bead to its 3 nearest neighbors (exact C60 fullerene valence!)
  const seenStrut = new Set<string>();
  const k = Math.min(3, Math.max(0, n - 1));
  for (let i = 0; i < n; i++) {
    const a = localNodes[i];
    const dists: Array<{ j: number; d2: number }> = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const b = localNodes[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      dists.push({ j, d2: dx * dx + dy * dy + dz * dz });
    }
    dists.sort((p, q) => p.d2 - q.d2);
    for (let m = 0; m < k; m++) {
      const b = localNodes[dists[m].j];
      const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (seenStrut.has(key)) continue;
      seenStrut.add(key);
      struts.push({ source: a.id, target: b.id, tone: "strut" });
    }
  }
}

function layoutGraph3D(
  nodes: GraphNode[],
  edges: GraphEdge[],
  compact: boolean
): { placed: Node3D[]; allEdges: GraphEdge[] } {
  const placed: Node3D[] = [];
  const allEdges: GraphEdge[] = [...edges];
  const S = compact ? 0.72 : 1.0;

  const isGlobal = nodes.some((n) => n.group === "cohort" && n.year);

  if (!isGlobal) {
    // Clean single-hub 3D ring for section cards
    const maxCount = Math.max(1, ...nodes.map((n) => n.count));
    const hubs = nodes.filter((n) => isHubNode(n));
    hubs.forEach((h, i) => placed.push({ ...h, x: i * 24 * S, y: 0, z: 0, baseRadius: 13 }));
    const others = nodes.filter((n) => !isHubNode(n));
    others.forEach((n, idx) => {
      const a = (idx / Math.max(1, others.length)) * Math.PI * 2;
      const r = (145 + (idx % 2) * 40) * S;
      const freq = Math.sqrt(Math.max(0, n.count) / maxCount);
      placed.push({
        ...n,
        x: Math.cos(a) * r,
        y: Math.sin(a * 2) * 42 * S,
        z: Math.sin(a) * r * 0.65,
        baseRadius: 5.5 + freq * 5,
      });
    });
    return { placed, allEdges };
  }

  // --- GLOBAL MULTI-SPHERE FULLERENE UNIVERSE ---
  // One hollow glass buckyball sphere for EACH YEAR!
  const sphereCenters: Record<string, { x: number; y: number; z: number; r: number }> = {
    FE: { x: -345 * S, y: -38 * S, z: 50 * S, r: 72 * S },
    SE: { x: -115 * S, y: -38 * S, z: -20 * S, r: 112 * S }, // 69 glass beads!
    TE: { x: 150 * S, y: -38 * S, z: 25 * S, r: 112 * S },  // 65 glass beads!
    BE: { x: 375 * S, y: -38 * S, z: -40 * S, r: 58 * S },  // Ready for July 2027
  };

  for (const yr of ["FE", "SE", "TE", "BE"]) {
    const sc = sphereCenters[yr];
    const cohortHub = nodes.find((n) => n.id === `cohort-${yr}`);
    if (cohortHub) {
      placed.push({
        ...cohortHub,
        x: sc.x,
        y: sc.y - sc.r - 22 * S,
        z: sc.z,
        baseRadius: cohortHub.count === 0 ? 9 : 11,
      });
    }
    const yearStudents = nodes.filter(
      (n) => (n.group === "student" || n.group === "risk") && n.year === yr
    );
    if (yearStudents.length > 0) {
      buildBuckyballSphere(yearStudents, sc, sc.r, placed, allEdges);
    }
  }

  // Broad Categories floating cleanly in an arc ABOVE the spheres (links drop down to students!)
  const cats = nodes.filter((n) => n.group === "category");
  cats.forEach((c, i) => {
    const spread = (i - (cats.length - 1) / 2) * 112 * S;
    placed.push({
      ...c,
      x: spread,
      y: -215 * S + Math.abs(spread) * 0.08,
      z: (i % 2 === 0 ? 1 : -1) * 45 * S,
      baseRadius: 10.5,
    });
  });

  // Separate Professors & Staff 3D island (bottom-left)
  const facCenter = { x: -245 * S, y: 175 * S, z: 55 * S };
  const facHub = nodes.find((n) => n.id === "hub-faculty");
  if (facHub) placed.push({ ...facHub, x: facCenter.x, y: facCenter.y, z: facCenter.z, baseRadius: 12 });
  const facNodes = nodes.filter((n) => n.group === "faculty" && n.id !== "hub-faculty");
  facNodes.forEach((f, i) => {
    const a = (i / Math.max(1, facNodes.length)) * Math.PI * 2;
    placed.push({
      ...f,
      x: facCenter.x + Math.cos(a) * 74 * S,
      y: facCenter.y + Math.sin(a) * 42 * S,
      z: facCenter.z + Math.sin(a) * 58 * S,
      baseRadius: 6.5,
    });
  });

  // Separate Labs & Rooms 3D island (bottom-right)
  const roomCenter = { x: 245 * S, y: 175 * S, z: -45 * S };
  const roomHub = nodes.find((n) => n.id === "hub-rooms");
  if (roomHub) placed.push({ ...roomHub, x: roomCenter.x, y: roomCenter.y, z: roomCenter.z, baseRadius: 12 });
  const roomNodes = nodes.filter((n) => n.group === "room" && n.id !== "hub-rooms");
  roomNodes.forEach((rm, i) => {
    const a = (i / Math.max(1, roomNodes.length)) * Math.PI * 2 + 0.4;
    placed.push({
      ...rm,
      x: roomCenter.x + Math.cos(a) * 72 * S,
      y: roomCenter.y + Math.sin(a) * 40 * S,
      z: roomCenter.z + Math.cos(a) * 56 * S,
      baseRadius: 6.5,
    });
  });

  // Outcomes floating neatly centered below between Professors & Labs
  const outcomes = nodes.filter((n) => n.group === "outcome");
  outcomes.forEach((o, i) => {
    const spread = (i - (outcomes.length - 1) / 2) * 86 * S;
    placed.push({
      ...o,
      x: spread,
      y: 185 * S,
      z: 35 * S,
      baseRadius: 8,
    });
  });

  return { placed, allEdges };
}

export function KnowledgeGraph({
  title,
  subtitle,
  nodes,
  edges,
  height = 500,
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

  const [hovered, setHovered] = useState<GraphNode | null>(null);
  const [query, setQuery] = useState("");
  const [hiddenGroups, setHiddenGroups] = useState<Set<string>>(new Set());
  const [autoOrbit, setAutoOrbit] = useState(true);

  const stateRef = useRef<{
    nodes: Node3D[];
    edges: GraphEdge[];
    projected: ProjectedNode[];
    yaw: number;
    pitch: number;
    zoom: number;
    hoverId: string | null;
    dragging: boolean;
    dragMoved: boolean;
    lastX: number;
    lastY: number;
    width: number;
    height: number;
    autoOrbit: boolean;
  }>({
    nodes: [],
    edges: [],
    projected: [],
    yaw: 0.18,
    pitch: 0.08,
    zoom: 1,
    hoverId: null,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    width: 960,
    height,
    autoOrbit: true,
  });

  useEffect(() => {
    stateRef.current.autoOrbit = autoOrbit;
  }, [autoOrbit]);

  const visibleData = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeNodes = nodes.filter((n) => {
      if (hiddenGroups.has(n.group)) return false;
      if (q && !isHubNode(n) && n.group !== "cohort" && !n.label.toLowerCase().includes(q) && !(n.meta ?? "").toLowerCase().includes(q)) {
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
      cohort: "Year spheres (FE–BE)",
      student: "Students (glass beads)",
      faculty: "Professors & staff",
      room: "Labs & rooms",
      outcome: "Outcomes",
      risk: "Zero-activity",
      status: "Statuses",
      domain: "Themes",
      rule: "Weight groups",
    };
    return seen.map((k) => ({ key: k, label: labelMap[k] ?? k }));
  }, [nodes, legendGroups]);

  useEffect(() => {
    const compact = height < 420;
    const { placed, allEdges } = layoutGraph3D(visibleData.activeNodes, visibleData.activeEdges, compact);
    stateRef.current.nodes = placed;
    stateRef.current.edges = allEdges;
  }, [visibleData, height]);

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
      stateRef.current.width = w;
      stateRef.current.height = h;
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let rafId = 0;

    function render() {
      const st = stateRef.current;
      const { width: w, height: h, nodes: ns, edges: es } = st;

      if (st.autoOrbit && !st.dragging && !st.hoverId && !reducedMotion) {
        st.yaw += 0.002;
      }

      const cosY = Math.cos(st.yaw);
      const sinY = Math.sin(st.yaw);
      const cosP = Math.cos(st.pitch);
      const sinP = Math.sin(st.pitch);
      const focal = 720 * st.zoom;
      const camZ = 820;
      const cx = w / 2;
      const cy = h / 2;

      const projMap = new Map<string, ProjectedNode>();
      const projected: ProjectedNode[] = ns.map((n) => {
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        const y2 = n.y * cosP - z1 * sinP;
        const z2 = n.y * sinP + z1 * cosP;
        const scale = focal / Math.max(140, camZ - z2);
        const p: ProjectedNode = {
          ...n,
          sx: cx + x1 * scale,
          sy: cy + y2 * scale,
          depth: z2,
          scale,
          r: Math.max(3, n.baseRadius * Math.min(1.5, Math.max(0.58, scale))),
        };
        projMap.set(n.id, p);
        return p;
      });
      st.projected = projected;

      // Sort back-to-front
      const sorted = [...projected].sort((a, b) => a.depth - b.depth);

      const neighborSet = new Set<string>();
      if (st.hoverId) {
        neighborSet.add(st.hoverId);
        for (const e of es) {
          if (e.source === st.hoverId) neighborSet.add(e.target);
          if (e.target === st.hoverId) neighborSet.add(e.source);
        }
      }

      // Studio obsidian slate backdrop (matches reference image mood!)
      ctx!.save();
      ctx!.clearRect(0, 0, w, h);
      const bg = ctx!.createRadialGradient(cx, cy * 0.85, 40, cx, cy, Math.max(w, h) * 0.65);
      if (dark) {
        bg.addColorStop(0, "#131F2A");
        bg.addColorStop(1, "#080E14");
      } else {
        bg.addColorStop(0, "#F8FAFC");
        bg.addColorStop(1, "#E8EEF4");
      }
      ctx!.fillStyle = bg;
      ctx!.fillRect(0, 0, w, h);

      // Draw glass geodesic struts FIRST (back-to-front depth order)
      const sortedEdges = [...es].sort((ea, eb) => {
        const da = ((projMap.get(ea.source)?.depth ?? 0) + (projMap.get(ea.target)?.depth ?? 0)) * 0.5;
        const db = ((projMap.get(eb.source)?.depth ?? 0) + (projMap.get(eb.target)?.depth ?? 0)) * 0.5;
        return da - db;
      });

      for (const e of sortedEdges) {
        const a = projMap.get(e.source);
        const b = projMap.get(e.target);
        if (!a || !b) continue;
        const isConnected = st.hoverId ? e.source === st.hoverId || e.target === st.hoverId : false;
        const dim = st.hoverId && !isConnected;
        const avgDepth = (a.depth + b.depth) * 0.5;
        const fade = Math.min(1, Math.max(0.18, (avgDepth + 380) / 560));

        ctx!.beginPath();
        ctx!.moveTo(a.sx, a.sy);
        ctx!.lineTo(b.sx, b.sy);

        if (e.tone === "strut") {
          // Glossy translucent glass tube strut (matches reference buckyball!)
          ctx!.strokeStyle = dim
            ? dark ? "rgba(226,232,240,0.06)" : "rgba(71,85,105,0.06)"
            : isConnected
            ? dark ? "rgba(45,212,191,0.9)" : "rgba(15,118,110,0.85)"
            : dark ? `rgba(220,235,245,${0.42 * fade})` : `rgba(71,85,105,${0.32 * fade})`;
          ctx!.lineWidth = isConnected ? 2.4 : Math.max(1.2, 2.2 * fade);
          ctx!.stroke();
        } else if (e.tone === "alert") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(248,113,113,0.04)" : "rgba(220,38,38,0.04)"
            : dark ? `rgba(248,113,113,${0.48 * fade})` : `rgba(220,38,38,${0.38 * fade})`;
          ctx!.lineWidth = isConnected ? 2 : 1;
          ctx!.stroke();
        } else if (isConnected) {
          ctx!.strokeStyle = dark ? "rgba(45,212,191,0.95)" : "rgba(15,118,110,0.9)";
          ctx!.lineWidth = 2;
          ctx!.stroke();
        } else {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(45,212,191,0.025)" : "rgba(15,118,110,0.025)"
            : e.tone === "accent"
            ? dark ? `rgba(45,212,191,${0.18 * fade})` : `rgba(15,118,110,${0.16 * fade})`
            : dark ? `rgba(148,163,184,${0.25 * fade})` : `rgba(100,116,139,${0.25 * fade})`;
          ctx!.lineWidth = 0.85;
          ctx!.stroke();
        }
      }

      // Draw nodes back-to-front
      for (const n of sorted) {
        const isHovered = st.hoverId === n.id;
        const isNeighbor = st.hoverId ? neighborSet.has(n.id) : false;
        const dim = st.hoverId && !isNeighbor;
        const fade = Math.min(1, Math.max(0.3, (n.depth + 380) / 520));
        const baseColor = n.color ?? palette[n.group] ?? "#14B8A6";

        ctx!.save();
        ctx!.globalAlpha = dim ? 0.14 : fade;

        if (n.isGlassBead) {
          // Glossy translucent glass fullerene sphere (matches reference image!)
          const r = n.r + (isHovered ? 3 : 0);
          const isZero = n.group === "risk";
          const glass = ctx!.createRadialGradient(
            n.sx - r * 0.34,
            n.sy - r * 0.36,
            r * 0.08,
            n.sx,
            n.sy,
            r
          );
          if (dark) {
            glass.addColorStop(0, "rgba(255,255,255,0.92)");
            glass.addColorStop(0.28, isZero ? "rgba(248,113,113,0.45)" : "rgba(203,213,225,0.36)");
            glass.addColorStop(0.75, isZero ? "rgba(185,28,28,0.28)" : "rgba(100,116,139,0.26)");
            glass.addColorStop(1, "rgba(255,255,255,0.62)");
          } else {
            glass.addColorStop(0, "rgba(255,255,255,0.98)");
            glass.addColorStop(0.4, isZero ? "rgba(248,113,113,0.48)" : "rgba(148,163,184,0.42)");
            glass.addColorStop(1, isZero ? "rgba(185,28,28,0.65)" : "rgba(51,65,85,0.58)");
          }
          if (isHovered) {
            ctx!.shadowColor = isZero ? "#F87171" : "#2DD4BF";
            ctx!.shadowBlur = 18;
          }
          ctx!.beginPath();
          ctx!.arc(n.sx, n.sy, r, 0, Math.PI * 2);
          ctx!.fillStyle = glass;
          ctx!.fill();
          ctx!.lineWidth = isHovered ? 1.8 : 0.9;
          ctx!.strokeStyle = isHovered
            ? "#2DD4BF"
            : dark ? "rgba(241,245,249,0.55)" : "rgba(71,85,105,0.45)";
          ctx!.stroke();
        } else {
          // Solid shaded orb for Categories, Cohorts, Professors, Labs & Outcomes
          const r = n.r + (isHovered ? 2.5 : 0);
          if (isHovered || (dark && isHubNode(n))) {
            ctx!.shadowColor = baseColor;
            ctx!.shadowBlur = isHovered ? 22 : 16;
          }
          ctx!.beginPath();
          ctx!.arc(n.sx, n.sy, r, 0, Math.PI * 2);
          ctx!.fillStyle = baseColor;
          ctx!.fill();
          if (n.dashed) {
            ctx!.shadowBlur = 0;
            ctx!.setLineDash([3, 2]);
            ctx!.strokeStyle = dark ? "#F8FAFC" : "#102A43";
            ctx!.lineWidth = 1.4;
            ctx!.stroke();
            ctx!.setLineDash([]);
          }
        }
        ctx!.restore();
      }

      // Priority-ordered anti-overlap labels
      const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const collides = (x1: number, y1: number, x2: number, y2: number) =>
        boxes.some((b) => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2));

      const labelCandidates = [...projected].sort((a, b) => {
        const sc = (x: ProjectedNode) =>
          (x.id === st.hoverId ? 10000 : 0) +
          (st.hoverId && neighborSet.has(x.id) ? 4000 : 0) +
          (isHubNode(x) ? 1000 : 0) +
          (x.group === "cohort" ? 900 : 0) +
          (x.group === "category" ? 700 : 0) +
          (isMajorNode(x) ? 300 : 0) +
          x.depth * 0.2;
        return sc(b) - sc(a);
      });

      const fontFamily = getComputedStyle(document.body).fontFamily;
      for (const n of labelCandidates) {
        const isHovered = st.hoverId === n.id;
        const isNeighbor = st.hoverId ? neighborSet.has(n.id) : false;
        const eligible = isHovered || isMajorNode(n) || (st.hoverId && isNeighbor && !n.isGlassBead);
        if (!eligible) continue;

        const isBig = isHubNode(n) || n.group === "cohort";
        const fontSize = isHovered ? 12.5 : isBig ? 12 : 10.5;
        ctx!.font = `${isBig || isHovered ? "600" : "500"} ${fontSize}px ${fontFamily}`;

        const raw = n.label.length > 22 && !isHovered ? `${n.label.slice(0, 20)}…` : n.label;
        const countTag = (isBig || n.group === "category" || isHovered) && n.count > 0 ? ` (${n.count})` : "";
        const text = `${raw}${countTag}`;
        const tw = ctx!.measureText(text).width;
        const lx = n.sx;
        const ly = n.sy + n.r + 5;
        const x1 = lx - tw / 2 - 4;
        const x2 = lx + tw / 2 + 4;
        const y1 = ly - 2;
        const y2 = ly + fontSize + 3;
        if (x1 < 4 || x2 > w - 4 || y1 < 4 || y2 > h - 4) continue;
        if (!isHovered && collides(x1, y1, x2, y2)) continue;
        boxes.push({ x1, y1, x2, y2 });

        ctx!.save();
        ctx!.globalAlpha = isHovered ? 1 : st.hoverId && !isNeighbor ? 0.16 : 0.92;
        ctx!.fillStyle = dark ? "rgba(8,14,20,0.78)" : "rgba(248,250,252,0.88)";
        ctx!.fillRect(x1, y1, x2 - x1, y2 - y1);
        ctx!.textAlign = "center";
        ctx!.textBaseline = "top";
        ctx!.fillStyle = dark ? (isHovered ? "#FFFFFF" : "#E2E8F0") : (isHovered ? "#07111C" : "#102A43");
        ctx!.fillText(text, lx, ly);
        ctx!.restore();
      }

      ctx!.restore();
      rafId = requestAnimationFrame(render);
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.zoom = Math.min(2.5, Math.max(0.55, stateRef.current.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("wheel", onWheel);
      ro.disconnect();
    };
  }, [theme, height]);

  function findHit(clientX: number, clientY: number): ProjectedNode | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const byFront = [...stateRef.current.projected].sort((a, b) => b.depth - a.depth);
    for (const n of byFront) {
      const dx = mx - n.sx;
      const dy = my - n.sy;
      const hitR = Math.max(10, n.r + 5);
      if (dx * dx + dy * dy <= hitR * hitR) return n;
    }
    return null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const st = stateRef.current;
    st.dragging = true;
    st.dragMoved = false;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = stateRef.current;
    if (st.dragging) {
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) st.dragMoved = true;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.yaw += dx * 0.0075;
      st.pitch = Math.max(-1.05, Math.min(1.05, st.pitch + dy * 0.0065));
      if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
      return;
    }
    const hit = findHit(e.clientX, e.clientY);
    st.hoverId = hit?.id ?? null;
    setHovered(hit ? { id: hit.id, label: hit.label, count: hit.count, group: hit.group, meta: hit.meta, href: hit.href, studentId: hit.studentId } : null);
    if (canvasRef.current) canvasRef.current.style.cursor = hit ? "pointer" : "grab";
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const st = stateRef.current;
    if (st.dragging && !st.dragMoved && onNodeClick) {
      const hit = findHit(e.clientX, e.clientY);
      if (hit) {
        onNodeClick({
          id: hit.id,
          label: hit.label,
          count: hit.count,
          group: hit.group,
          meta: hit.meta,
          href: hit.href,
          studentId: hit.studentId,
        });
      }
    }
    st.dragging = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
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
            {title ?? "3D Geodesic Year Spheres"}
          </h2>
          <p className="text-[12px] text-muted tabular-nums">
            {subtitle ?? "Each year forms its own hollow glass buckyball sphere — drag to orbit 360°, hover any bead to inspect."} · {visibleData.activeNodes.length} nodes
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
                placeholder="Search student / node..."
                className="w-[165px] rounded-md border border-line bg-canvas pl-8 pr-2.5 py-1 text-[12px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
          <div className="inline-flex items-center rounded-md border border-line bg-canvas">
            <button onClick={() => setAutoOrbit((o) => !o)} className="p-1.5 text-muted hover:text-ink" title={autoOrbit ? "Pause orbit" : "Play orbit"} aria-label={autoOrbit ? "Pause orbit" : "Play orbit"}>
              {autoOrbit ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button onClick={() => { stateRef.current.zoom = Math.min(2.5, stateRef.current.zoom * 1.15); }} className="border-l border-line p-1.5 text-muted hover:text-ink" title="Zoom in" aria-label="Zoom in">
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => { stateRef.current.zoom = Math.max(0.55, stateRef.current.zoom * 0.87); }} className="border-l border-line p-1.5 text-muted hover:text-ink" title="Zoom out" aria-label="Zoom out">
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => { stateRef.current.yaw = 0.18; stateRef.current.pitch = 0.08; stateRef.current.zoom = 1; }} className="border-l border-line p-1.5 text-muted hover:text-ink" title="Reset 3D view" aria-label="Reset 3D view">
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
            stateRef.current.hoverId = null;
            stateRef.current.dragging = false;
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
              Count / pts: <strong className="text-ink">{hovered.count}</strong>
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
