import Link from "next/link";
import { Save } from "lucide-react";

interface EditorToolbarProps {
  title: string;
  listHref: "/admin/blog" | "/admin/projects";
  published: boolean;
  pending: boolean;
}

export default function EditorToolbar({ title, listHref, published, pending }: EditorToolbarProps) {
  const saveLabel = pending ? "저장 중..." : published ? "공개로 저장" : "비공개로 저장";
  return (
    <div className="admin-editor-toolbar @container z-30 mb-6 rounded-lg border border-slate-200 bg-white p-2 shadow-sm sm:p-3 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2 @xl:flex-nowrap">
        <h1 className="sr-only @xl:not-sr-only @xl:min-w-0 @xl:flex-1 @xl:truncate @xl:text-lg @xl:font-semibold">
          {title}
        </h1>
        <span className={`mr-auto hidden min-h-8 items-center rounded-full px-3 text-xs font-medium @min-[16rem]:inline-flex ${published
          ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200"
          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>
          {published ? "공개" : "비공개"}
        </span>
        <Link
          href={listHref}
          aria-disabled={pending}
          tabIndex={pending ? -1 : undefined}
          onClick={event => { if (pending) event.preventDefault(); }}
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          취소
        </Link>
        <button
          type="submit"
          disabled={pending}
          aria-keyshortcuts="Meta+Enter Control+Enter"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 @sm:flex-none @sm:px-5"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saveLabel}</span>
        </button>
      </div>
    </div>
  );
}
