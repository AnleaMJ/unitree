"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Search, Sparkles, Pause, Play } from "lucide-react";
import { useApp } from "./AppContext";

export interface GraphNode {
  id: string;
  label: string;
  count: number;
  group: string;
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

interface Node3D extends GraphNode {
  x: number;
  y: number;
  z: number;
  baseRadius: number;
  degree: number;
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

// Structured 3D orbital layout — evenly spaced so NOTHING overlaps!
function layoutStructured3D(nodes: GraphNode[], edges: GraphEdge[], compact: boolean): Node3D[] {
  const maxCount = Math.max(1, ...nodes.map((n) => n.count));
  const degMap = new Map<string, number>();
  for (const e of edges) {
    degMap.set(e.source, (degMap.get(e.source) ?? 0) + 1);
    degMap.set(e.target, (degMap.get(e.target) ?? 0) + 1);
  }

  const byGroup = new Map<string, GraphNode[]>();
  for (const n of nodes) {
    const key = n.id.startsWith("hub-") ? n.id : n.group;
    const list = byGroup.get(key) ?? [];
    list.push(n);
    byGroup.set(key, list);
  }

  const hasSeparateFaculty = nodes.some((n) => n.id === "hub-faculty");
  const hasSeparateRooms = nodes.some((n) => n.id === "hub-rooms");
  const S = compact ? 0.72 : 1.0;

  const placed: Node3D[] = [];
  const placedMap = new Map<string, Node3D>();

  const make = (n: GraphNode, x: number, y: number, z: number) => {
    const degree = degMap.get(n.id) ?? 0;
    const freq = Math.sqrt(Math.max(0, n.count) / maxCount);
    const baseRadius = isHubNode(n)
      ? 14
      : n.group === "category"
      ? 8.5 + freq * 5.5
      : n.group === "student"
      ? 3.2 + freq * 3.4
      : 5.5 + freq * 4;
    const item: Node3D = { ...n, x, y, z, baseRadius, degree };
    placed.push(item);
    placedMap.set(n.id, item);
  };

  // Detect small single-hub section graph vs full multi-cluster universe
  const isGlobal = hasSeparateFaculty || hasSeparateRooms;

  if (!isGlobal) {
    // Clean structured 3D ring around section hub!
    const hubs = nodes.filter((n) => isHubNode(n));
    hubs.forEach((h, i) => make(h, i * 20 * S, 0, 0));

    const others = nodes.filter((n) => !isHubNode(n));
    const rings = Math.max(1, Math.ceil(others.length / 10));
    others.forEach((n, idx) => {
      const ringIdx = idx % rings;
      const posInRing = Math.floor(idx / rings);
      const countInRing = Math.ceil((others.length - ringIdx) / rings);
      const angle = (posInRing / Math.max(1, countInRing)) * Math.PI * 2 + ringIdx * 0.45;
      const r = (145 + ringIdx * 62) * S;
      const tiltY = Math.sin(angle * 2 + ringIdx) * (38 + ringIdx * 16) * S;
      const depthZ = Math.sin(angle) * (88 + ringIdx * 24) * S;
      make(n, Math.cos(angle) * r, tiltY, depthZ);
    });
    return placed;
  }

  // --- GLOBAL MULTI-CLUSTER 3D UNIVERSE ---
  // 1. Center-top broad category ring (biggest central structure!)
  const cats = nodes.filter((n) => n.group === "category");
  cats.forEach((c, i) => {
    const a = (i / Math.max(1, cats.length)) * Math.PI * 2;
    const r = 108 * S;
    make(c, Math.cos(a) * r, Math.sin(a * 2) * 28 * S - 24 * S, Math.sin(a) * r);
  });

  // 2. Cohorts arc (upper-left elevated shell)
  const cohorts = nodes.filter((n) => n.group === "cohort");
  cohorts.forEach((c, i) => {
    const spread = (i - (cohorts.length - 1) / 2) * 78 * S;
    make(c, -165 * S + spread * 0.5, -135 * S + (i % 2) * 24 * S, 95 * S - i * 42 * S);
  });

  // 3. Outcomes arc (upper-right elevated shell)
  const outcomes = nodes.filter((n) => n.group === "outcome");
  outcomes.forEach((o, i) => {
    const a = -0.6 + (i / Math.max(1, outcomes.length)) * 1.6;
    make(o, 210 * S + Math.cos(a) * 48 * S, -110 * S + Math.sin(a) * 60 * S, -60 * S + i * 38 * S);
  });

  // 4. Separate Professors & Staff 3D Island (bottom-left)
  const facCenter = { x: -295 * S, y: 118 * S, z: 70 * S };
  const facHub = nodes.find((n) => n.id === "hub-faculty");
  if (facHub) make(facHub, facCenter.x, facCenter.y, facCenter.z);
  const facultyNodes = nodes.filter((n) => n.group === "faculty" && n.id !== "hub-faculty");
  facultyNodes.forEach((f, i) => {
    const a = (i / Math.max(1, facultyNodes.length)) * Math.PI * 2;
    const r = 82 * S;
    make(
      f,
      facCenter.x + Math.cos(a) * r,
      facCenter.y + Math.sin(a) * (r * 0.62),
      facCenter.z + Math.sin(a) * (r * 0.72)
    );
  });

  // 5. Separate Labs & Rooms 3D Island (bottom-right)
  const roomCenter = { x: 295 * S, y: 118 * S, z: -55 * S };
  const roomHub = nodes.find((n) => n.id === "hub-rooms");
  if (roomHub) make(roomHub, roomCenter.x, roomCenter.y, roomCenter.z);
  const roomNodes = nodes.filter((n) => n.group === "room" && n.id !== "hub-rooms");
  roomNodes.forEach((rm, i) => {
    const a = (i / Math.max(1, roomNodes.length)) * Math.PI * 2 + 0.3;
    const r = 80 * S;
    make(
      rm,
      roomCenter.x + Math.cos(a) * r,
      roomCenter.y + Math.sin(a) * (r * 0.62),
      roomCenter.z + Math.cos(a) * (r * 0.7)
    );
  });

  // 6. Students positioned as a LOOSE, airy hollow crystal-lattice sphere (each crystal independently visible!)
  const students = nodes.filter((n) => n.group === "student" || n.group === "risk");
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  students.forEach((st, i) => {
    const t = students.length > 1 ? i / (students.length - 1) : 0.5;
    const yNorm = 1 - t * 2;
    const ringR = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const theta = goldenAngle * i;
    const isRisk = st.group === "risk";
    // Wide, loose outer lattice spacing so every crystal is independently visible
    const shellR = (isRisk ? 285 : 235 + (i % 2) * 32) * S;
    make(
      st,
      Math.cos(theta) * ringR * shellR * 1.12,
      yNorm * (isRisk ? 195 : 170) * S,
      Math.sin(theta) * ringR * shellR * 1.12
    );
  });

  // Any leftover nodes
  for (const n of nodes) {
    if (placedMap.has(n.id)) continue;
    const a = Math.random() * Math.PI * 2;
    make(n, Math.cos(a) * 140 * S, (Math.random() - 0.5) * 80 * S, Math.sin(a) * 120 * S);
  }

  return placed;
}

export function KnowledgeGraph({
  title,
  subtitle,
  nodes,
  edges,
  height = 480,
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
    yaw: 0.28,
    pitch: 0.16,
    zoom: 1,
    hoverId: null,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    width: 900,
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
      if (q && !isHubNode(n) && !n.label.toLowerCase().includes(q) && !(n.meta ?? "").toLowerCase().includes(q)) {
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
      faculty: "Professors & staff",
      student: "Students",
      room: "Labs & rooms",
      outcome: "Outcomes",
      rule: "Weight groups",
      risk: "Attention / risk",
    };
    return seen.map((k) => ({ key: k, label: labelMap[k] ?? k }));
  }, [nodes, legendGroups]);

