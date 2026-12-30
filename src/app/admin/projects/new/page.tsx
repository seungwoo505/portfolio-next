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
import { initialFormData, projectFormError, projectPayload } from "../components/project-form";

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
    const error = projectFormError(formData);
    if (error) {
      toast.error(error);
      return;
    }

    setIsSubmitting(true);
    try {
      const projectData = projectPayload(formData, selectedTags);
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
