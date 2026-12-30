"use client";

import Image from "@/components/SiteImage";
import { mediaPath } from "@/lib/media";
import { projectCover } from "@/lib/project-preview";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, ZoomIn } from "lucide-react";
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

function PortraitZoom({ src, alt }: { src: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={`${alt} 이미지 확대`}
      className="absolute inset-0 flex cursor-zoom-in items-end justify-end p-3 focus-visible:-outline-offset-4"
      onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}>
      <span className="icon-button bg-white/90 dark:bg-zinc-900/90"><ZoomIn aria-hidden="true" size={19} /></span>
    </button>
    <dialog ref={dialog} aria-label={alt} className="project-zoom fixed inset-0 m-auto h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-transparent p-0 backdrop:bg-black/85"
      onClose={() => setOpen(false)} onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
      {open && <div className="pointer-events-none relative mx-4 mb-4 mt-14 h-[calc(100dvh-4.5rem)] min-h-[34rem] sm:mt-4 sm:h-[calc(100dvh-2rem)]">
        <Image src={src} alt={alt} fill sizes="100vw" loading="eager"
          unoptimized={shouldBypassImageOptimization(src)} className="object-contain" />
      </div>}
      <button type="button" className="fixed right-3 top-1.5 grid size-11 place-items-center rounded-full bg-black/70 text-white focus-visible:outline-white sm:right-4 sm:top-4"
        aria-label="확대 이미지 닫기" onClick={() => dialog.current?.close()}>
        <X aria-hidden="true" size={22} />
      </button>
    </dialog>
  </>;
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
  const zoomable = shouldShowImage && portrait && transitionRole === 'detail';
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
      className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-950 ${zoomable ? 'project-portrait' : ''} ${className}`}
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
      {zoomable && <PortraitZoom key={`zoom-${normalizedSrc}`} src={normalizedSrc} alt={alt} />}
    </div>
  );
}
