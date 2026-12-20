"use client";

import React, { memo, useState,useEffect,useRef, Children, isValidElement } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Lightbulb,
  AlertTriangle,
  Check,
  Copy,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  VisualCodeBlock,
  isVisualLanguage,
} from "../../brain/IraVisualBlock";

interface IRAMarkdownProps {
  content: string;
  isStreaming?: boolean;
}



const SERIF = {
  fontFamily: "'Instrument Serif', 'Playfair Display', Georgia, serif",
};

const MONO = {
  fontFamily: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
};

const getText = (node: any): string =>
  Children.toArray(node)
    .map((c: any) =>
      typeof c === "string" || typeof c === "number"
        ? String(c)
        : isValidElement(c)
          ? getText((c.props as any).children)
          : ""
    )
    .join("");

type Section = {
  title: string;
  label: string;
  body: string;
};


function parse(content: string) {
  const lines = content.split("\n");

  let inFence = false;
  const introLines: string[] = [];

  const sections: { title: string; lines: string[] }[] = [];
  let cur: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
    }

    const h2 = !inFence && /^##\s+(.+)/.exec(line);

    if (h2) {
      cur = { title: h2[1].trim(), lines: [] };
      sections.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    } else {
      introLines.push(line);
    }
  }

  const out: Section[] = sections.map((s, i) => {
    let body = s.lines.join("\n").trim();
    let label = `Section ${String(i + 1).padStart(2, "0")}`;

    const m = /^\*\*\[([^\]\n]+)\]\*\*\s*\n?/.exec(body);

    if (m) {
      label = m[1].trim();
      body = body.slice(m[0].length).trim();
    }

    return {
      title: s.title,
      label,
      body,
    };
  });

  let intro = introLines.join("\n").trim();
  let eyebrow = "";

  const h1 = /^#\s+(.+)\n?/.exec(intro);

  if (h1) {
    eyebrow = h1[1].trim();
    intro = intro.slice(h1[0].length).trim();
  }

  return { eyebrow, intro, sections: out };
}

/* ---------- callout ---------- */

const Callout = ({
  type,
  children,
}: {
  type: "TIP" | "WARNING" | "INSIGHT";
  children: any;
}) => {
  const map = {
    TIP: {
      border: "border-[#EEE3D1]/10",
      bg: "bg-[#EEE3D1]/[0.025]",
      icon: <Check size={14} className="text-[#EEE3D1]/55" />,
    },
    WARNING: {
      border: "border-red-500/15",
      bg: "bg-red-500/[0.035]",
      icon: <AlertTriangle size={14} className="text-red-400/70" />,
    },
    INSIGHT: {
      border: "border-[#EEE3D1]/10",
      bg: "bg-[#EEE3D1]/[0.025]",
      icon: <Lightbulb size={14} className="text-[#EEE3D1]/55" />,
    },
  }[type];

  return (
    <div
      className={`my-4 rounded-xl border ${map.border} ${map.bg} px-4 py-3`}
    >
      <div className="flex gap-2.5">
        <span className="mt-0.5">{map.icon}</span>

        <div className="text-[14px] leading-7 text-[#EEE3D1]/80">
          {children}
        </div>
      </div>
    </div>
  );
};

/* ---------- code block ---------- */

