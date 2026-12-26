"use client";

import type { BlockNoteEditor } from "@blocknote/core";
import { FilePanelExtension } from "@blocknote/core/extensions";
import { FilePanel, FilePanelController, useBlockNoteEditor, useExtension, type FilePanelProps } from "@blocknote/react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { managedImage } from "@/lib/media";
import { CopyImageAddress, ImagePicker } from "./ImageField";
import { ImageQueue, type UploadRow } from "./image-queue";
import { imageFiles, type UploadImage } from "./media-upload";

type Placement = { block: string; where: "before" | "after" | "replace" };
type Insert = (items: File[] | string, placement?: Placement) => void;
const InsertImages = createContext<Insert>(() => {});

function BodyPicker({ blockId, disabled }: { blockId?: string; disabled?: boolean }) {
  const [url, setUrl] = useState("");
  const insert = useContext(InsertImages);
  const panel = useExtension(FilePanelExtension);
  const choose = (items: File[] | string) => {
    if (typeof items === "string" && !/^(?:https:\/\/[^/\s]+\/?|\/(?!\/))/i.test(items)) {
      toast.error("HTTPS 이미지 주소 또는 사이트 경로를 입력해 주세요.");
      return;
    }
    insert(items, blockId ? { block: blockId, where: "replace" } : undefined);
    setUrl("");
    if (blockId) panel.closeMenu();
  };
  return <ImagePicker id={blockId ? "block-image-url" : "body-image-url"} label="본문 이미지" multiple
    disabled={disabled} value={url} onChange={setUrl} onFiles={choose} insert={() => choose(url.trim())} />;
}

function ImagePanel(props: FilePanelProps) {
  const editor = useBlockNoteEditor();
  if (editor.getBlock(props.blockId)?.type !== "image") return <FilePanel {...props} />;
  return (
    <div className="w-[min(24rem,88vw)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-600 dark:bg-slate-800">
      <BodyPicker blockId={props.blockId} />
    </div>
  );
}

function currentPosition(editor: BlockNoteEditor): Placement {
  const { block } = editor.getTextCursorPosition();
  return { block: block.id, where: Array.isArray(block.content) && !block.content.length ? "before" : "after" };
}

function savedImages(editor: BlockNoteEditor) {
  const list: string[] = [];
  editor.forEachBlock(block => {
    if (block.type === "image" && managedImage(block.props.url)) list.push(block.props.url);
    return true;
  });
  return list;
}

type Props = {
  container: HTMLDivElement | null;
  upload: UploadImage;
  ready: boolean;
};

export default function EditorImageTools({ container, upload, ready }: Props) {
  const editor = useBlockNoteEditor();
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [queue] = useState(() => new ImageQueue(upload, (id, url) => {
    if (editor.getBlock(id)?.type === "image") editor.updateBlock(id, { props: { url } });
  }, setRows));

  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      const next = savedImages(editor);
      setUrls(before => next.length === before.length && next.every((url, i) => url === before[i]) ? before : next);
    };
    refresh();
    const stop = editor.onChange(refresh);
    return () => { stop(); queue.clear(); };
  }, [editor, queue, ready]);

  const insert = useCallback<Insert>((items, target = currentPosition(editor)) => {
    if (!ready || !editor.getBlock(target.block)) return;
    if (typeof items === "string") {
      if (target.where === "replace") {
        queue.cancel(target.block);
        editor.updateBlock(target.block, { props: { url: items } });
      } else {
        editor.insertBlocks([{ type: "image", props: { url: items } }], target.block, target.where);
      }
      return;
    }

    // 업로드보다 먼저 블록 ID를 확보해 응답 순서와 현재 커서에 영향을 받지 않는다.
    const replace = target.where === "replace";
    const blocks = items.slice(replace ? 1 : 0).map(file => ({ type: "image" as const, props: { name: file.name } }));
    const ids = blocks.length ? editor.insertBlocks(blocks, target.block, target.where === "before" ? "before" : "after")
      .map(block => block.id as string) : [];
    if (replace) ids.unshift(target.block);
    queue.add(items.map((file, index) => ({ id: ids[index], file })));
  }, [editor, queue, ready]);

  useEffect(() => {
    const element = editor.domElement;
    if (!element || !ready) return;
    const receive = (event: ClipboardEvent | DragEvent) => {
      const transfer = "clipboardData" in event ? event.clipboardData : event.dataTransfer;
      const files = transfer && imageFiles(transfer);
      if (!files?.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-id]") : null;
      const block = target?.dataset.id;
      if (target && block && "clientY" in event && editor.getBlock(block)) {
        const rect = target.getBoundingClientRect();
        insert(files, { block, where: event.clientY < rect.top + rect.height / 2 ? "before" : "after" });
      } else insert(files);
    };
    const accept = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    element.addEventListener("paste", receive, true);
    element.addEventListener("drop", receive, true);
    element.addEventListener("dragover", accept, true);
    return () => {
      element.removeEventListener("paste", receive, true);
      element.removeEventListener("drop", receive, true);
      element.removeEventListener("dragover", accept, true);
    };
  }, [editor, insert, ready]);

  const done = rows.filter(row => row.state === "done").length;
  const remove = (id: string) => {
    queue.cancel(id);
    const block = editor.getBlock(id);
    if (block?.type === "image" && !block.props.url) editor.removeBlocks([id]);
  };

  return (
    <InsertImages.Provider value={insert}>
      <FilePanelController filePanel={ImagePanel} />
      {container && createPortal(
        <div className="border-b border-slate-200 p-3 text-slate-800 dark:border-slate-600 dark:text-slate-100">
          <BodyPicker disabled={!ready} />
          {rows.length > 0 && (
            <section className="mt-3 space-y-2 text-xs" data-upload-pending={done < rows.length ? "" : undefined} aria-label="본문 이미지 업로드">
              <div className="flex justify-between">
                <span role="status">{done} / {rows.length}장 완료</span>
                {done === rows.length && <button type="button" onClick={() => { queue.clear(); setRows([]); }}>완료 목록 닫기</button>}
              </div>
              {rows.map(row => (
                <div key={row.id} data-upload-state={row.state} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate" title={row.name}>{row.name}</span>
                  {row.state === "failed" ? (
                    <>
                      <span role="alert" className="text-red-700 dark:text-red-300">{row.error}</span>
                      <button type="button" className="min-h-9 underline" onClick={() => queue.retry(row.id)}>다시 시도</button>
                      <button type="button" className="min-h-9 underline" onClick={() => remove(row.id)}>제거</button>
                    </>
                  ) : (
                    <>
                      <progress max={100} value={row.progress} aria-label={row.name} className="h-2 w-24 accent-blue-600" />
                      <span className="w-14 text-right tabular-nums">{row.state === "waiting" ? "대기" : row.progress + "%"}</span>
                    </>
                  )}
                </div>
              ))}
            </section>
          )}
          {urls.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium">본문 이미지 주소 {urls.length}개</summary>
              {urls.map((url, index) => (
                <div key={index} className="mt-2 flex min-w-0 items-center gap-2">
                  <span className="min-w-0 flex-1 select-all break-all text-xs">{url}</span>
                  <CopyImageAddress url={url} label={"본문 이미지 " + (index + 1)} />
                </div>
              ))}
            </details>
          )}
        </div>, container
      )}
    </InsertImages.Provider>
  );
}
