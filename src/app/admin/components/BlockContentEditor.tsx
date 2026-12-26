"use client";

import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { useEffect, useRef, useState } from "react";
import { ko } from "@blocknote/core/locales";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import EditorImageTools from "./EditorImageTools";
import { adminImageUrl, type UploadImage } from "./media-upload";
import type { BlockEditorValue } from "@/utils/block-content";
import {
  extractPlainTextFromBlocks,
  serializeEditorContent,
  getInitialBlockContent,
  type BlockContent,
} from "@/utils/block-content";

interface BlockContentEditorProps {
  labelId: string;
  required?: boolean;
  validationError?: { message: string };
  value: unknown;
  legacyMarkdown: string;
  isDarkMode: boolean;
  onChange: (value: BlockEditorValue) => void;
  onImageUpload: UploadImage;
}

export default function BlockContentEditor({
  labelId,
  required = false,
  validationError,
  value,
  legacyMarkdown,
  isDarkMode,
  onChange,
  onImageUpload,
}: BlockContentEditorProps) {
  const initialContentRef = useRef<BlockContent | null>(null);
  const [tools, setTools] = useState<HTMLDivElement | null>(null);
  const sourceRef = useRef({ value, legacyMarkdown });
  const readyRef = useRef(false);
  const lastDocumentRef = useRef("");
  const [initialization, setInitialization] = useState<"loading" | "ready" | "error">("loading");
  if (!initialContentRef.current) {
    initialContentRef.current = getInitialBlockContent(value, "");
  }

  const editor = useCreateBlockNote(
    {
      initialContent: initialContentRef.current,
      dictionary: {
        ...ko,
        placeholders: { ...ko.placeholders, default: "글을 쓰거나 / 키로 메뉴를 여세요." },
      },
      uploadFile: file => onImageUpload(file),
      resolveFileUrl: adminImageUrl,
      domAttributes: {
        editor: {
          role: "textbox",
          "aria-labelledby": labelId,
          "aria-multiline": "true",
          ...(required && { "aria-required": "true" }),
        },
      },
    },
    []
  );

  useEffect(() => {
    if (readyRef.current) return;
    try {
      const source = sourceRef.current;
      const blocks = getInitialBlockContent(
        source.value,
        source.legacyMarkdown,
        (markdown) => editor.tryParseMarkdownToBlocks(markdown)
      );
      // 가져오는 동안 발생한 onChange는 저장된 원문에 전파하지 않는다.
      editor.replaceBlocks(editor.document, blocks);
      lastDocumentRef.current = JSON.stringify(editor.document);
      readyRef.current = true;
      setInitialization("ready");
    } catch {
      setInitialization("error");
    }
  }, [editor]);

  const errorId = `${labelId}-error`;
  useEffect(() => {
    const editable = editor.domElement;
    if (!editable) return;
    editable.setAttribute("aria-invalid", String(Boolean(validationError)));
    if (validationError) {
      editable.setAttribute("aria-describedby", errorId);
      if (initialization === "ready") editable.focus();
    } else {
      editable.removeAttribute("aria-describedby");
    }
  }, [editor, errorId, initialization, validationError]);

  const emitChange = () => {
    if (!readyRef.current) return;
    const blocks = editor.document as BlockContent;
    const serialized = JSON.stringify(blocks);
    if (serialized === lastDocumentRef.current) return;
    lastDocumentRef.current = serialized;
    onChange({
      blocks,
      ...serializeEditorContent(editor, blocks),
      text: extractPlainTextFromBlocks(blocks),
    });
  };

  return (
    <div className="blog-block-editor overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-slate-600 dark:bg-slate-800">
      {initialization === "error" && (
        <p role="alert" className="p-4 text-sm text-red-600 dark:text-red-400">
          기존 본문을 불러오지 못했습니다. 원문은 유지됩니다. 새로고침 후 다시 시도해주세요.
        </p>
      )}
      <div ref={setTools} />
      <BlockNoteView
        filePanel={false}
        editor={editor}
        theme={isDarkMode ? "dark" : "light"}
        editable={initialization === "ready"}
        onChange={emitChange}
      >
        <EditorImageTools container={tools} upload={onImageUpload} ready={initialization === "ready"} />
      </BlockNoteView>
      {validationError && (
        <p id={errorId} className="px-4 pb-3 text-sm text-red-600 dark:text-red-400">
          {validationError.message}
        </p>
      )}
    </div>
  );
}