const CodeBlock = ({ lang, code }: { lang: string; code: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-[#EEE3D1]/10 bg-[#0f0f0e]">
      <div className="flex items-center justify-between border-b border-[#EEE3D1]/10 bg-[#EEE3D1]/[0.025] px-4 py-2">
        <span
          className="text-[11px] uppercase tracking-wider text-[#EEE3D1]/40"
          style={MONO}
        >
          {lang}
        </span>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[12px] text-[#EEE3D1]/40 transition hover:text-[#EEE3D1]/80"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <SyntaxHighlighter
        language={lang}
        style={vscDarkPlus}
        PreTag="div"
        customStyle={{
          margin: 0,
          padding: "16px",
          background: "transparent",
          fontSize: "13px",
          lineHeight: "1.6",
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
};

/* ---------- markdown elements ---------- */

const components: Components = {
  h1: ({ children }) => (
    <h1
      className="mb-3 mt-6 text-[22px] leading-8 text-[#EEE3D1]"
      style={SERIF}
    >
      {children}
    </h1>
  ),

  h3: ({ children }) => (
    <h3 className="mb-2 mt-5 text-[16px] font-semibold text-[#EEE3D1]/90">
      {children}
    </h3>
  ),

  h4: ({ children }) => (
    <h4 className="mb-2 mt-4 text-[14px] font-semibold text-[#EEE3D1]/80">
      {children}
    </h4>
  ),

  p: ({ children }) => {
    const text = getText(children).trim();

    if (text.startsWith("[!TIP]")) {
      return <Callout type="TIP">{text.replace("[!TIP]", "")}</Callout>;
    }

    if (text.startsWith("[!WARNING]")) {
      return <Callout type="WARNING">{text.replace("[!WARNING]", "")}</Callout>;
    }

    if (text.startsWith("[!INSIGHT]")) {
      return <Callout type="INSIGHT">{text.replace("[!INSIGHT]", "")}</Callout>;
    }

    if (/^examples?:/i.test(text)) {
      return (
        <div className="mt-5 border-t border-dashed border-[#EEE3D1]/10 pt-4">
          <p
            className="text-[13px] leading-6 text-[#EEE3D1]/50"
            style={MONO}
          >
            {children}
          </p>
        </div>
      );
    }

    return (
      <p className="mb-4 text-[18px] leading-[1.8] text-[#EEE3D1]/90 last:mb-0">
        {children}
      </p>
    );
  },

  ul: ({ children }) => (
    <ul className="mb-4 ml-5 list-disc space-y-3 text-[18px] leading-[1.8] text-[#EEE3D1]/90 marker:text-[#EEE3D1]/60">
      {children}
    </ul>
  ),

  ol: ({ children }) => (
    <ol className="mb-4 ml-5 list-decimal space-y-3 text-[18px] leading-[1.8] text-[#EEE3D1]/90 marker:text-[#EEE3D1]/70 marker:font-semibold">
      {children}
    </ol>
  ),

  li: ({ children }) => <li className="pl-1">{children}</li>,

  strong: ({ children }) => (
    <strong className="font-semibold text-[#EEE3D1]">{children}</strong>
  ),

  em: ({ children }) => <em className="italic text-[#EEE3D1]/85">{children}</em>,

  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-2 border-[#EEE3D1]/10 pl-4 italic text-[#EEE3D1]/60">
      {children}
    </blockquote>
  ),

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#EEE3D1] underline decoration-[#EEE3D1]/20 underline-offset-4 transition hover:decoration-[#EEE3D1]/50"
    >
      {children}
    </a>
  ),

  hr: () => <hr className="my-6 border-[#EEE3D1]/10" />,

  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-xl border border-[#EEE3D1]/10">
      <table className="w-full text-left text-[14px]">{children}</table>
    </div>
  ),

  thead: ({ children }) => (
    <thead className="bg-[#EEE3D1]/[0.035] text-[#EEE3D1]/70">{children}</thead>
  ),

  th: ({ children }) => (
    <th className="border-b border-[#EEE3D1]/10 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wider">
      {children}
    </th>
  ),

  td: ({ children }) => (
    <td className="border-b border-[#EEE3D1]/[0.05] px-4 py-2.5 text-[#EEE3D1]/70">
      {children}
    </td>
  ),

  pre: ({ children }) => {
    const child = Children.toArray(children)[0];

    if (isValidElement<{ className?: string }>(child)) {
      const className = child.props.className ?? "";

      if (/language-(mermaid|chart)\\b/.test(className)) {
        return <>{children}</>;
      }
    }

    return (
      <pre className="my-3 overflow-x-auto rounded-lg border border-[#EEE3D1]/10 bg-[#0f0f0e] p-4 text-sm">
        {children}
      </pre>
    );
  },

  code: ({ children, className }) => {
  const match = /language-([\w+#.-]+)/.exec(className || "");
  const code = String(children).replace(/\n$/, "");

  if (!match) {
    return (
      <code
        className="rounded-md bg-[#EEE3D1]/[0.06] px-1.5 py-0.5 text-[13px] text-[#EEE3D1]"
        style={MONO}
      >
        {children}
      </code>
    );
  }

  const lang = match[1];

  if (isVisualLanguage(lang)) {
    return (
      <VisualCodeBlock
        language={lang}
        code={code}
        streaming={false}
      />
    );
  }

  return <CodeBlock lang={lang} code={code} />;

  },
};

/* ---------- streaming renderer ---------- */

const streamingComponents: Components = {
  p: ({ children }) => (
    <p className="mb-3 whitespace-pre-wrap break-words text-[18px] leading-[1.8] text-[#EEE3D1]/90">
      {children}
    </p>
  ),

  h1: ({ children }) => (
    <h1 className="mb-3 mt-5 text-xl text-[#EEE3D1]">{children}</h1>
  ),

  h2: ({ children }) => (
    <h2 className="mb-3 mt-5 text-lg font-semibold text-[#EEE3D1]">
      {children}
    </h2>
  ),

  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-base font-semibold text-[#EEE3D1]">
      {children}
    </h3>
  ),

  ul: ({ children }) => (
    <ul className="mb-4 ml-5 list-disc space-y-3 text-[18px] leading-[1.8] text-[#EEE3D1]/90 marker:text-[#EEE3D1]/60">
      {children}
    </ul>
  ),

  ol: ({ children }) => (
    <ol className="mb-4 ml-5 list-decimal space-y-3 text-[18px] leading-[1.8] text-[#EEE3D1]/90 marker:text-[#EEE3D1]/70 marker:font-semibold">
      {children}
    </ol>
  ),

  li: ({ children }) => <li>{children}</li>,

  strong: ({ children }) => (
    <strong className="font-semibold text-[#EEE3D1]">{children}</strong>
  ),

  em: ({ children }) => <em>{children}</em>,

  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l border-[#EEE3D1]/10 pl-4 italic text-[#EEE3D1]/60">
      {children}
    </blockquote>
  ),

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#EEE3D1] underline decoration-[#EEE3D1]/25"
    >
      {children}
    </a>
  ),

  pre: ({ children }) => {
    const child = Children.toArray(children)[0];

    if (isValidElement<{ className?: string }>(child)) {
      const className = child.props.className ?? "";

      if (/language-(mermaid|chart)\\b/.test(className)) {
        return <>{children}</>;
      }
    }

    return (
      <pre className="my-3 overflow-x-auto rounded-lg border border-[#EEE3D1]/10 bg-[#0f0f0e] p-4 text-sm">
        {children}
      </pre>
    );
  },

  code: ({ children, className }) => {
    const match = /language-([\\w+#.-]+)/.exec(className || "");
    const code = String(children).replace(/\\n$/, "");

    if (match && isVisualLanguage(match[1])) {
      return (
        <VisualCodeBlock
          language={match[1]}
          code={code}
          streaming={true}
        />
      );
    }

    return (
      <code className="font-mono text-[13px] text-[#EEE3D1]">
        {children}
      </code>
    );
  },
};

const MD = ({ children }: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
    {children}
  </ReactMarkdown>
);

/* ---------- response section ---------- */

const Card = ({
  label,
  title,
  body,
}: {
  label: string;
  title?: string;
  body: string;
}) => {
  const [open, setOpen] = useState(true);

  return (
    <div className="relative mb-6 border-l-[1.5px] border-[#8A0303]/45 pl-5 sm:pl-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#EEE3D1]/35" style={MONO}>
            {label}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Collapse section" : "Expand section"}
          title={open ? "Collapse section" : "Expand section"}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EEE3D1]/[0.07] text-[#EEE3D1]/35 transition hover:border-[#EEE3D1]/15 hover:bg-[#EEE3D1]/[0.035] hover:text-[#EEE3D1]/75"
        >
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {open && <MD>{body}</MD>}
    </div>
  );
};

/* ---------- main ---------- */

function IRAMarkdown({ content, isStreaming = false }: IRAMarkdownProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  /* Streaming */
  if (isStreaming) {
    return (
      <div className="ira-markdown min-w-0 break-words border-l-[1.5px] border-[#8A0303]/45 pl-5 sm:pl-6">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={streamingComponents}
        >
          {content}
        </ReactMarkdown>
      </div>
    );
  }

  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const read = Math.max(1, Math.ceil(words / 200));

  const { eyebrow, intro, sections } = parse(content);

  const isShort =
    words < 40 &&
    sections.length === 0 &&
    !/```|^\s*([-*]|\d+\.)\s/m.test(content);

  /* Short response */
  if (isShort) {
    return (
      <div className="ira-markdown min-w-0 break-words border-l-[1.5px] border-[#8A0303]/40 pl-5 sm:pl-6">
        <MD>{content}</MD>
      </div>
    );
  }

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(content);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1200);
  };

  return (
    <div className="ira-markdown min-w-0 break-words">
      {/* Response toolbar */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-[#EEE3D1]/30">
          <Clock size={11} />
          <span>{read} min read</span>
          <span className="mx-1 h-3 w-px bg-[#EEE3D1]/[0.08]" />
          <span>{words} words</span>
        </div>

        {/* Copy + Collapse */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyAll}
            title="Copy response"
            aria-label="Copy response"
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[#EEE3D1]/[0.07] bg-[#EEE3D1]/[0.025] px-2.5 text-[11px] text-[#EEE3D1]/45 transition hover:border-[#EEE3D1]/15 hover:bg-[#EEE3D1]/[0.05] hover:text-[#EEE3D1]/80"
          >
            {copiedAll ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedAll ? "Copied" : "Copy"}</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand response" : "Collapse response"}
            aria-label={collapsed ? "Expand response" : "Collapse response"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EEE3D1]/[0.07] bg-[#EEE3D1]/[0.025] text-[#EEE3D1]/45 transition hover:border-[#EEE3D1]/15 hover:bg-[#EEE3D1]/[0.05] hover:text-[#EEE3D1]/80"
          >
            {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>

      {/* Response content */}
      {!collapsed && (
        <>
          {eyebrow && (
            <div className="mb-4">
              <span
                className="text-[12px] uppercase tracking-[0.2em] text-[#EEE3D1]/40"
                style={MONO}
              >
                {eyebrow}
              </span>
            </div>
          )}

          {intro && sections.length > 0 && (
            <div className="mb-5 border-l-[1.5px] border-[#8A0303]/35 pl-5 sm:pl-6">
              <MD>{intro}</MD>
            </div>
          )}

          {sections.length > 0 ? (
            <div className="space-y-6">
              {sections.map((s, i) => (
                <Card
                  key={i}
                  label={s.label}
                  title={s.title}
                  body={s.body}
                />
              ))}
            </div>
          ) : (
            <div className="border-l-[1.5px] border-[#8A0303]/40 pl-5 sm:pl-6">
              <MD>{intro || content}</MD>
            </div>
          )}
        </>
      )}

      {/* Collapsed state */}
      {collapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="group flex w-full items-center justify-between rounded-lg border-l-[1.5px] border-[#8A0303]/40 py-3 pl-4 pr-3 text-left transition hover:bg-[#EEE3D1]/[0.025]"
        >
          <div className="flex items-center gap-3">
            <Sparkles size={15} className="text-[#EEE3D1]/35" />

            <div>
              <p className="text-sm font-medium text-[#EEE3D1]/75">
                IRA Response
              </p>
              <p className="text-[11px] text-[#EEE3D1]/30">
                {words} words · {read} min read
              </p>
            </div>
          </div>

          <span className="flex items-center gap-1 text-[11px] text-[#EEE3D1]/35 transition group-hover:text-[#EEE3D1]/65">
            Expand
            <ChevronDown size={13} />
          </span>
        </button>
      )}

      {/* Copy confirmation */}
      {copiedAll && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-1.5 rounded-full border border-[#EEE3D1]/10 bg-[#1a1917] px-3 py-1.5 shadow-lg">
            <Check size={12} className="text-[#EEE3D1]/60" />
            <span className="text-[11px] text-[#EEE3D1]/75" style={MONO}>
              Response copied
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(IRAMarkdown);