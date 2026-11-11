"use client";
import React, { useState, useRef, useLayoutEffect, useMemo } from "react";
import {
  ChevronDown, ChevronUp, BookOpen,
  Workflow, Network, ListOrdered, Scale,
} from "lucide-react";
import type { VisualPayload, VisualNode, VisualEdge } from "./types";
import IRAMarkdown from "./markdown/IRAMarkdown";

interface SingleProps { 
  visual: VisualPayload; 
  content?: string; 
  defaultOpen?: boolean; 
}

interface Props { 
  visual: VisualPayload | VisualPayload[]; 
  content?: string; 
  defaultOpen?: boolean; 
}
const COLOR_MAP: Record<string, string> = {
  "0": "bg-[#000000] border-[#8A0303]/70 text-[#EEE3D1]",
  "1": "bg-[#171614] border-[#EEE3D1]/25 text-[#EEE3D1]",
  "2": "bg-[#171614] border-[#EEE3D1]/40 text-[#EEE3D1]",
  "3": "bg-[#171614] border-[#EEE3D1]/20 text-[#EEE3D1]/85",
  side: "bg-[#171614] border-[#EEE3D1]/20 text-[#EEE3D1]/70",
};

const LINE = "rgba(238,227,209,0.45)";

/* ---------------- node ---------------- */
const NodeCard = ({ node, variant = "0" }: { node: VisualNode; variant?: string }) => {
  const colorClass = (node as any).color || COLOR_MAP[variant] || COLOR_MAP.side;
  return (
    <div className={`w-[150px] rounded-xl border px-3 py-2.5 text-center shadow-sm sm:w-[200px] sm:px-4 sm:py-3 ${colorClass}`}>
      <p className="text-[13px] font-semibold leading-5 sm:text-[14px]">{node.label}</p>
      {node.description && (
        <p className="mt-1 text-[11.5px] leading-4 opacity-70 sm:text-[12.5px] sm:leading-5">{node.description}</p>
      )}
    </div>
  );
};

/* ---------------- layering ---------------- */
function buildLevels(nodes: VisualNode[], edges: VisualEdge[]) {
  const ids = new Set(nodes.map(n => n.id));
  const valid = edges.filter(e => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);

  // find back-edges (cycles) with DFS so they don't break layering
  const adj = new Map<string, string[]>();
  nodes.forEach(n => adj.set(n.id, []));
  valid.forEach(e => adj.get(e.from)!.push(e.to));

  const state = new Map<string, 0 | 1 | 2>();
  const back = new Set<string>();
  const dfs = (u: string) => {
    state.set(u, 1);
    for (const v of adj.get(u)!) {
      if (state.get(v) === 1) back.add(`${u}->${v}`);
      else if (!state.get(v)) dfs(v);
    }
    state.set(u, 2);
  };
  const hasIncoming = new Set(valid.map(e => e.to));
  nodes.filter(n => !hasIncoming.has(n.id)).forEach(n => !state.get(n.id) && dfs(n.id));
  nodes.forEach(n => !state.get(n.id) && dfs(n.id));

  const forward = valid.filter(e => !back.has(`${e.from}->${e.to}`));

  // longest-path layering
  const level = new Map<string, number>(nodes.map(n => [n.id, 0]));
  for (let i = 0; i < nodes.length; i++) {
    let changed = false;
    for (const e of forward) {
      const next = (level.get(e.from) ?? 0) + 1;
      if (next > (level.get(e.to) ?? 0)) { level.set(e.to, next); changed = true; }
    }
    if (!changed) break;
  }

  const rows: VisualNode[][] = [];
  nodes.forEach(n => {
    const l = level.get(n.id) ?? 0;
    (rows[l] ||= []).push(n);
  });
  return { rows: rows.filter(Boolean), level, edges: valid };
}

/* ---------------- flowchart ---------------- */
type Box = { x: number; y: number; w: number; h: number };

