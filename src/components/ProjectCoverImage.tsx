"use client";

import Image, { getImageProps } from "next/image";
import { getClientApiBaseUrl } from "@/lib/api-config";
import { isCurrentProjectCover, projectCover, projectGif } from "@/lib/project-preview";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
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
  const cover = projectCover(normalizedSrc);
  const thumbnail = cover?.preview === normalizedSrc;
  const preview = thumbnail || transitionRole === 'detail' ? cover?.preview : undefined;
  // 카드와 상세 배경에 같은 2배율 후보를 사용해 화면 이동 시 미리보기를 다시 받지 않는다.
  const previewUrl = useMemo(() => preview && getImageProps({
    src: preview, alt: "", width: 320, height: 180,
  }).props.src, [preview]);
  const mirror = transitionRole === 'detail' ? projectGif(normalizedSrc, transitionKey) : undefined;
  const imageSrc = mirror && failedSrc !== mirror ? mirror : normalizedSrc;
  const portrait = fitPortrait && (cover?.portrait ?? portraitSrc === normalizedSrc);
  const shouldShowImage = normalizedSrc && failedSrc !== normalizedSrc;
  const fallbackText = fallbackLabel ?? alt;
  const alternate = (transitionKey || alt).length % 2 === 0;

  useEffect(() => {
    setFailedSrc(failed => failed === normalizedSrc || failed === mirror ? failed : null);
  }, [normalizedSrc, mirror]);

  // Next Image에 onError를 넘기면 초기 이벤트를 재현하기 위해 src까지 다시 요청한다.
  const observeImage = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    let active = true;
    const fail = async () => {
      if (imageSrc !== normalizedSrc && transitionKey) {
        image.style.visibility = "hidden";
        // 비공개 전환이나 표지 교체로 사라진 파일을 예전 외부 주소에서 다시 열지 않는다.
        const current = await isCurrentProjectCover(getClientApiBaseUrl(), transitionKey, normalizedSrc).catch(() => false);
        if (!active) return;
        if (current) {
          setFailedSrc(imageSrc);
          return;
        }
      }
      setFailedSrc(normalizedSrc);
    };
    if (image.complete && !image.naturalWidth) void fail();
    else image.addEventListener("error", fail, { once: true });
    return () => {
      active = false;
      image.removeEventListener("error", fail);
    };
  }, [imageSrc, normalizedSrc, transitionKey]);

  return (
    <div
      data-project-image={transitionKey}
      data-project-image-role={transitionKey ? transitionRole : undefined}
      data-project-preview={shouldShowImage ? preview : undefined}
      className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-950 ${className}`}
    >
      {shouldShowImage ? (
        <Image
          key={imageSrc}
          ref={observeImage}
          src={thumbnail && previewUrl ? previewUrl : imageSrc}
          alt={alt}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          unoptimized={thumbnail || shouldBypassImageOptimization(imageSrc)}
          style={!thumbnail && previewUrl ? {
            backgroundImage: `url("${previewUrl}")`,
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