  useEffect(() => {
    const compact = height < 420;
    stateRef.current.nodes = layoutStructured3D(visibleData.activeNodes, visibleData.activeEdges, compact);
    stateRef.current.edges = visibleData.activeEdges;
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
        st.yaw += 0.0022;
      }

      const cosY = Math.cos(st.yaw);
      const sinY = Math.sin(st.yaw);
      const cosP = Math.cos(st.pitch);
      const sinP = Math.sin(st.pitch);
      const focal = 680 * st.zoom;
      const camZ = 760;
      const cx = w / 2;
      const cy = h / 2;

      // Project every 3D node onto 2D screen space
      const projMap = new Map<string, ProjectedNode>();
      const projected: ProjectedNode[] = ns.map((n) => {
        // Rotate Y (yaw)
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        // Rotate X (pitch)
        const y2 = n.y * cosP - z1 * sinP;
        const z2 = n.y * sinP + z1 * cosP;

        const scale = focal / Math.max(120, camZ - z2);
        const sx = cx + x1 * scale;
        const sy = cy + y2 * scale;
        const p: ProjectedNode = {
          ...n,
          sx,
          sy,
          depth: z2,
          scale,
          r: Math.max(2.6, n.baseRadius * Math.min(1.5, Math.max(0.6, scale))),
        };
        projMap.set(n.id, p);
        return p;
      });
      st.projected = projected;

      // Sort back-to-front (painter's algorithm!)
      const sorted = [...projected].sort((a, b) => a.depth - b.depth);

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

      // Subtle 3D horizon nebula
      const grad = ctx!.createRadialGradient(cx, cy, 18, cx, cy, Math.max(w, h) * 0.5);
      if (dark) {
        grad.addColorStop(0, "rgba(20,184,166,0.09)");
        grad.addColorStop(0.45, "rgba(56,189,248,0.035)");
        grad.addColorStop(1, "rgba(10,16,25,0)");
      } else {
        grad.addColorStop(0, "rgba(15,118,110,0.06)");
        grad.addColorStop(1, "rgba(248,250,252,0)");
      }
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, w, h);