function Flowchart({ nodes, edges }: { nodes: VisualNode[]; edges: VisualEdge[] }) {
  const { rows, level, edges: validEdges } = useMemo(() => buildLevels(nodes, edges), [nodes, edges]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });

  const sig = nodes.map(n => n.id).join("|") + "#" + edges.map(e => `${e.from}>${e.to}`).join("|");

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const base = el.getBoundingClientRect();
      const next: Record<string, Box> = {};
      for (const [id, node] of Object.entries(refs.current)) {
        if (!node) continue;
        const r = node.getBoundingClientRect();
        next[id] = { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
      }
      setBoxes(next);
      setSize({ w: base.width, h: base.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const drawn = validEdges
    .map((e, i) => {
      const a = boxes[e.from], b = boxes[e.to];
      if (!a || !b) return null;
      const la = level.get(e.from) ?? 0, lb = level.get(e.to) ?? 0;
      let d = "", lx = 0, ly = 0;

      if (lb > la) {
        const x1 = a.x + a.w / 2, y1 = a.y + a.h;
        const x2 = b.x + b.w / 2, y2 = b.y;
        const k = Math.max(24, (y2 - y1) * 0.5);
        d = `M ${x1} ${y1} C ${x1} ${y1 + k}, ${x2} ${y2 - k}, ${x2} ${y2 - 1}`;
        lx = (x1 + x2) / 2; ly = (y1 + y2) / 2;
      } else if (lb === la) {
        const leftToRight = a.x < b.x;
        const x1 = leftToRight ? a.x + a.w : a.x;
        const x2 = leftToRight ? b.x : b.x + b.w;
        const y = a.y + a.h / 2;
        d = `M ${x1} ${y} L ${x2 + (leftToRight ? -1 : 1)} ${y}`;
        lx = (x1 + x2) / 2; ly = y;
      } else {
        const x1 = a.x + a.w, y1 = a.y + a.h / 2;
        const x2 = b.x + b.w, y2 = b.y + b.h / 2;
        const out = Math.max(x1, x2) + 36;
        d = `M ${x1} ${y1} C ${out} ${y1}, ${out} ${y2}, ${x2 + 1} ${y2}`;
        lx = out; ly = (y1 + y2) / 2;
      }
      return { key: i, d, lx, ly, label: e.label };
    })
    .filter(Boolean) as { key: number; d: string; lx: number; ly: number; label?: string }[];

  return (
    <div className="w-full overflow-x-auto bg-[#171614]">
      <div ref={wrapRef} className="relative mx-auto flex w-fit min-w-full flex-col items-center gap-14 px-10 py-8 sm:gap-16">
        {/* connectors */}
        <svg className="pointer-events-none absolute left-0 top-0" width={size.w} height={size.h} style={{ overflow: "visible" }}>
          <defs>
            <marker id="ira-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={LINE} />
            </marker>
          </defs>
          {drawn.map(p => (
            <path key={p.key} d={p.d} fill="none" stroke={LINE} strokeWidth={1.5} markerEnd="url(#ira-arrow)" />
          ))}
        </svg>

        {/* edge labels */}
        {drawn.map(p =>
          p.label ? (
            <span
              key={`l-${p.key}`}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[#EEE3D1]/15 bg-[#171614] px-2 py-0.5 font-mono text-[10.5px] tracking-wider text-[#EEE3D1]/60"
              style={{ left: p.lx, top: p.ly }}
            >
              {p.label}
            </span>
          ) : null
        )}

        {/* rows */}
        {rows.map((row, ri) => (
          <div key={ri} className="relative z-[1] flex flex-wrap items-stretch justify-center gap-x-8 gap-y-14">
            {row.map(n => (
              <div key={n.id} ref={el => { refs.current[n.id] = el; }}>
                <NodeCard node={n} variant={String(ri % 4)} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- steps (simple vertical) ---------------- */
function StepsList({ steps }: { steps: { title: string; description?: string }[] }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center p-6">
      {steps.map((s, i) => (
        <div key={i} className="flex w-full flex-col items-center">
          <NodeCard node={{ id: String(i), label: s.title, description: s.description } as any} variant={String(i % 4)} />
          {i < steps.length - 1 && (
            <div className="flex flex-col items-center py-1">
              <div className="h-6 w-px bg-[#EEE3D1]/40" />
              <div className="h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-[#EEE3D1]/50" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
/* ---------------- mind map ---------------- */

function MindMapView({
  nodes,
  edges,
  centerNodeId,
}: {
  nodes: VisualNode[];
  edges: VisualEdge[];
  centerNodeId?: string;
}) {
  const center =
    nodes.find((node) => node.id === centerNodeId) ??
    nodes.find((node) => !edges.some((edge) => edge.to === node.id)) ??
    nodes[0];

  const branches = nodes.filter((node) => node.id !== center?.id);

  return (
    <div className="bg-[#000000] px-4 py-8">
      {center && (
        <div className="mx-auto mb-7 max-w-xs rounded-2xl border border-[#8A0303]/70 bg-[#171614] p-5 text-center shadow-[0_0_30px_rgba(138,3,3,0.12)]">
          <p className="text-base font-bold text-[#EEE3D1]">
            {center.label}
          </p>
          {center.description && (
            <p className="mt-2 text-xs text-[#EEE3D1]/60">
              {center.description}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {branches.map((node, index) => {
          const relation = edges.find(
            (edge) =>
              (edge.from === center?.id && edge.to === node.id) ||
              (edge.to === center?.id && edge.from === node.id)
          );

          return (
            <div
              key={node.id}
              className="rounded-xl border border-[#EEE3D1]/15 bg-[#171614] p-4"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#8A0303]/60 text-xs text-[#EEE3D1]">
                  {index + 1}
                </span>
                <span className="text-sm font-semibold text-[#EEE3D1]">
                  {node.label}
                </span>
              </div>

              {relation?.label && (
                <p className="mb-1 text-[10px] text-[#8A0303]">
                  {relation.label}
                </p>
              )}

              {node.description && (
                <p className="text-xs leading-5 text-[#EEE3D1]/55">
                  {node.description}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- blueprint ---------------- */

function BlueprintView({ nodes }: { nodes: VisualNode[] }) {
  const layers = Array.from(
    new Set(nodes.map((node) => node.layer || "Core Components"))
  );

  return (
    <div className="space-y-4 bg-[#000000] p-4 sm:p-6">
      {layers.map((layer, index) => {
        const layerNodes = nodes.filter(
          (node) => (node.layer || "Core Components") === layer
        );

        return (
          <div
            key={layer}
            className="rounded-xl border border-[#EEE3D1]/20 bg-[#171614] p-4"
          >
            <div className="mb-3 flex items-center gap-2">
              <span className="font-mono text-xs text-[#8A0303]">
                LAYER 0{index + 1}
              </span>
              <h4 className="text-sm font-semibold text-[#EEE3D1]">
                {layer}
              </h4>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {layerNodes.map((node) => (
                <div
                  key={node.id}
                  className="rounded-lg border border-[#EEE3D1]/15 bg-black p-3"
                >
                  <p className="text-sm font-medium text-[#EEE3D1]">
                    {node.label}
                  </p>
                  {node.description && (
                    <p className="mt-1 text-xs text-[#EEE3D1]/50">
                      {node.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- business model canvas ---------------- */

function BusinessModelCanvasView({
  canvas,
}: {
  canvas: NonNullable<VisualPayload["canvas"]>;
}) {
  const sections = [
    ["Key Partners", canvas.key_partners],
    ["Key Activities", canvas.key_activities],
    ["Key Resources", canvas.key_resources],
    ["Value Propositions", canvas.value_propositions],
    ["Customer Relationships", canvas.customer_relationships],
    ["Channels", canvas.channels],
    ["Customer Segments", canvas.customer_segments],
    ["Cost Structure", canvas.cost_structure],
    ["Revenue Streams", canvas.revenue_streams],
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-2 bg-[#000000] p-3 sm:grid-cols-3 sm:p-4">
      {sections.map(([title, items], index) => (
        <div
          key={title}
          className={`min-h-28 rounded-xl border p-3 ${
            index === 3
              ? "border-[#8A0303]/60 bg-[#171614]"
              : "border-[#EEE3D1]/15 bg-[#171614]"
          }`}
        >
          <h4 className="mb-3 text-xs font-bold text-[#EEE3D1]">
            {title}
          </h4>

          <ul className="space-y-2">
            {items.map((item, itemIndex) => (
              <li
                key={`${title}-${itemIndex}`}
                className="text-xs leading-5 text-[#EEE3D1]/65"
              >
                • {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ---------------- visual-specific layouts ---------------- */

function ConceptMap({ nodes, edges }: { nodes: VisualNode[]; edges: VisualEdge[] }) {
  const center = nodes.find(n => n.id === (arguments[0] as any).centerNodeId)
    ?? nodes.find(n => !edges.some(e => e.to === n.id))
    ?? nodes[0];
  const others = nodes.filter(n => n.id !== center?.id);

  return (
    <div className="flex flex-col items-center gap-5 bg-[#000000] px-4 py-8">
      {center && (
        <div className="rounded-2xl border border-[#8A0303]/70 bg-[#171614] px-6 py-4 text-center shadow-[0_0_24px_rgba(138,3,3,0.08)]">
          <p className="text-base font-semibold text-[#EEE3D1]">{center.label}</p>
          {center.description && <p className="mt-1 text-sm text-[#EEE3D1]/60">{center.description}</p>}
        </div>
      )}
      {others.length > 0 && <div className="h-7 w-px bg-[#EEE3D1]/35" />}
      <div className="flex w-full flex-wrap justify-center gap-3">
        {others.map(n => {
          const relation = edges.find(e =>
            (e.from === center?.id && e.to === n.id) ||
            (e.to === center?.id && e.from === n.id)
          );
          return (
            <div key={n.id} className="max-w-[220px] rounded-xl border border-[#EEE3D1]/20 bg-[#171614] px-4 py-3 text-center">
              {relation?.label && <p className="mb-1 font-mono text-[10px] text-[#EEE3D1]/45">{relation.label}</p>}
              <p className="text-sm font-medium text-[#EEE3D1]">{n.label}</p>
              {n.description && <p className="mt-1 text-xs text-[#EEE3D1]/55">{n.description}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HierarchyView({ nodes }: { nodes: VisualNode[] }) {
  const roots = nodes.filter(n => !n.parentId || !nodes.some(p => p.id === n.parentId));
  const children = (id: string) => nodes.filter(n => n.parentId === id);

  const branch = (node: VisualNode, depth = 0): React.ReactNode => (
    <div key={node.id} className="flex flex-col items-center">
      <div className={`max-w-[220px] rounded-xl border px-4 py-3 text-center ${depth === 0 ? "border-[#8A0303]/60 bg-[#171614]" : "border-[#EEE3D1]/20 bg-[#000000]"}`}>
        <p className="text-sm font-semibold text-[#EEE3D1]">{node.label}</p>
        {node.description && <p className="mt-1 text-xs text-[#EEE3D1]/55">{node.description}</p>}
      </div>
      {children(node.id).length > 0 && (
        <>
          <div className="h-6 w-px bg-[#EEE3D1]/35" />
          <div className="flex flex-wrap items-start justify-center gap-4 border-t border-[#EEE3D1]/20 pt-4">
            {children(node.id).map(child => branch(child, depth + 1))}
          </div>
        </>
      )}
      
    </div>
  );

  return <div className="flex flex-wrap justify-center gap-8 overflow-x-auto bg-[#000000] px-4 py-8">{roots.map(root => branch(root))}</div>;
}

function TimelineView({ events }: { events: { title: string; date?: string; description?: string }[] }) {
  return (
    <div className="bg-[#000000] px-5 py-7">
      {events.map((event, i) => (
        <div key={`${event.title}-${i}`} className="relative flex gap-4 pb-7 last:pb-0">
          {i < events.length - 1 && <div className="absolute left-[7px] top-4 h-full w-px bg-[#EEE3D1]/25" />}
          <span className="relative mt-1.5 h-4 w-4 shrink-0 rounded-full border border-[#8A0303]/70 bg-[#171614]" />
          <div className="min-w-0 flex-1 rounded-xl border border-[#EEE3D1]/15 bg-[#171614] p-4">
            {event.date && <p className="mb-1 font-mono text-[11px] text-[#EEE3D1]/45">{event.date}</p>}
            <p className="text-sm font-semibold text-[#EEE3D1]">{event.title}</p>
            {event.description && <p className="mt-1 text-sm text-[#EEE3D1]/60">{event.description}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function CycleView({ nodes }: { nodes: VisualNode[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 bg-[#000000] px-4 py-8">
      {nodes.map((node, i) => (
        <React.Fragment key={node.id}>
          <div className="max-w-[200px] rounded-xl border border-[#EEE3D1]/25 bg-[#171614] px-4 py-3 text-center">
            <p className="text-sm font-semibold text-[#EEE3D1]">{node.label}</p>
            {node.description && <p className="mt-1 text-xs text-[#EEE3D1]/55">{node.description}</p>}
          </div>
          {i < nodes.length - 1 && <span className="text-[#8A0303]">→</span>}
        </React.Fragment>
      ))}
      {nodes.length > 1 && <span className="text-xs text-[#EEE3D1]/50">↺ back to start</span>}
    </div>
  );
}

function ComparisonView({ columns, comparisons }: {
  columns: string[];
  comparisons: { label: string; values: string[] }[];
}) {
  // AUTO-FIX: If LLM included "Stage" as column, remove it
  let normalizedColumns = columns;
  let normalizedComparisons = comparisons;
  
  const firstCol = columns[0]?.toLowerCase() || "";
  if (["stage", "step", "phase", "aspect", "feature"].includes(firstCol)) {
    normalizedColumns = columns.slice(1);
    normalizedComparisons = comparisons.map(row => {
      if (row.values.length === columns.length) {
        // Take first N values where N = normalizedColumns.length
        // This fixes Goal: [Parse..., "I want...", "—"] -> [Parse..., "I want..."]
        return { ...row, values: row.values.slice(0, normalizedColumns.length) };
      }
      return row;
    });
  }

  const count = Math.max(normalizedColumns.length, ...normalizedComparisons.map(row => row.values.length), 0);
  const headers = Array.from({ length: count }, (_, i) => normalizedColumns[i] ?? `Option ${i + 1}`);

  return (
    <div className="overflow-x-auto bg-[#000000] p-4">
      <div className="min-w-">
        <div className="grid gap-2" style={{ gridTemplateColumns: `minmax(110px,0.8fr) repeat(${headers.length},minmax(120px,1fr))` }}>
          <div className="p-2" />
          {headers.map((header, i) => (
            <div key={i} className="rounded-lg border border-[#EEE3D1]/20 bg-[#171614] p-3 text-sm font-semibold text-[#EEE3D1]">{header}</div>
          ))}
          {normalizedComparisons.map((row, ri) => (
            <React.Fragment key={`${row.label}-${ri}`}>
              <div className="flex items-center border-b border-[#EEE3D1]/10 py-3 text-xs font-semibold text-[#EEE3D1]/65">{row.label}</div>
              {headers.map((_, i) => (
                <div key={i} className="border-b border-[#EEE3D1]/10 px-3 py-3 text-sm text-[#EEE3D1]/85">{row.values[i] ?? "—"}</div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChartView({ chart }: { chart: NonNullable<VisualPayload["chart"]> }) {
  const values = chart.series.flatMap(series => series.values).filter(Number.isFinite);
  const max = Math.max(...values, 1);

  return (
    <div className="space-y-5 bg-[#000000] p-5">
      {chart.series.map(series => (
        <div key={series.name}>
          <p className="mb-2 text-xs font-semibold text-[#EEE3D1]/70">{series.name}</p>
          <div className="space-y-3">
            {series.values.map((value, i) => (
              <div key={`${series.name}-${i}`} className="grid grid-cols-[minmax(60px,0.8fr)_minmax(80px,2fr)_auto] items-center gap-3">
                <span className="truncate text-xs text-[#EEE3D1]/60">{chart.labels[i] ?? `Item ${i + 1}`}</span>
                <div className="h-3 overflow-hidden rounded-full bg-[#EEE3D1]/10">
                  <div className="h-full rounded-full bg-[#EEE3D1]/65" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
                </div>
                <span className="font-mono text-xs text-[#EEE3D1]">{value}{chart.unit ? ` ${chart.unit}` : ""}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- small UI bits ---------------- */
const TYPE_LABEL: Record<string, string> = {
  flowchart: "Flowchart",
  concept_map: "Concept map",
  steps: "Steps",
  comparison: "Comparison",
  system_architecture: "System architecture",
  connection_graph: "Connection graph",
  hierarchy: "Hierarchy",
  decision_tree: "Decision tree",
  cycle: "Cycle",
  timeline: "Timeline",
  data_chart: "Data chart",
  mind_map: "Mind map",
blueprint: "Blueprint",
business_model_canvas: "Business model canvas",
};

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-full border border-[#EEE3D1]/10 bg-[#EEE3D1]/[0.05] px-2.5 py-0.5 text-[11px] text-[#EEE3D1]/60">
    {children}
  </span>
);

const Pill = ({ open, openText, closeText }: { open: boolean; openText: string; closeText: string }) => (
  <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#EEE3D1]/15 bg-[#EEE3D1]/[0.06] px-3.5 py-1.5 text-[12px] font-medium text-[#EEE3D1]/80 transition group-hover:bg-[#EEE3D1]/[0.12]">
    {open ? closeText : openText}
    {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
  </span>
);

/* ---------------- main ---------------- */
/* ---------------- single card (nee old logic yela undo alane) ---------------- */
// Replace SingleCard definition with this exact line:
function SingleCard({ visual, defaultOpen = false }: SingleProps) {
  const nodes = visual.nodes ?? [];
  const edges = visual.edges ?? [];
  const steps = visual.steps ?? [];

  const hasDiagram =
  nodes.length > 0 ||
  steps.length > 0 ||
  !!visual.comparisons?.length ||
  !!visual.timeline?.length ||
  !!visual.chart ||
  !!visual.canvas;
  const bigDiagram = nodes.length > 7;
  const [expanded, setExpanded] = useState(hasDiagram && defaultOpen && !bigDiagram);

  if (!hasDiagram) return null;

  const count = nodes.length || steps.length || visual.comparisons?.length || visual.timeline?.length || visual.canvas ? 1 : 0;

  const iconMap: Record<string, React.ReactNode> = {
  concept_map: <Network size={18} strokeWidth={1.75} />,
  connection_graph: <Network size={18} strokeWidth={1.75} />,
  hierarchy: <Network size={18} strokeWidth={1.75} />,
  steps: <ListOrdered size={18} strokeWidth={1.75} />,
  timeline: <ListOrdered size={18} strokeWidth={1.75} />,
  comparison: <Scale size={18} strokeWidth={1.75} />,
  data_chart: <Scale size={18} strokeWidth={1.75} />,
};

const visualIcon = iconMap[visual.type as string] ?? (
  <Workflow size={18} strokeWidth={1.75} />
);
  return (
    <section className="w-full">
      <button
        onClick={() => setExpanded(v => !v)}
        className="group flex w-full items-center gap-3 border-l-2 border-[#8A0303] py-1 pl-3 text-left"
      >
        <span className="shrink-0 text-[#c24848]">{visualIcon}</span>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-[#EEE3D1]">
            {visual.title || "Visual structure"}
          </h3>
          <p className="text-[12px] text-[#EEE3D1]/45">
            {TYPE_LABEL[visual.type] ?? "Visual"}{count > 0 && ` · ${count} steps`}
          </p>
        </div>

        <span className="flex shrink-0 items-center gap-1 text-[12.5px] text-[#EEE3D1]/60 transition group-hover:text-[#EEE3D1]">
          {expanded ? "Hide" : "View releated visuals"}
          {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>

      {expanded && (
        <div className="mt-3 overflow-hidden rounded-xl border border-[#EEE3D1]/10 bg-[#0A0A0A]">
          {visual.description && (
            <div className="px-4 pt-3 text-sm text-[#EEE3D1]/60">
              <IRAMarkdown content={visual.description} />
            </div>
          )}

          {visual.type === "business_model_canvas" && visual.canvas ? (
  <BusinessModelCanvasView canvas={visual.canvas} />
) : visual.type === "mind_map" && nodes.length ? (
  <MindMapView
    nodes={nodes}
    edges={edges}
    centerNodeId={visual.centerNodeId}
  />
) : visual.type === "blueprint" && nodes.length ? (
  <BlueprintView nodes={nodes} />
) : visual.type === "comparison" && visual.comparisons?.length ? (
  <ComparisonView columns={visual.columns ?? []} comparisons={visual.comparisons} />
) : visual.type === "data_chart" && visual.chart ? (
  <ChartView chart={visual.chart} />
) : visual.type === "timeline" && visual.timeline?.length ? (
            <TimelineView events={visual.timeline} />
          ) : visual.type === "cycle" && nodes.length ? (
            <CycleView nodes={nodes} />
          ) : visual.type === "hierarchy" && nodes.length ? (
            <HierarchyView nodes={nodes} />
          ) : visual.type === "concept_map" && nodes.length ? (
            <ConceptMap nodes={nodes} edges={edges} />
          ) : nodes.length > 0 ? (
            <Flowchart nodes={nodes} edges={edges} />
          ) : steps.length > 0 ? (
            <StepsList steps={steps} />
          ) : null}
        </div>
      )}
    </section>
  );
}


/* ---------------- MAIN - SINGLE VISUAL PER ANSWER ---------------- */

export default function IRAVisualRenderer({
  visual,
  content = "",
  defaultOpen = false,
}: Props) {
  // Accept legacy arrays, but render at most one visual card.
  const singleVisual = Array.isArray(visual)
    ? visual[0]
    : visual;

  if (!singleVisual || singleVisual.type === undefined) {
    return null;
  }

  return (
    <div className="my-4 w-full max-w-2xl">
      <SingleCard
        key={`${singleVisual.title}-${singleVisual.type}`}
        visual={singleVisual}
        content={content}
        defaultOpen={defaultOpen}
      />
    </div>
  );
}
