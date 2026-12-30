"use client";

import Image from "@/components/SiteImage";
import { mediaPath } from "@/lib/media";
import { projectCover } from "@/lib/project-preview";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { normalizeImageUrl } from "@/utils/image-url";
import { SITE_URL } from "@/lib/site-config";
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
  const normalizedSrc = useMemo(() => {
    const image = normalizeImageUrl(src);
    return image.startsWith(SITE_URL + '/images/') && !/[?#]/.test(image) ? image.slice(SITE_URL.length) : image;
  }, [src]);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [portraitSrc, setPortraitSrc] = useState<string | null>(null);
  const cover = projectCover(normalizedSrc);
  const thumbnail = cover?.preview === normalizedSrc;
  const preview = thumbnail || transitionRole === 'detail' ? cover?.preview : undefined;
  const portrait = fitPortrait && (cover?.portrait ?? portraitSrc === normalizedSrc);
  const shouldShowImage = normalizedSrc && failedSrc !== normalizedSrc;
  const fallbackText = fallbackLabel ?? alt;
  const alternate = (transitionKey || alt).length % 2 === 0;

  useEffect(() => {
    setFailedSrc(failed => failed === normalizedSrc ? failed : null);
  }, [normalizedSrc]);

  // Next Image에 onError를 넘기면 초기 이벤트를 재현하기 위해 src까지 다시 요청한다.
  const observeImage = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    const fail = () => setFailedSrc(normalizedSrc);
    if (image.complete && !image.naturalWidth) void fail();
    else image.addEventListener("error", fail, { once: true });
    return () => {
      image.removeEventListener("error", fail);
    };
  }, [normalizedSrc]);

  return (
    <div
      data-project-image={transitionKey}
      data-project-image-role={transitionKey ? transitionRole : undefined}
      data-project-preview={shouldShowImage ? preview : undefined}
      className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-950 ${className}`}
    >
      {shouldShowImage ? (
        <Image
          key={normalizedSrc}
          ref={observeImage}
          src={normalizedSrc}
          alt={alt}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          unoptimized={shouldBypassImageOptimization(normalizedSrc)}
          style={!thumbnail && preview ? {
            backgroundImage: `url("${mediaPath(preview)}")`,
            backgroundSize: portrait ? "contain" : "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          } : undefined}
          className={portrait ? "object-contain" : imageClassName}
          onLoad={fitPortrait && !cover ? ({ currentTarget: image }) => {
            setPortraitSrc(image.naturalHeight > image.naturalWidth ? normalizedSrc : null);
          } : undefined}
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