      // Subtle 3D equatorial reference ring (makes 3D rotation immediately legible!)
      ctx!.beginPath();
      const ringPts = 72;
      for (let i = 0; i <= ringPts; i++) {
        const a = (i / ringPts) * Math.PI * 2;
        const rx = Math.cos(a) * (h < 420 ? 150 : 215);
        const rz = Math.sin(a) * (h < 420 ? 150 : 215);
        const x1 = rx * cosY - rz * sinY;
        const z1 = rx * sinY + rz * cosY;
        const y2 = 0 * cosP - z1 * sinP;
        const z2 = 0 * sinP + z1 * cosP;
        const sc = focal / Math.max(120, camZ - z2);
        const px = cx + x1 * sc;
        const py = cy + y2 * sc;
        if (i === 0) ctx!.moveTo(px, py);
        else ctx!.lineTo(px, py);
      }
      ctx!.strokeStyle = dark ? "rgba(148,163,184,0.10)" : "rgba(16,42,67,0.06)";
      ctx!.lineWidth = 1;
      ctx!.setLineDash([4, 6]);
      ctx!.stroke();
      ctx!.setLineDash([]);

      // Draw 3D edges with depth fade
      for (const e of es) {
        const a = projMap.get(e.source);
        const b = projMap.get(e.target);
        if (!a || !b) continue;
        const isConnected = st.hoverId ? e.source === st.hoverId || e.target === st.hoverId : false;
        const dim = st.hoverId && !isConnected;
        const avgDepth = (a.depth + b.depth) * 0.5;
        const depthFade = Math.min(1, Math.max(0.18, (avgDepth + 360) / 560));

        ctx!.beginPath();
        ctx!.moveTo(a.sx, a.sy);
        ctx!.lineTo(b.sx, b.sy);

        if (e.tone === "alert") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(248,113,113,0.04)" : "rgba(220,38,38,0.04)"
            : isConnected
            ? dark ? "rgba(248,113,113,0.95)" : "rgba(220,38,38,0.85)"
            : dark ? `rgba(248,113,113,${0.42 * depthFade})` : `rgba(220,38,38,${0.34 * depthFade})`;
        } else if (isConnected) {
          ctx!.strokeStyle = dark ? "rgba(45,212,191,0.92)" : "rgba(15,118,110,0.85)";
        } else if (e.tone === "accent") {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(45,212,191,0.04)" : "rgba(15,118,110,0.04)"
            : dark ? `rgba(45,212,191,${0.34 * depthFade})` : `rgba(15,118,110,${0.28 * depthFade})`;
        } else {
          ctx!.strokeStyle = dim
            ? dark ? "rgba(148,163,184,0.04)" : "rgba(100,116,139,0.04)"
            : dark ? `rgba(148,163,184,${0.24 * depthFade})` : `rgba(100,116,139,${0.22 * depthFade})`;
        }
        ctx!.lineWidth = isConnected ? 1.8 : 0.85 * Math.min(1.3, depthFade + 0.35);
        ctx!.stroke();
      }

