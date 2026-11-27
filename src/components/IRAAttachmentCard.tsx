"use client";

import { useState } from "react";
import { X } from "lucide-react";

type Props = {
  name: string;
  size?: number;
  previewUrl?: string;
  variant?: "chat" | "input";
  onRemove?: () => void;
};

function getMeta(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return { label: "PDF", bg: "bg-[#8A0303]" };
  if (ext === "doc" || ext === "docx") return { label: "DOC", bg: "bg-[#2B7CD3]" };
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return { label: "XLS", bg: "bg-[#1E7A3C]" };
  if (ext === "ppt" || ext === "pptx") return { label: "PPT", bg: "bg-[#D97706]" };
  if (ext === "md" || ext === "markdown" || ext === "txt" || ext === "log") return { label: ext.toUpperCase(), bg: "bg-[#EEE3D1]" };
  return { label: ext ? ext.toUpperCase() : "FILE", bg: "bg-[#333333]" };
}

function formatSize(size?: number) {
  if (!size) return "";
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function IRAAttachmentCard({ name, size, previewUrl, variant = "chat", onRemove }: Props) {
  const meta = getMeta(name);
  const [open, setOpen] = useState(false);
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const isImage = ["png", "jpg", "jpeg", "webp", "gif"].includes(ext);
  const isPdf = ext === "pdf";
  const isText = ["txt", "md", "markdown", "log", "json", "csv"].includes(ext);
  const isTxt = variant === "chat";

  return (
    <>
      <div
        onClick={() => { if (variant === "chat") setOpen(true); }}
        className={
          isTxt
            ? "flex w-fit max-w-full cursor-pointer items-center gap-2.5"
            : "flex w-full max-w- cursor-pointer items-center gap-2.5 rounded-xl border border-[#EEE3D1]/12 bg-[#161616] px-2.5 py-2"
        }
      >
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded- ${meta.bg}`}>
          <span className={`text- font-bold tracking-wide ${meta.bg === "bg-[#EEE3D1]" ? "text-black" : "text-white"}`}>
            {meta.label}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text- font-medium leading-tight text-[#EEE3D1]">{name}</p>
          <p className="mt-0.5 truncate text- leading-none text-[#EEE3D1]/50">
            {ext.toUpperCase()}{size ? ` • ${formatSize(size)}` : ""}
          </p>
        </div>

        {variant === "input" && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onRemove?.(); }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEE3D1]/10 text-[#EEE3D1] hover:bg-[#EEE3D1]/20"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[200] flex flex-col bg-black/90" onClick={() => setOpen(false)}>
          <div className="flex items-center justify-between px-4 py-3">
            <p className="truncate text- font-medium text-white">{name}</p>
            <button type="button" onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white">
              <X size={16} />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
            {isImage && previewUrl ? (
              <img src={previewUrl} alt={name} className="max-h-full max-w-full rounded-2xl object-contain" />
            ) : isPdf && previewUrl ? (
              <iframe src={previewUrl} title={name} className="h-full w-full max-w-3xl rounded-2xl bg-white" />
            ) : isText && previewUrl ? (
              <iframe src={previewUrl} title={name} className="h-full w-full max-w-3xl rounded-2xl bg-white" />
            ) : (
              <div className="rounded-2xl bg-[#161616] p-6 text-center">
                <p className="text- text-[#EEE3D1]/70">Preview not available for old messages.</p>
                <p className="mt-1 text- text-[#EEE3D1]/40">Fresh ga file pampi click chey, preview vastadhi.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}