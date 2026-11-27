"use client";

import { useState } from "react";
import type { ImageSearchPayload } from "@/services/api/brainApi";

interface IRAImageSearchProps {
  imageSearch: ImageSearchPayload;
}

export default function IRAImageSearch({
  imageSearch,
}: IRAImageSearchProps) {
  const images = imageSearch.images ?? [];
  const [activeImage, setActiveImage] = useState<number | null>(null);

  if (images.length === 0) return null;

  const downloadImage = async (imageUrl: string, title?: string) => {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error("Image download failed");

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${(title || "irabrain-image")
        .replace(/[^a-z0-9-_]/gi, "-")
        .slice(0, 60)}.jpg`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      // Fallback if the source blocks direct downloading
      window.open(imageUrl, "_blank", "noopener,noreferrer");
    }
  };

  const shareImage = async (imageUrl: string, title?: string) => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: title || "Image from IRA",
          url: imageUrl,
        });
      } else {
        await navigator.clipboard.writeText(imageUrl);
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(imageUrl);
        } catch {
          window.open(imageUrl, "_blank", "noopener,noreferrer");
        }
      }
    }
  };

  return (
    <>
      <div className="mt-5 w-full animate-in fade-in duration-300">
        {/* Header */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#8A0303]/80">
              IRA · Visual Discovery
            </p>

            <h3 className="mt-1.5 text-sm font-medium text-[#EEE3D1]/90">
              {imageSearch.query}
            </h3>
          </div>

          <span className="rounded-full border border-[#EEE3D1]/10 bg-white/[0.025] px-3 py-1 text-[10px] text-[#EEE3D1]/45">
            {images.length} results
          </span>
        </div>

        {/* Gallery */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, index) => (
            <div
              key={`${image.image_url}-${index}`}
              className="
                group relative overflow-hidden rounded-xl
                border border-white/[0.07]
                bg-white/[0.02]
                transition-all duration-300
                hover:border-white/[0.15]
                hover:shadow-[0_8px_30px_rgba(0,0,0,0.25)]
              "
            >
              {/* Image */}
              <button
                type="button"
                onClick={() => setActiveImage(index)}
                className="block w-full cursor-zoom-in text-left"
                aria-label={`View ${image.title || "image"} fullscreen`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white/[0.025] sm:aspect-square">
                  <img
                    src={image.thumbnail_url || image.image_url}
                    alt={image.title || `Image ${index + 1}`}
                    loading="lazy"
                    className="
                      h-full w-full object-cover
                      transition-transform duration-500
                      group-hover:scale-[1.04]
                    "
                  />
                </div>
              </button>

              {/* Hover actions */}
              <div
                className="
                  absolute right-2 top-2 z-10
                  flex gap-1.5
                  opacity-100 sm:opacity-0
                  transition-opacity duration-200
                  sm:group-hover:opacity-100
                "
              >
                {/* Download */}
                <button
                  type="button"
                  onClick={() =>
                    downloadImage(
                      image.image_url,
                      image.title || `irabrain-image-${index + 1}`
                    )
                  }
                  title="Download image"
                  className="
                    flex h-8 w-8 items-center justify-center
                    rounded-lg border border-white/10
                    bg-black/75 backdrop-blur-md
                    text-[#EEE3D1]/80
                    transition-colors
                    hover:border-[#8A0303]/50
                    hover:text-white
                  "
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <path
                      d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v3h14v-3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {/* Share */}
                <button
                  type="button"
                  onClick={() =>
                    shareImage(
                      image.image_url,
                      image.title || "Image from IRA"
                    )
                  }
                  title="Share image"
                  className="
                    flex h-8 w-8 items-center justify-center
                    rounded-lg border border-white/10
                    bg-black/75 backdrop-blur-md
                    text-[#EEE3D1]/80
                    transition-colors
                    hover:border-[#8A0303]/50
                    hover:text-white
                  "
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-4 w-4"
                    stroke="currentColor"
                    strokeWidth="1.7"
                  >
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <path
                      d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              {/* Bottom info */}
               <div className="border-t border-white/[0.05] px-4 py-3.5">
               <p className="text- font-medium leading-5 text-[#EEE3D1]">
                  {image.title || image.source_name || `Image ${index + 1}`}
                </p>

                {image.source_name && (
                  <p className="mt-1 truncate text-[9px] text-[#EEE3D1]/35">
                    {image.source_name}
                  </p>
                )}

                {image.source_url && (
                  <a
                    href={image.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="
                      mt-1.5 inline-block text-[10px]
                      text-[#EEE3D1]/40
                      transition-colors
                      hover:text-[#8A0303]
                    "
                  >
                    View source ↗
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fullscreen viewer */}
            {/* Fullscreen viewer */}
      {activeImage !== null && images[activeImage] && (
        <div
          className="
            fixed inset-0 z-[9999]
            flex items-center justify-center
            bg-black/85
            p-3 sm:p-6
            backdrop-blur-xl
            animate-in fade-in duration-200
          "
          onClick={() => setActiveImage(null)}
        >
          {/* Close button */}
          {/* Close Button */}
<button
  type="button"
  onClick={() => setActiveImage(null)}
  className="
  absolute left-3 top-3 z-[100]
  flex h-10 w-10
  items-center justify-center
  rounded-full
  border border-white/10
  bg-[#171717]/90
  text-[#EEE3D1]/80
  shadow-lg
  backdrop-blur-xl
  transition-all duration-200
  hover:border-white/20
  hover:bg-white/10
  hover:text-white
  active:scale-95
  sm:left-6 sm:top-6
"
  aria-label="Close image viewer"
>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="h-5 w-5"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path
      d="M6 6l12 12M18 6 6 18"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
</button>

          {/* Viewer container */}
          <div
            className="
              relative flex
              w-full max-w-[1100px]
              flex-col items-center
              gap-4 sm:gap-5
            "
            onClick={(event) => event.stopPropagation()}
          >
            {/* Image stage */}
            <div
              className="
                flex w-full
                items-center justify-center
                overflow-hidden
                rounded-xl sm:rounded-2xl
                border border-white/[0.08]
                bg-[#0b0b0b]
                shadow-[0_25px_100px_rgba(0,0,0,0.55)]
              "
            >
              <img
                src={images[activeImage].image_url}
                alt={images[activeImage].title || "Selected image"}
                className="
                  block
                  max-h-[calc(100dvh-150px)]
                  max-w-full
                  object-contain
                "
              />
            </div>

            {/* Viewer actions */}
<div
  className="
    flex w-full max-w-[420px]
    items-center justify-center
    gap-2
    rounded-2xl
    border border-white/[0.08]
    bg-[#141414]/95
    p-2
    shadow-[0_12px_40px_rgba(0,0,0,0.35)]
    backdrop-blur-xl
    sm:w-fit sm:gap-2.5 sm:p-3
  "
>
  {/* Download */}
  <button
    type="button"
    onClick={() =>
      downloadImage(
        images[activeImage].image_url,
        images[activeImage].title || "irabrain-image"
      )
    }
    className="
      flex min-w-0 flex-1 sm:flex-none
      h-11 items-center justify-center
      rounded-xl
      border border-white/[0.08]
      bg-white/[0.035]
      px-2 sm:px-5
      text-[12px] sm:text-sm font-medium
      text-[#EEE3D1]/80
      whitespace-nowrap
      transition-all duration-200
      hover:border-white/[0.15]
      hover:bg-white/[0.07]
      hover:text-[#EEE3D1]
    "
  >
    ↓ Download
  </button>

  {/* Share */}
  <button
    type="button"
    onClick={() =>
      shareImage(
        images[activeImage].image_url,
        images[activeImage].title || "Image from IRA"
      )
    }
    className="
      flex min-w-0 flex-1 sm:flex-none
      h-11 items-center justify-center
      rounded-xl
      border border-white/[0.08]
      bg-white/[0.035]
      px-2 sm:px-5
      text-[12px] sm:text-sm font-medium
      text-[#EEE3D1]/80
      whitespace-nowrap
      transition-all duration-200
      hover:border-white/[0.15]
      hover:bg-white/[0.07]
      hover:text-[#EEE3D1]
    "
  >
    ↗ Share
  </button>

  {/* Source */}
  {images[activeImage].source_url && (
    <a
      href={images[activeImage].source_url}
      target="_blank"
      rel="noopener noreferrer"
      className="
        flex min-w-0 flex-1 sm:flex-none
        h-11 items-center justify-center
        rounded-xl
        border border-white/[0.08]
        bg-white/[0.025]
        px-2 sm:px-5
        text-[12px] sm:text-sm font-medium
        text-[#EEE3D1]/50
        whitespace-nowrap
        transition-all duration-200
        hover:border-white/[0.15]
        hover:bg-white/[0.06]
        hover:text-[#EEE3D1]/90
      "
    >
      Source ↗
    </a>
  )}
</div>
          </div>
        </div>
      )}
    </>
  );
}