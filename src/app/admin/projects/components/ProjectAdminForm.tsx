"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import { Plus, Search, Sparkles, Tag, X } from "lucide-react";
import ImageField from "../../components/ImageField";
import { guardUploads } from "../../components/media-upload";
import { authApi } from "@/lib/api";
import type {
  Dispatch,
  FormEvent,
  SetStateAction,
} from "react";
import type { AdminProjectForm, AdminTagOption } from "@/types";
import type { BlockEditorValue } from "@/utils/block-content";
import { ensureApiSuccess, getErrorMessage } from "@/utils/api-response";
import SummaryLengthHint from "../../components/SummaryLengthHint";
import SearchMetadataFields from "../../components/SearchMetadataFields";
import EditorToolbar from "../../components/EditorToolbar";
import { handleEditorFormKeyDown } from "../../components/editor-form-keyboard";
import { requiresStartDate } from "./project-form";
import { preprocessProjectContentForAI } from "./projectFormUtils";

const BlockContentEditor = dynamic(
  () => import("../../components/BlockContentEditor"),
  { ssr: false }
);

interface ProjectAdminFormProps {
  formData: AdminProjectForm;
  setFormData: Dispatch<SetStateAction<AdminProjectForm>>;
  isDarkMode: boolean;
  availableTags: AdminTagOption[];
  selectedTags: AdminTagOption[];
  showTagDropdown: boolean;
  tagSearchQuery: string;
  isSubmitting: boolean;
  onTitleChange: (title: string) => void;
  onContentChange: (content: string, blockValue?: BlockEditorValue) => void;
  onImageUpload: (file: File) => Promise<string>;
  onToggleTag: (tag: AdminTagOption) => void;
  onTagDropdownChange: Dispatch<SetStateAction<boolean>>;
  onTagSearchQueryChange: Dispatch<SetStateAction<string>>;
  onGenerateSummary: (content: string, techTags: string[]) => Promise<string>;
  onGenerateKeywords: (content: string, techTags: string[]) => Promise<string>;
  onSubmit: () => Promise<void>;
}

