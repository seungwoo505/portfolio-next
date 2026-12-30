"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { authApi } from "@/lib/api";
import type { AdminProjectForm, AdminTagOption } from "@/types";
import { ensureApiSuccess, getErrorMessage } from "@/utils/api-response";
import ProjectAdminForm from "../components/ProjectAdminForm";
import {
  fetchProjectTagOptions,
  generateProjectAIKeywords,
  generateProjectAISummary,
  generateProjectSlug,
  uploadProjectImage,
} from "../components/projectFormUtils";

const initialFormData: AdminProjectForm = {
  title: "",
  slug: "",
  description: "",
  content: "",
  content_json: null,
  content_html: "",
  content_text: "",
  excerpt: "",
  meta_title: "",
  meta_description: "",
  featured_image: "",
  thumbnail_image: "",
  project_url: "",
  github_url: "",
  tags: [],
  start_date: "",
  end_date: "",
  is_featured: false,
  is_published: false,
  status: "completed",
  is_operating: false,
  period_label: "",
  legacy_cover_file: "",
  display_order: 0,
  meta_keywords: "",
};

export default function NewProject() {
  const router = useRouter();
  const [formData, setFormData] = useState<AdminProjectForm>(initialFormData);
  const [availableTags, setAvailableTags] = useState<AdminTagOption[]>([]);
  const [selectedTags, setSelectedTags] = useState<AdminTagOption[]>([]);
  const [showTagDropdown, setShowTagDropdown] = useState(false);
  const [tagSearchQuery, setTagSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const checkDarkMode = () => {
      setIsDarkMode(document.documentElement.classList.contains("dark"));
    };
    checkDarkMode();
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    fetchProjectTagOptions()
      .then(setAvailableTags)
      .catch((error) => {
        toast.error(getErrorMessage(error, "태그 목록을 불러오는데 실패했습니다."));
      });
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showTagDropdown && !target.closest(".project-tag-dropdown")) {
        setShowTagDropdown(false);
        setTagSearchQuery("");
      }
    };

    if (showTagDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showTagDropdown]);

  useEffect(() => {
    if (showTagDropdown) {
      setTagSearchQuery("");
    }
  }, [showTagDropdown]);

  const handleTitleChange = (title: string) => {
    setFormData((prev) => ({
      ...prev,
      title,
      slug: generateProjectSlug(title),
    }));
  };

  const toggleTag = (tag: AdminTagOption) => {
    setSelectedTags((prev) => {
      const isSelected = prev.some((selected) => selected.id === tag.id);
      return isSelected
        ? prev.filter((selected) => selected.id !== tag.id)
        : [...prev, tag];
    });
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!formData.title.trim()) {
      toast.error("제목을 입력해주세요.");
      return;
    }

    const projectDescription =
      formData.description.trim() ||
      formData.excerpt.trim() ||
      (formData.content_text || (formData.content_json && formData.content ? formData.title : formData.content)).trim().slice(0, 220);

    if (!projectDescription) {
      toast.error("한 줄 소개를 입력해주세요.");
      return;
    }

    if (formData.status !== 'planned' && !formData.start_date) {
      toast.error("시작일을 입력해주세요.");
      return;
    }

    if (formData.status === 'completed' && !formData.end_date) {
      toast.error("종료일을 입력해주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const projectData = {
        title: formData.title,
        slug: formData.slug,
        description: projectDescription,
        content: formData.content,
        content_json: formData.content_json ?? null,
        content_html: formData.content_html || null,
        content_text: formData.content_text || null,
        excerpt: formData.excerpt || projectDescription,
        meta_title: formData.meta_title.trim() || null,
        meta_description: formData.meta_description.trim() || null,
        featured_image: formData.featured_image || null,
        thumbnail_image: formData.thumbnail_image.trim() || null,
        images: formData.gallery?.filter(item => item.image_url.trim()).map(({ image_url, alt_text }) => ({ image_url, alt_text })),
        project_url: formData.project_url || null,
        github_url: formData.github_url || null,
        tags: selectedTags.map((tag) => tag.name),
        start_date: formData.start_date || null,
        end_date: formData.status === 'in_progress' ? null : formData.end_date || null,
        is_featured: formData.is_featured,
        is_published: formData.is_published,
        status: formData.status,
        is_ongoing: formData.status === 'in_progress',
        is_operating: formData.is_operating,
        period_label: formData.period_label.trim() || null,
        legacy_cover_file: formData.legacy_cover_file.trim() || null,
        display_order: formData.display_order,
        meta_keywords: formData.meta_keywords || null,
      };

      const response = await authApi.post("/admin/projects", projectData);
      ensureApiSuccess(response, "프로젝트 생성에 실패했습니다.");
      toast.success("프로젝트가 성공적으로 생성되었습니다!");
      router.push("/admin/projects");
    } catch (error) {
      toast.error(getErrorMessage(error, "프로젝트 생성에 실패했습니다."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ProjectAdminForm
      formData={formData}
      setFormData={setFormData}
      isDarkMode={isDarkMode}
      availableTags={availableTags}
      selectedTags={selectedTags}
      showTagDropdown={showTagDropdown}
      tagSearchQuery={tagSearchQuery}
      isSubmitting={isSubmitting}
      onTitleChange={handleTitleChange}
      onContentChange={(content, blockValue) =>
        setFormData((prev) => ({
          ...prev,
          content,
          content_json: blockValue?.blocks ?? null,
          content_html: blockValue?.html ?? "",
          content_text: blockValue?.text ?? "",
        }))
      }
      onImageUpload={uploadProjectImage}
      onToggleTag={toggleTag}
      onTagDropdownChange={setShowTagDropdown}
      onTagSearchQueryChange={setTagSearchQuery}
      onGenerateSummary={(content, tags) =>
        generateProjectAISummary(formData.title, content, tags)
      }
      onGenerateKeywords={(content, tags) =>
        generateProjectAIKeywords(formData.title, content, tags)
      }
      onSubmit={handleSubmit}
    />
  );
}