      // Draw 3D nodes (back-to-front)
      for (const n of sorted) {
        const isHovered = st.hoverId === n.id;
        const isNeighbor = st.hoverId ? neighborSet.has(n.id) : false;
        const dim = st.hoverId && !isNeighbor;
        const depthAlpha = Math.min(1, Math.max(0.32, (n.depth + 360) / 500));
        const baseColor = n.color ?? palette[n.group] ?? "#14B8A6";

        ctx!.save();
        ctx!.globalAlpha = dim ? 0.14 : depthAlpha;

        if (isHovered || (dark && isHubNode(n))) {
          ctx!.shadowColor = baseColor;
          ctx!.shadowBlur = isHovered ? 24 : 18;
        }

        // Draw nodes: hollow faceted crystal-lattice vertices for students/risk, solid glowing 3D orbs for hubs/clusters
        const isCrystal = n.group === "student" || n.group === "risk";
        if (isCrystal) {
          const cr = Math.max(4.5, n.r * 1.25) + (isHovered ? 3 : 0);
          ctx!.beginPath();
          // Hollow 3D octahedron / diamond crystal outline
          ctx!.moveTo(n.sx, n.sy - cr);
          ctx!.lineTo(n.sx + cr * 0.86, n.sy);
          ctx!.lineTo(n.sx, n.sy + cr);
          ctx!.lineTo(n.sx - cr * 0.86, n.sy);
          ctx!.closePath();
          // Empty transparent core with crisp colored lattice border
          ctx!.fillStyle = dark ? "rgba(10,16,25,0.22)" : "rgba(255,255,255,0.25)";
          ctx!.fill();
          ctx!.lineWidth = isHovered ? 2.2 : 1.35;
          if (n.dashed) ctx!.setLineDash([2.5, 2]);
          ctx!.strokeStyle = baseColor;
          ctx!.stroke();
          ctx!.setLineDash([]);

          // Subtle internal crystal facet lines pointing outward from center
          ctx!.beginPath();
          ctx!.moveTo(n.sx - cr * 0.86, n.sy);
          ctx!.lineTo(n.sx + cr * 0.86, n.sy);
          ctx!.moveTo(n.sx, n.sy - cr);
          ctx!.lineTo(n.sx, n.sy + cr);
          ctx!.lineWidth = 0.6;
          ctx!.strokeStyle = dark ? "rgba(226,232,240,0.28)" : "rgba(16,42,67,0.22)";
          ctx!.stroke();
        } else {
          // Solid 3D shaded orb
          const orb = ctx!.createRadialGradient(
            n.sx - n.r * 0.3,
            n.sy - n.r * 0.3,
            n.r * 0.1,
            n.sx,
            n.sy,
            n.r + (isHovered ? 2 : 0)
          );
          orb.addColorStop(0, dark ? "#FFFFFF" : baseColor);
          orb.addColorStop(0.28, baseColor);
          orb.addColorStop(1, baseColor);

          ctx!.beginPath();
          ctx!.arc(n.sx, n.sy, n.r + (isHovered ? 2.5 : 0), 0, Math.PI * 2);
          ctx!.fillStyle = dark && (isHubNode(n) || n.group === "category") ? orb : baseColor;
          ctx!.fill();

          if (n.dashed) {
            ctx!.shadowBlur = 0;
            ctx!.setLineDash([3, 2]);
            ctx!.strokeStyle = dark ? "#F8FAFC" : "#102A43";
            ctx!.lineWidth = 1.2;
            ctx!.stroke();
            ctx!.setLineDash([]);
          } else if (isHovered || isHubNode(n)) {
            ctx!.shadowBlur = 0;
            ctx!.strokeStyle = dark ? "rgba(255,255,255,0.75)" : "rgba(16,42,67,0.4)";
            ctx!.lineWidth = 1.4;
            ctx!.stroke();
          }
        }
        ctx!.restore();
      }