export default function ProjectAdminForm({
  formData,
  setFormData,
  isDarkMode,
  availableTags,
  selectedTags,
  showTagDropdown,
  tagSearchQuery,
  isSubmitting,
  onTitleChange,
  onContentChange,
  onImageUpload,
  onToggleTag,
  onTagDropdownChange,
  onTagSearchQueryChange,
  onGenerateSummary,
  onGenerateKeywords,
  onSubmit,
}: ProjectAdminFormProps) {
  const filteredTags = availableTags.filter((tag) =>
    tag.name.toLowerCase().includes(tagSearchQuery.toLowerCase())
  );
  const techTags = selectedTags.map(tag => tag.name);
  const aiContent = formData.content_text || formData.content;
  const isAiDisabled = aiContent.trim().length === 0;
  const toggleBaseClass =
    "relative inline-flex h-9 w-14 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900";
  const toggleThumbClass =
    "inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform";

  const handleGenerateAll = async () => {
    try {
      const content = preprocessProjectContentForAI(aiContent, formData.title);
      const response = await authApi.generateSummary(content, true, techTags);
      const { data } = ensureApiSuccess(response, "AI 요약 & 키워드 생성에 실패했습니다.");
      if (!data) throw new Error("요약과 키워드 생성 결과를 받지 못했습니다.");

      setFormData((prev) => ({
        ...prev,
        excerpt: data.summary || prev.excerpt,

        meta_keywords: data.keywordsString || prev.meta_keywords,
      }));
    } catch (error) {
      toast.error(getErrorMessage(error, "AI 요약 & 키워드 생성에 실패했습니다."));
    }
  };

  const updateGallery = (id: string, field: 'image_url' | 'alt_text', value: string) => {
    setFormData(prev => ({
      ...prev,
      gallery: prev.gallery?.map(item => item.key === id ? { ...item, [field]: value } : item),
    }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isSubmitting) void onSubmit();
  };

  return (
    <form
      onSubmitCapture={guardUploads}
      onSubmit={handleSubmit}
      onKeyDownCapture={handleEditorFormKeyDown}
      className="min-h-screen bg-slate-50 dark:bg-slate-900"
    >
      <div className="mx-auto max-w-[1440px] sm:px-6 sm:py-6 lg:px-8">
        <EditorToolbar
          title={formData.title.trim() || "새 프로젝트"}
          listHref="/admin/projects"
          published={formData.is_published}
          pending={isSubmitting}
        />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                기본 정보
              </h2>
              <div className="mb-4">
                <label htmlFor="project-title" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  제목 <span aria-hidden="true">*</span>
                </label>
                <input
                  id="project-title"
                  type="text"
                  required
                  pattern=".*\S.*"
                  value={formData.title}
                  onChange={(event) => onTitleChange(event.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400"
                  placeholder="프로젝트 제목을 입력하세요"
                />
              </div>
              <div className="mb-4">
                <label htmlFor="project-slug" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  슬러그 (URL)
                </label>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    /projects/
                  </span>
                  <input
                    id="project-slug"
                    type="text"
                    value={formData.slug}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        slug: event.target.value,
                      }))
                    }
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
                    placeholder="project-slug"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="project-description" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  한 줄 소개 (선택)
                </label>
                <textarea
                  id="project-description"
                  value={formData.description}
                  onChange={(event) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  rows={3}
                  className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400"
                  placeholder="프로젝트의 목적과 핵심 결과를 짧게 적어주세요."
                />
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 id="project-content-label" className="text-lg font-semibold text-slate-900 dark:text-white">
                  상세 내용
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {aiContent.trim().length.toLocaleString("ko-KR")}자
                </span>
              </div>
              <BlockContentEditor
                labelId="project-content-label"
                value={formData.content_json}
                legacyMarkdown={formData.content}
                isDarkMode={isDarkMode}
                onImageUpload={onImageUpload}
                onChange={(value) => onContentChange(value.markdown, value)}
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
                링크 정보
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="project-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    프로젝트 URL
                  </label>
                  <input
                    id="project-url"
                    type="url"
                    value={formData.project_url}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        project_url: event.target.value,
                      }))
                    }
                    className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400"
                    placeholder="https://example.com"
                  />
                </div>
                <div>
                  <label htmlFor="project-github-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    GitHub URL
                  </label>
                  <input
                    id="project-github-url"
                    type="url"
                    value={formData.github_url}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        github_url: event.target.value,
                      }))
                    }
                    className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400"
                    placeholder="https://github.com/username/repo"
                  />
                </div>
                <div className="md:col-span-2">
                  <ImageField id="project-image-url" label="대표 이미지" value={formData.featured_image}
                    disabled={isSubmitting} maxLength={4096} onChange={value => setFormData(prev => ({ ...prev, featured_image: value }))} />
                </div>
                <div className="md:col-span-2">
                  <ImageField id="project-thumbnail-url" label="목록 미리보기 (선택)" value={formData.thumbnail_image}
                    disabled={isSubmitting} maxLength={4096} onChange={value => setFormData(prev => ({ ...prev, thumbnail_image: value }))} />
                </div>
                <section aria-label="프로젝트 갤러리" className="space-y-4 md:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">프로젝트 갤러리</h3>
                    <button type="button" className="action-secondary" disabled={isSubmitting || (formData.gallery?.length ?? 0) >= 30}
                      onClick={() => {
                        const item = { key: crypto.randomUUID(), image_url: "", alt_text: "" };
                        setFormData(prev => ({ ...prev, gallery: [...prev.gallery ?? [], item] }));
                      }}>갤러리 이미지 추가</button>
                  </div>
                  {formData.gallery?.map((photo, index) => (
                    <div key={photo.key} className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-600">
                      <ImageField id={"gallery-" + index + "-url"} label={"갤러리 이미지 " + (index + 1)}
                        value={photo.image_url} disabled={isSubmitting} maxLength={4096}
                        onChange={value => updateGallery(photo.key, "image_url", value)} />
                      <div className="flex gap-2">
                        <input type="text" aria-label={"갤러리 설명 " + (index + 1)} placeholder="이미지 설명 (선택)"
                          className="field-input min-w-0 flex-1" maxLength={255} value={photo.alt_text}
                          onChange={event => updateGallery(photo.key, "alt_text", event.target.value)} />
                        <button className="action-secondary" type="button" disabled={isSubmitting}
                          onClick={() => setFormData(prev => ({ ...prev, gallery: prev.gallery?.filter(item => item.key !== photo.key) }))}>제거</button>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
            </div>
          </div>
          <div className="space-y-5 xl:sticky xl:top-[calc(var(--admin-header-height)+5.5rem)] xl:self-start">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                공개 설정
              </h3>
              <div className="space-y-4">
                {[
                  {
                    key: "is_published" as const,
                    label: formData.is_published ? "공개" : "비공개",
                    description: formData.is_published
                      ? "프로젝트가 즉시 공개됩니다."
                      : "비공개로 저장됩니다.",
                  },
                  {
                    key: "is_featured" as const,
                    label: formData.is_featured
                      ? "대표 프로젝트"
                      : "일반 프로젝트",
                    description: formData.is_featured
                      ? "메인 페이지에 표시됩니다."
                      : "일반 프로젝트로 저장됩니다.",
                  },
                  {
                    key: "is_operating" as const,
                    label: "서비스 운영 중",
                    description: "개발 상태와 별도로 운영 중임을 표시합니다.",
                  },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {item.label}
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          [item.key]: !prev[item.key],
                        }))
                      }
                      aria-label={`${item.label} 전환`}
                      className={`${toggleBaseClass} ${
                        formData[item.key] ? "toggle-bg-on" : "toggle-bg-off"
                      }`}
                    >
                      <span
                        className={`${toggleThumbClass} ${
                          formData[item.key] ? "translate-x-7" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                ))}
                <label className="block text-sm font-medium">
                  개발 상태
                  <select className="field-input mt-2 w-full" value={formData.status} onChange={event =>
                    setFormData(prev => ({ ...prev, status: event.target.value as AdminProjectForm['status'] }))}>
                    <option value="planned">기획 단계</option>
                    <option value="in_progress">진행 중</option>
                    <option value="on_hold">진행 보류</option>
                    <option value="completed">개발 완료</option>
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  기간 표시명
                  <input className="field-input mt-2 w-full" maxLength={80} value={formData.period_label} placeholder="개발 기간"
                    onChange={event => setFormData(prev => ({ ...prev, period_label: event.target.value }))} />
                </label>
                <label className="block text-sm font-medium">
                  대표 프로젝트 표시 순서
                  <input className="field-input mt-2 w-full" type="number" min={0} max={2147483647} step={1}
                    value={formData.display_order} onChange={event => setFormData(prev => ({ ...prev, display_order: Number(event.target.value) }))} />
                  <span className="muted-text mt-1 block text-xs">작은 수부터 표시하며 같은 값이면 최근 등록한 프로젝트가 먼저 나옵니다.</span>
                </label>
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">이전 GIF 표지 주소 관리</summary>
                  <label className="mt-3 block">
                    이전 GIF 파일명
                    <input className="field-input mt-2 w-full" maxLength={68} value={formData.legacy_cover_file}
                      pattern="[a-f0-9]{64}[.]gif" placeholder="64자리 파일명.gif"
                      onChange={event => setFormData(prev => ({ ...prev, legacy_cover_file: event.target.value.trim() }))} />
                  </label>
                  <p className="muted-text mt-2 break-words text-xs leading-5">/api/project-covers/ 뒤의 파일명을 입력하세요. 현재 공개된 표지와 같은 이미지일 때만 연결하며, 비우면 연결을 해제합니다.</p>
                </details>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between xl:flex-col xl:items-stretch">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  프로젝트 설정
                </h3>
                <button
                  type="button"
                  onClick={handleGenerateAll}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-green-300 px-3 text-sm font-medium text-green-600 transition-colors hover:bg-green-50 hover:text-green-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-green-600 dark:text-green-400 dark:hover:bg-green-900/20 dark:hover:text-green-200"
                  disabled={isAiDisabled}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>AI 요약 & 키워드 생성</span>
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="project-summary" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      프로젝트 요약
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const summary = await onGenerateSummary(aiContent, techTags);
                        if (summary) {
                          setFormData((prev) => ({
                            ...prev,
                            excerpt: summary,

                          }));
                        }
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:text-blue-200"
                      disabled={isAiDisabled}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>AI 요약</span>
                    </button>
                  </div>
                  <textarea
                    id="project-summary"
                    value={formData.excerpt}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        excerpt: value,

                      }));
                    }}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white text-sm"
                    placeholder="프로젝트 요약을 입력하세요."
                  />
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      요약을 비우면 한 줄 소개를 표시합니다. 둘 다 비우면 사이트 콘텐츠에서 정한 길이로 본문을 요약합니다. 본문도 없으면 검색용 설명을 사용합니다.
                    </span>
                    <SummaryLengthHint length={formData.excerpt.length} />
                  </div>
                </div>
                <SearchMetadataFields
                  value={formData}
                  onChange={(change) => setFormData((prev) => ({ ...prev, ...change }))}
                />
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="project-keywords" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      메타 키워드
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const keywords = await onGenerateKeywords(aiContent, techTags);
                        if (keywords) {
                          setFormData((prev) => ({
                            ...prev,
                            meta_keywords: keywords,
                          }));
                        }
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-xs text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:text-blue-200"
                      disabled={isAiDisabled}
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>AI 키워드</span>
                    </button>
                  </div>
                  <input
                    id="project-keywords"
                    type="text"
                    value={formData.meta_keywords || ""}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        meta_keywords: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white text-sm"
                    placeholder="키워드1, 키워드2, ..."
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    검색 엔진 최적화를 위한 키워드입니다. (선택사항)
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  태그 선택
                </h3>
                <Link
                  href="/admin/tags?type=project"
                  className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-900 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:text-blue-300"
                >
                  <Tag className="w-4 h-4" />
                  <span>태그 관리</span>
                </Link>
              </div>
              <div className="project-tag-dropdown relative">
                <button
                  type="button"
                  onClick={() => onTagDropdownChange(!showTagDropdown)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white text-left flex items-center justify-between"
                >
                  <span>프로젝트 태그 선택...</span>
                  <Plus
                    className={`w-4 h-4 transition-transform ${
                      showTagDropdown ? "rotate-45" : ""
                    }`}
                  />
                </button>
                {showTagDropdown && (
                  <div
                    className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="p-3 border-b border-slate-200 dark:border-slate-700">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          aria-label="프로젝트 태그 검색"
                          placeholder="프로젝트 태그 검색..."
                          value={tagSearchQuery}
                          onChange={(event) =>
                            onTagSearchQueryChange(event.target.value)
                          }
                          className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white text-sm"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredTags.length > 0 ? (
                        filteredTags.map((tag) => {
                          const isSelected = selectedTags.some(
                            (selected) => selected.id === tag.id
                          );
                          return (
                            <button
                              key={`dropdown-${tag.id}`}
                              type="button"
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onToggleTag(tag);
                              }}
                              className={`w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-between ${
                                isSelected ? "bg-blue-50 dark:bg-blue-900/20" : ""
                              }`}
                            >
                              <div className="flex items-center space-x-3">
                                <div
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: tag.color }}
                                ></div>
                                <span className="text-sm text-slate-700 dark:text-slate-300">
                                  {tag.name}
                                </span>
                              </div>
                              {isSelected && (
                                <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                              )}
                            </button>
                          );
                        })
                      ) : (
                        <div className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 text-center">
                          검색 결과가 없습니다.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {selectedTags.map((tag, index) => (
                    <span
                      key={`selected-${tag.id}-${index}`}
                      className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium text-white"
                      style={{ backgroundColor: tag.color || "#3b82f6" }}
                    >
                      <span>{tag.name}</span>
                      <button
                        type="button"
                        onClick={() => onToggleTag(tag)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                        aria-label={`${tag.name} 태그 제거`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
                프로젝트 기간
              </h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="project-start-date" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    시작일 {requiresStartDate(formData.status) && <span aria-hidden="true">*</span>}
                  </label>
                  <input
                    id="project-start-date"
                    type="date"
                    required={requiresStartDate(formData.status)}
                    value={formData.start_date}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        start_date: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="project-end-date" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    종료일 {formData.status === 'completed' && <span aria-hidden="true">*</span>}
                  </label>
                  <input
                    id="project-end-date"
                    type="date"
                    required={formData.status === 'completed'}
                    value={formData.status === 'in_progress' ? '' : formData.end_date}
                    onChange={(event) =>
                      setFormData((prev) => ({
                        ...prev,
                        end_date: event.target.value,
                      }))
                    }
                    disabled={formData.status === 'in_progress'}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
