"use client";

/**
 * IraVisualBlock.tsx
 *
 * Renders the visuals IRA writes inside its replies:
 *   ```mermaid  -> flowcharts, blueprints, sequence diagrams, mind maps, ...
 *   ```chart    -> bar / line / pie charts from a small JSON spec
 *
 * Install once:   npm i mermaid recharts
 *
 * HOW TO HOOK IT INTO YOUR MARKDOWN RENDERER (example for react-markdown):
 *
 *   import { isValidElement } from "react";
 *   import { VisualCodeBlock, isVisualLanguage } from "./IraVisualBlock";
 *
 *   <ReactMarkdown
 *     components={{
 *       code({ className, children, ...props }) {
 *         const lang = /language-(\w+)/.exec(className ?? "")?.[1];
 *         if (isVisualLanguage(lang)) {
 *           return (
 *             <VisualCodeBlock
 *               language={lang as string}
 *               code={String(children).replace(/\n$/, "")}
 *               streaming={isStreaming}   // true while the reply is still arriving
 *             />
 *           );
 *         }
 *         return <code className={className} {...props}>{children}</code>;
 *       },
 *       pre({ children }) {
 *         const child = Array.isArray(children) ? children[0] : children;
 *         if (isValidElement<{ className?: string }>(child)) {
 *           const cls = child.props.className ?? "";
 *           if (/language-(mermaid|chart)\b/.test(cls)) return <>{children}</>;
 *         }
 *         return <pre>{children}</pre>;
 *       },
 *     }}
 *   >
 *     {message.content}
 *   </ReactMarkdown>
 *
 * If you do not use react-markdown, send me your message renderer file
 * and I will adapt this.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// ---------------------------------------------------------------
// Shared look (dark UI)
// ---------------------------------------------------------------

const frameStyle: CSSProperties = {
  margin: "14px 0",
  padding: 16,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
  overflowX: "auto",
};

const noteStyle: CSSProperties = {
  fontSize: 12,
  opacity: 0.6,
  marginBottom: 8,
};

const tooltipStyle: CSSProperties = {
  background: "#0b0b0b",
  border: "1px solid #2a2a2a",
  borderRadius: 8,
  color: "#ffffff",
};

const PALETTE = [
  "#f97316",
  "#22d3ee",
  "#a78bfa",
  "#34d399",
  "#f472b6",
  "#facc15",
  "#60a5fa",
  "#fb7185",
];

const HEX = /^#[0-9a-fA-F]{3,8}$/;

type VisualProps = {
  code: string;
  streaming?: boolean;
};

function Placeholder({ text }: { text: string }) {
  return <div style={{ ...frameStyle, opacity: 0.7, fontSize: 13 }}>{text}</div>;
}

function CodeFallback({ code, note }: { code: string; note: string }) {
  return (
    <div style={frameStyle}>
      <div style={noteStyle}>{note}</div>
      <pre style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>{code}</pre>
    </div>
  );
}

// ---------------------------------------------------------------
// Mermaid diagrams
// ---------------------------------------------------------------

type MermaidApi = (typeof import("mermaid"))["default"];

let mermaidPromise: Promise<MermaidApi> | null = null;

// Loaded only when a diagram actually appears, so it never slows normal chat.
function loadMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((mod) => {
      mod.default.initialize({
        startOnLoad: false,
        securityLevel: "strict", // sanitizes the SVG, never change this
        theme: "dark",
        fontFamily: "inherit",
      });
      return mod.default;
    });
  }
  return mermaidPromise;
}

export function MermaidBlock({ code, streaming = false }: VisualProps) {
  const baseId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const runCount = useRef(0);
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // While the reply is streaming the diagram code is incomplete,
    // so wait for it to settle before trying to draw.
    const timer = window.setTimeout(async () => {
      runCount.current += 1;
      const renderId = `mmd${baseId}${runCount.current}`;

      try {
        const mermaid = await loadMermaid();
        const result = await mermaid.render(renderId, code);
        if (!cancelled) {
          setSvg(result.svg);
          setFailed(false);
        }
      } catch {
        // Mermaid leaves a stray error element in the page on failure.
        document.getElementById(`d${renderId}`)?.remove();
        if (!cancelled) setFailed(true);
      }
    }, streaming ? 800 : 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, baseId, streaming]);

  if (failed && !streaming) {
    return (
      <CodeFallback
        code={code}
        note="Couldn't draw this diagram. Here is its code:"
      />
    );
  }

  if (!svg) {
    return <Placeholder text="Drawing diagram…" />;
  }

  return (
    <div style={frameStyle}>
      <div dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}

// ---------------------------------------------------------------
// Charts
// ---------------------------------------------------------------

type ChartType = "bar" | "line" | "pie";

type ChartSeries = {
  key: string;
  name?: string;
  color?: string;
};

type ChartSpec = {
  type: ChartType;
  title?: string;
  xKey: string;
  series: ChartSeries[];
  data: Record<string, string | number>[];
  palette: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanColor(value: unknown): string | undefined {
  return typeof value === "string" && HEX.test(value) ? value : undefined;
}

// Never trust model output: validate everything before drawing.
function parseChartSpec(raw: string): ChartSpec | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;

    const type = parsed.type;
    if (type !== "bar" && type !== "line" && type !== "pie") return null;

    if (
      !Array.isArray(parsed.data) ||
      parsed.data.length === 0 ||
      parsed.data.length > 200
    ) {
      return null;
    }

    const data: Record<string, string | number>[] = [];
    for (const row of parsed.data) {
      if (!isRecord(row)) return null;
      const clean: Record<string, string | number> = {};
      for (const [key, value] of Object.entries(row)) {
        if (typeof value === "string" || typeof value === "number") {
          clean[key] = value;
        }
      }
      data.push(clean);
    }

    const series: ChartSeries[] = [];
    if (Array.isArray(parsed.series)) {
      for (const item of parsed.series) {
        if (isRecord(item) && typeof item.key === "string") {
          series.push({
            key: item.key,
            name: typeof item.name === "string" ? item.name : undefined,
            color: cleanColor(item.color),
          });
        }
      }
    }
    if (series.length === 0) series.push({ key: "value" });

    const colors: string[] = [];
    if (Array.isArray(parsed.colors)) {
      for (const c of parsed.colors) {
        const ok = cleanColor(c);
        if (ok) colors.push(ok);
      }
    }

    return {
      type,
      title: typeof parsed.title === "string" ? parsed.title : undefined,
      xKey: typeof parsed.xKey === "string" ? parsed.xKey : "label",
      series,
      data,
      palette: colors.length > 0 ? colors : PALETTE,
    };
  } catch {
    return null;
  }
}

export function ChartBlock({ code, streaming = false }: VisualProps) {
  const spec = useMemo(() => parseChartSpec(code), [code]);

  if (!spec) {
    return streaming ? (
      <Placeholder text="Drawing chart…" />
    ) : (
      <CodeFallback code={code} note="Couldn't draw this chart. Here is its data:" />
    );
  }

  const valueKey = spec.series[0]?.key ?? "value";
  const gridColor = "rgba(255,255,255,0.08)";
  const axisColor = "#9ca3af";

  return (
    <div style={frameStyle}>
      {spec.title ? (
        <div style={{ fontWeight: 600, marginBottom: 10 }}>{spec.title}</div>
      ) : null}

      <div style={{ width: "100%", minWidth: 280, height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          {spec.type === "pie" ? (
            <PieChart>
              <Pie
                data={spec.data}
                dataKey={valueKey}
                nameKey={spec.xKey}
                outerRadius="80%"
                label
              >
                {spec.data.map((_, index) => (
                  <Cell
                    key={index}
                    fill={spec.palette[index % spec.palette.length]}
                    stroke="none"
                  />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend />
            </PieChart>
          ) : spec.type === "line" ? (
            <LineChart data={spec.data}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey={spec.xKey} stroke={axisColor} />
              <YAxis stroke={axisColor} />
              <Tooltip contentStyle={tooltipStyle} />
              {spec.series.length > 1 ? <Legend /> : null}
              {spec.series.map((s, index) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name ?? s.key}
                  stroke={s.color ?? spec.palette[index % spec.palette.length]}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          ) : (
            <BarChart data={spec.data}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey={spec.xKey} stroke={axisColor} />
              <YAxis stroke={axisColor} />
              <Tooltip contentStyle={tooltipStyle} />
              {spec.series.length > 1 ? <Legend /> : null}
              {spec.series.map((s, index) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name ?? s.key}
                  fill={s.color ?? spec.palette[index % spec.palette.length]}
                  radius={[6, 6, 0, 0]}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------
// Entry point used by your markdown renderer
// ---------------------------------------------------------------

export function isVisualLanguage(language?: string): boolean {
  return language === "mermaid" || language === "chart";
}

export function VisualCodeBlock({
  language,
  code,
  streaming = false,
}: {
  language: string;
  code: string;
  streaming?: boolean;
}) {
  if (language === "mermaid") {
    return <MermaidBlock code={code} streaming={streaming} />;
  }
  if (language === "chart") {
    return <ChartBlock code={code} streaming={streaming} />;
  }
  return null;
}