      // --- STRICT ANTI-OVERLAP LABEL PASS (Priority-ordered 2D collision boxes!) ---
      const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const collides = (x1: number, y1: number, x2: number, y2: number) =>
        boxes.some((b) => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2));

      const labelCandidates = [...projected].sort((a, b) => {
        const score = (x: ProjectedNode) =>
          (x.id === st.hoverId ? 10000 : 0) +
          (st.hoverId && neighborSet.has(x.id) ? 5000 : 0) +
          (isHubNode(x) ? 1000 : 0) +
          (x.group === "category" ? 600 : 0) +
          (isMajorNode(x) ? 300 : 0) +
          x.depth * 0.25;
        return score(b) - score(a);
      });

      const fontFamily = getComputedStyle(document.body).fontFamily;
      for (const n of labelCandidates) {
        const isHovered = st.hoverId === n.id;
        const isNeighbor = st.hoverId ? neighborSet.has(n.id) : false;
        const eligible =
          isHovered ||
          (st.hoverId && isNeighbor) ||
          isMajorNode(n) ||
          st.zoom >= 1.45 ||
          ns.length <= 16;
        if (!eligible) continue;

        const isBig = isHubNode(n) || n.group === "category";
        const fontSize = isHovered ? 12.5 : isBig ? 11.5 : 10.5;
        ctx!.font = `${isBig || isHovered ? "600" : "500"} ${fontSize}px ${fontFamily}`;

        const raw = n.label.length > 22 && !isHovered ? `${n.label.slice(0, 20)}…` : n.label;
        const countTag = (isBig || isHovered) && n.count > 0 ? ` (${Number.isInteger(n.count) ? n.count : n.count.toFixed(1)})` : "";
        const text = `${raw}${countTag}`;
        const tw = ctx!.measureText(text).width;
        const lx = n.sx;
        const ly = n.sy + n.r + 5;
        const x1 = lx - tw / 2 - 4;
        const x2 = lx + tw / 2 + 4;
        const y1 = ly - 2;
        const y2 = ly + fontSize + 3;

        // Clamp off-screen skip
        if (x1 < 4 || x2 > w - 4 || y1 < 4 || y2 > h - 4) continue;
        // Skip colliding labels unless it's the actively hovered node!
        if (!isHovered && collides(x1, y1, x2, y2)) continue;
        boxes.push({ x1, y1, x2, y2 });

        ctx!.save();
        const depthAlpha = Math.min(1, Math.max(0.42, (n.depth + 360) / 480));
        ctx!.globalAlpha = isHovered ? 1 : st.hoverId && !isNeighbor ? 0.16 : depthAlpha;
        ctx!.fillStyle = dark ? "rgba(10,16,25,0.82)" : "rgba(248,250,252,0.88)";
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
      const st = stateRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      st.zoom = Math.min(2.4, Math.max(0.55, st.zoom * factor));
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
    // Check front-to-back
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
      st.pitch = Math.max(-1.1, Math.min(1.1, st.pitch + dy * 0.0065));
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

  function resetView() {
    stateRef.current.yaw = 0.28;
    stateRef.current.pitch = 0.16;
    stateRef.current.zoom = 1;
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
            {title ?? "Structured 3D knowledge constellation"}
          </h2>
          <p className="text-[12px] text-muted tabular-nums">
            {subtitle ?? "Drag to orbit 360°, scroll to zoom, hover any node to inspect."} · {visibleData.activeNodes.length} nodes · {visibleData.activeEdges.length} links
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
                className="w-[155px] rounded-md border border-line bg-canvas pl-8 pr-2.5 py-1 text-[12px] text-ink placeholder:text-muted focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
          <div className="inline-flex items-center rounded-md border border-line bg-canvas">
            <button
              onClick={() => setAutoOrbit((o) => !o)}
              className="p-1.5 text-muted hover:text-ink"
              title={autoOrbit ? "Pause 3D orbit" : "Play 3D orbit"}
              aria-label={autoOrbit ? "Pause orbit" : "Play orbit"}
            >
              {autoOrbit ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => { stateRef.current.zoom = Math.min(2.4, stateRef.current.zoom * 1.15); }}
              className="border-l border-line p-1.5 text-muted hover:text-ink"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => { stateRef.current.zoom = Math.max(0.55, stateRef.current.zoom * 0.87); }}
              className="border-l border-line p-1.5 text-muted hover:text-ink"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={resetView}
              className="border-l border-line p-1.5 text-muted hover:text-ink"
              title="Reset 3D view"
              aria-label="Reset 3D view"
            >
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
