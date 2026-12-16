"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { normalizeImageUrl } from "@/utils/image-url";
import { shouldBypassImageOptimization } from "@/lib/image-policy";

interface ProjectCoverImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  imageClassName?: string;
  fitPortrait?: boolean;
  sizes?: string;
  priority?: boolean;
  fallbackLabel?: string;
  fallback?: ReactNode;
  transitionKey?: string;
  transitionRole?: 'list' | 'detail';
}

export default function ProjectCoverImage({
  src,
  alt,
  className = "",
  imageClassName = "object-cover",
  fitPortrait = false,
  sizes = "100vw",
  priority = false,
  fallbackLabel,
  fallback,
  transitionKey,
  transitionRole = 'list',
}: ProjectCoverImageProps) {
  const normalizedSrc = useMemo(() => normalizeImageUrl(src), [src]);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [portraitSrc, setPortraitSrc] = useState<string | null>(null);
  const shouldShowImage = normalizedSrc && failedSrc !== normalizedSrc;
  const fallbackText = fallbackLabel ?? alt;
  const alternate = (transitionKey || alt).length % 2 === 0;

  useEffect(() => {
    setFailedSrc(null);
  }, [normalizedSrc]);

  return (
    <div data-project-image={transitionKey} data-project-image-role={transitionKey ? transitionRole : undefined} className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-950 ${className}`}>
      {shouldShowImage ? (
        <Image
          src={normalizedSrc}
          alt={alt}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          unoptimized={shouldBypassImageOptimization(normalizedSrc)}
          className={fitPortrait && portraitSrc === normalizedSrc ? "object-contain" : imageClassName}
          onLoad={fitPortrait ? ({ currentTarget: image }) => {
            setPortraitSrc(image.naturalHeight > image.naturalWidth ? normalizedSrc : null);
          } : undefined}
          onError={() => setFailedSrc(normalizedSrc)}
        />
      ) : fallback ?? (
        <div className={`absolute inset-0 flex flex-col items-start justify-end gap-3 p-[8%] ${alternate
          ? 'bg-teal-50 text-teal-950 dark:bg-teal-950 dark:text-teal-50'
          : 'bg-indigo-50 text-indigo-950 dark:bg-indigo-950 dark:text-indigo-50'}`}>
          <svg aria-hidden="true" className="absolute right-0 top-0 h-full opacity-[.22]" viewBox="0 0 320 320" fill="none" stroke="currentColor">
            {Array.from({ length: 12 }, (_, index) => (
              <rect key={index} x="68" y="68" width="184" height="184" rx="40"
                transform={`rotate(${index * 6} 160 160) scale(${1 - index * .055}) translate(${index * 8} ${index * 8})`} />
            ))}
          </svg>
          <span aria-hidden="true" className="relative font-mono text-sm font-semibold opacity-70">&lt;/&gt;</span>
          <span className="relative line-clamp-2 max-w-[85%] text-lg font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
            {fallbackText || "프로젝트"}
          </span>
        </div>
      )}
    </div>
  );
}
