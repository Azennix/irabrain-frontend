"use client";

import Image from "next/image";
import type { IRAState } from "./types";

interface Props {
  state?: IRAState;
  hideLabel?: boolean;
}

const stateLabels: Record<IRAState, string> = {
  analyzing: "Analyzing your request...",
  retrieving: "Gathering relevant context...",
  memorizing: "Organizing Memorized information...",
  tool_checking: "Finding the right tools...",
  tool_executing: "Working on your request...",
  web_searching: "Searching the web...",
  routing: "Choosing the best approach...",
  translating: "Understanding your language...",
  reasoning: "Thinking it through...",
  visualizing: "Preparing your visuals...",
  composing: "Putting your answer together...",
  understanding_image: "Understanding the image...",
};

export default function IRABrainThinking({
  state,
  hideLabel = false,
}: Props) {
  if (!state) return null;

  return (
    <div
      className={`flex items-center gap-3 px-1 py-2 ${
        hideLabel ? "justify-center" : ""
      }`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {/* EXISTING IRA INTELLIGENCE CORE */}

      <div className="ira-core relative flex h-11 w-11 shrink-0 items-center justify-center">
        <div className="ira-core-aura absolute inset-1 rounded-full" />

        <div className="ira-orbit ira-orbit-outer absolute inset-0 rounded-full">
          <span className="ira-orbit-point" />
        </div>

        <div className="ira-orbit ira-orbit-inner absolute rounded-full">
          <span className="ira-orbit-point" />
        </div>

        <div className="ira-core-logo relative z-10 flex h-7 w-7 items-center justify-center">
          <span className="ira-metallic-logo">
            <Image
              src="/irabrain-logo.png"
              alt="IRABRAIN"
              width={25}
              height={25}
              priority
              className="object-contain"
            />
          </span>
        </div>
      </div>

      {/* DYNAMIC PIPELINE MESSAGE */}

      {!hideLabel && (
        <div className="min-w-0 max-w-[min(75vw,620px)]">
          <span
            key={state}
            className="ira-state-label ira-state-loading block !whitespace-normal !overflow-visible !text-clip break-words text-[15px] leading-7 text-[#EEE3D1]/90 sm:text-base"
          >
            {stateLabels[state]}
          </span>
        </div>
      )}
    </div>
  );
}