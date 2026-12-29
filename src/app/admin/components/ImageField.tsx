"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Copy, ImagePlus } from "lucide-react";
import { SITE_URL } from "@/lib/site-config";
import { managedImage } from "@/lib/media";
import toast from "react-hot-toast";
import { adminImageUrl, formatNames, imageFiles, uploadAdminImage, useUploadPolicy } from "./media-upload";

export function CopyImageAddress({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!managedImage(url)) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(""), 1800);
    } catch {
      toast.error("주소를 복사하지 못했습니다. 주소를 선택해 복사해 주세요.");
    }
  };
  return (
    <button type="button" onClick={copy} aria-label={label + " 주소 복사"}
      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700">
      {copied === url ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite">{copied === url ? "복사됨" : "주소 복사"}</span>
    </button>
  );
}

interface ImageInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  maxLength?: number;
  hideLabel?: boolean;
  placeholder?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

interface PickerProps extends ImageInputProps {
  onFiles: (files: File[]) => void;
  insert?: () => void;
  multiple?: boolean;
}

export function ImagePicker({
  id, label, value, onChange, disabled, maxLength, hideLabel, placeholder, onFiles, insert, multiple, ...aria
}: PickerProps) {
  const policy = useUploadPolicy();
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const receive = (files: File[]) => {
    if (disabled || !files.length) return;
    if (!multiple && files.length > 1) return toast.error("이 영역에는 한 장씩 등록해 주세요.");
    onFiles(files);
  };
  return (
    <div data-image-picker={id}
      className={dragging ? "rounded-lg ring-2 ring-blue-500 ring-offset-2" : ""}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = disabled ? "none" : "copy";
        setDragging(true);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={event => {
        setDragging(false);
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        event.stopPropagation();
        receive(Array.from(event.dataTransfer.files));
      }}
      onPaste={event => {
        const files = imageFiles(event.clipboardData);
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        receive(files);
      }}>
      {!hideLabel && <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}</label>}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <input id={id} type="text" inputMode="url" autoComplete="off" spellCheck={false}
          {...aria} disabled={disabled} maxLength={maxLength ?? 4096} value={value}
          onChange={event => onChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.metaKey && !event.ctrlKey) {
              event.preventDefault();
              if (value.trim()) insert?.();
            }
          }}
          className="min-h-11 min-w-0 flex-[1_1_12rem] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
          placeholder={placeholder || "이미지 URL 입력 또는 붙여넣기"} />
        {insert && <button type="button" className="action-secondary min-h-11" disabled={disabled || !value.trim()} onClick={insert}>URL 삽입</button>}
        <CopyImageAddress label={label} url={value} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-dashed border-slate-300 p-2.5 dark:border-slate-600">
        <input ref={picker} type="file" accept={policy?.formats.map(format => 'image/' + format).join(',') || 'image/*'} aria-label={label + " 파일 선택"}
          id={id.replace(/-url$/, "") + "-upload"} hidden multiple={multiple} disabled={disabled}
          onChange={event => {
            const files = Array.from(event.target.files || []);
            event.target.value = "";
            receive(files);
          }} />
        <button type="button" disabled={disabled} onClick={() => picker.current?.click()}
          aria-label={label + " 파일 선택"} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-slate-100 px-3 text-sm font-medium hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600">
          <ImagePlus size={16} aria-hidden="true" />파일 선택
        </button>
        <div className="min-w-0 flex-[1_1_12rem] text-xs leading-5 text-slate-600 dark:text-slate-300">
          <p>{multiple ? "여러 장 선택 · " : ""}여기에 끌어놓거나 붙여넣기</p>
          <p>{policy ? formatNames(policy.formats) + ' · 파일당 ' + policy.maxBytes / 1024 / 1024 + 'MiB' : '파일을 선택할 때 업로드 설정을 확인합니다.'}</p>
        </div>
      </div>
      {value && !managedImage(value) && /^https?:\/\//i.test(value) && !value.startsWith(SITE_URL + "/") &&
        <p className="mt-2 text-xs leading-5">저장하면 원본을 내려받아 사이트의 이미지 주소로 바꿉니다.</p>}
    </div>
  );
}

function usePreview(value: string) {
  const [preview, setPreview] = useState({ url: "", src: "" });
  useEffect(() => {
    let ignore = false;
    if (managedImage(value) || /^\/images\/|^\/favicon\.svg$/.test(value)) {
      adminImageUrl(value).then(src => {
        if (!ignore) setPreview({ url: value, src });
      }).catch(() => {
        if (!ignore) setPreview({ url: value, src: "" });
      });
    }
    return () => { ignore = true; };
  }, [value]);

  return preview;
}

export function AdminThumbnail({ src, alt, className }: { src: string; alt: string; className: string }) {
  const preview = usePreview(src);
  if (preview.url !== src || !preview.src) {
    return <span className={className + " grid place-items-center bg-slate-100 text-slate-700"}>{alt.slice(0, 1)}</span>;
  }
  return <Image src={preview.src} width={60} height={60} alt={alt} unoptimized className={className} />;
}

export default function ImageField(props: ImageInputProps) {
  const { value, label, onChange } = props;
  const preview = usePreview(value);
  const [upload, setUpload] = useState<{ file: File; progress: number; message?: string }>();
  const active = useRef(false);
  const ticket = useRef(0);
  useEffect(() => () => { ticket.current++; }, []);

  const start = async (file: File) => {
    if (active.current) return;
    active.current = true;
    const revision = ++ticket.current;
    setUpload({ file, progress: 0 });
    try {
      const url = await uploadAdminImage(file, progress => {
        if (revision === ticket.current) setUpload({ file, progress });
      });
      if (revision !== ticket.current) return;
      onChange(url);
      setUpload(undefined);
    } catch (error) {
      if (revision === ticket.current) setUpload({ file, progress: 0, message: error instanceof Error ? error.message : "업로드에 실패했습니다." });
    } finally {
      active.current = false;
    }
  };
  return (
    <div className="min-w-0 text-slate-800 dark:text-slate-100" data-upload-pending={upload ? "" : undefined}>
      <ImagePicker {...props} disabled={props.disabled || Boolean(upload && !upload.message)}
        onChange={url => { setUpload(undefined); onChange(url); }} onFiles={files => void start(files[0])} />
      {upload && (upload.message ? (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-300">
          {upload.message}
          <button type="button" className="underline" onClick={() => void start(upload.file)}>다시 시도</button>
          <button type="button" className="underline" onClick={() => setUpload(undefined)}>닫기</button>
        </div>
      ) : <p role="status" className="mt-2 text-xs">업로드 중 {upload.progress}%</p>)}
      {value && preview.url === value && (preview.src ? (
        <Image src={preview.src} width={320} height={180} alt={label + " 미리보기"} unoptimized
          className="mt-3 h-28 w-full rounded-md bg-slate-100 object-contain dark:bg-slate-900" />
      ) : <p className="mt-2 text-sm">미리보기를 불러올 수 없습니다.</p>)}
    </div>
  );
}
