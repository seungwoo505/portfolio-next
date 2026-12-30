"use client";
import { AdminThumbnail } from "../components/ImageField";
import { managedImage } from "@/lib/media";
import { adminTime } from '@/lib/admin-time';
import Link from "next/link";
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ProjectCoverImage from '@/components/ProjectCoverImage';
import { useAdmin } from '@/contexts/AdminContext';
import ConfirmModal from '@/components/ConfirmModal';
import toast from 'react-hot-toast';
import { 
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Star
} from 'lucide-react';
import { authApi } from '@/lib/api';
import { isViewCount } from '@/lib/content-summary';
import { fetchAllPages } from '@/lib/paginated-api';
import { Project } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import {
  AdminErrorState,
  AdminEmptyState,
  AdminListSkeleton,
  AdminPageLoading,
} from '../components/AdminState';
type AdminProject = Project & { auto_summary?: string };

function projectDescription(project: AdminProject) {
  return project.excerpt?.trim() || project.description?.trim() || project.auto_summary || '설명이 없습니다.';
}

/**
 * @description 프로젝트를 검색·필터링·관리할 수 있는 관리자 페이지입니다.
 * @returns {JSX.Element} 프로젝트 관리 페이지 컴포넌트.
 */
export default function ProjectsPage() {
  const { isAuthenticated, isLoading } = useAdmin();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [featuredFilter, setFeaturedFilter] = useState<'all' | 'featured' | 'not-featured'>('all');
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; projectSlug: string | null }>({
    isOpen: false,
    projectSlug: null
  });
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/admin-login');
    }
  }, [isAuthenticated, isLoading, router]);
  const fetchProjects = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoading(true);
      setLoadError(null);
      const response = await fetchAllPages<AdminProject>(
        ({ page, limit }) => authApi.get('/admin/projects', { page, limit }),
        { pageSize: 100 }
      );
      ensureApiSuccess(response, '프로젝트를 가져오는데 실패했습니다.');
      setProjects(response.data || []);
    } catch (error) {
      const errorMessage = getErrorMessage(error, '프로젝트를 가져오는데 실패했습니다.');
      setLoadError(errorMessage);
      toast.error(errorMessage);
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);
  useEffect(() => {
    /**
     * @description 창 포커스를 다시 얻으면 프로젝트 목록을 갱신합니다.
     * @returns {void}
     */
    const handleFocus = () => {
      fetchProjects();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchProjects]);
  /**
   * @description 삭제 확인 모달을 엽니다.
   * @param {string} projectSlug 삭제할 프로젝트 슬러그.
   * @returns {void}
   */
  const openDeleteModal = (projectSlug: string) => {
    setDeleteModal({ isOpen: true, projectSlug });
  };
  const closeDeleteModal = () => {
    setDeleteModal({ isOpen: false, projectSlug: null });
  };
  /**
   * @description 선택한 프로젝트를 삭제합니다.
   * @returns {Promise<void>}
   */
  const deleteProject = async () => {
    if (!deleteModal.projectSlug) return;
    try {
      const response = await authApi.delete(`/admin/projects/slug/${encodeURIComponent(deleteModal.projectSlug)}`);
      ensureApiSuccess(response, '프로젝트 삭제에 실패했습니다.');
      setProjects(prev => prev.filter(project => project.slug !== deleteModal.projectSlug));
      toast.success('프로젝트가 삭제되었습니다.');
    } catch (error) {
      toast.error(getErrorMessage(error, '프로젝트 삭제에 실패했습니다.'));
    }
  };
  /**
   * @description 프로젝트 게시 상태를 전환합니다.
   * @param {string} projectSlug 대상 프로젝트 슬러그.
   * @param {boolean} currentStatus 현재 게시 상태.
   * @returns {Promise<void>}
   */
  const togglePublishStatus = async (projectSlug: string, currentStatus: boolean) => {
    try {
      const normalizedCurrentStatus = Boolean(currentStatus);
      const newStatus = !normalizedCurrentStatus;
      const response = await authApi.put(`/admin/projects/slug/${encodeURIComponent(projectSlug)}`, {
        is_published: newStatus
      });
      ensureApiSuccess(response, '프로젝트 상태 변경에 실패했습니다.');
      await fetchProjects();
      toast.success('프로젝트 상태가 변경되었습니다.');
    } catch (error) {
      toast.error(getErrorMessage(error, '프로젝트 상태 변경에 실패했습니다.'));
    }
  };
  /**
   * @description 프로젝트 대표 상태를 전환합니다.
   * @param {string} projectSlug 대상 프로젝트 슬러그.
   * @param {boolean} currentStatus 현재 대표 상태.
   * @returns {Promise<void>}
   */
  const toggleFeaturedStatus = async (projectSlug: string, currentStatus: boolean) => {
    try {
      const normalizedCurrentStatus = Boolean(currentStatus);
      const newStatus = !normalizedCurrentStatus;
      const response = await authApi.put(`/admin/projects/slug/${encodeURIComponent(projectSlug)}`, {
        is_featured: newStatus
      });
      ensureApiSuccess(response, '프로젝트 대표 상태 변경에 실패했습니다.');
      await fetchProjects();
      toast.success('프로젝트 대표 상태가 변경되었습니다.');
    } catch (error) {
      toast.error(getErrorMessage(error, '프로젝트 대표 상태 변경에 실패했습니다.'));
    }
  };
  const filteredProjects = projects.filter(project => {
    const normalizedQuery = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      project.title.toLowerCase().includes(normalizedQuery) ||
      project.description?.toLowerCase().includes(normalizedQuery) ||
      project.excerpt?.toLowerCase().includes(normalizedQuery) ||
      project.content_text?.toLowerCase().includes(normalizedQuery) ||
      (project.tags?.some(tag => {
        if (typeof tag === 'string') {
          return tag.toLowerCase().includes(normalizedQuery);
        }
        if (tag && typeof tag === 'object' && 'name' in tag && typeof tag.name === 'string') {
          return tag.name.toLowerCase().includes(normalizedQuery);
        }
        return false;
      }) ?? false);
    const matchesStatus = statusFilter === 'all' || 
      (statusFilter === 'published' && project.is_published) ||
      (statusFilter === 'draft' && !project.is_published);
    const matchesFeatured = featuredFilter === 'all' || 
      (featuredFilter === 'featured' && project.featured) ||
      (featuredFilter === 'not-featured' && !project.featured);
    return matchesSearch && matchesStatus && matchesFeatured;
  });
  /**
   * @description 날짜 문자열을 한국어 표기 형식으로 변환합니다.
   * @param {string} dateString 날짜 문자열.
   * @returns {string} 변환된 날짜 문자열.
   */
  const formatDate = (dateString?: string) => {
    if (!dateString) {
      return '미정';
    }
    return adminTime(dateString, 'short');
  };
  if (isLoading) {
    return <AdminPageLoading />;
  }
  if (!isAuthenticated) {
    return null;
  }
  return (
    <div className="admin-section">
      <div className="min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              프로젝트 관리
            </h1>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              포트폴리오에 표시될 프로젝트들을 관리하세요
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-4 sm:mt-0">
            <Link
              href="/admin/projects/new"
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-5 h-5 mr-2" />
              새 프로젝트
            </Link>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
            <div className="md:col-span-3 xl:col-span-2">
              <label htmlFor="project-list-search" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                검색
              </label>
              <input
                id="project-list-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="제목 또는 설명"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="project-status-filter" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                상태
              </label>
              <select
                id="project-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
              >
                <option value="all">전체</option>
                <option value="published">공개</option>
                <option value="draft">비공개</option>
              </select>
            </div>
            <div>
              <label htmlFor="project-featured-filter" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                대표 프로젝트
              </label>
              <select
                id="project-featured-filter"
                value={featuredFilter}
                onChange={(e) => setFeaturedFilter(e.target.value as 'all' | 'featured' | 'not-featured')}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
              >
                <option value="all">전체</option>
                <option value="featured">대표 프로젝트</option>
                <option value="not-featured">일반 프로젝트</option>
              </select>
            </div>
            <div>
              <p className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                결과
              </p>
              <output className="block px-3 py-2 bg-slate-100 dark:bg-slate-600 rounded-lg text-slate-700 dark:text-slate-300">
                {filteredProjects.length}개
              </output>
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
          {loading ? (
            <div className="p-6">
              <AdminListSkeleton rows={5} variant="table" />
            </div>
          ) : loadError ? (
            <AdminErrorState
              embedded
              heading="h2"
              description={loadError}
              onRetry={fetchProjects}
            />
          ) : filteredProjects.length === 0 ? (
            <AdminEmptyState
              embedded
              heading="h2"
              icon={Star}
              title={searchQuery || statusFilter !== 'all' || featuredFilter !== 'all' ? '검색 결과가 없습니다' : '프로젝트가 없습니다'}
              description={
                searchQuery || statusFilter !== 'all' || featuredFilter !== 'all'
                  ? '다른 검색어나 필터로 다시 확인해보세요.'
                  : '첫 번째 프로젝트를 작성하면 목록에 표시됩니다.'
              }
              action={
                !searchQuery && statusFilter === 'all' && featuredFilter === 'all'
                  ? { label: '새 프로젝트', href: '/admin/projects/new', icon: Plus }
                  : undefined
              }
            />
          ) : (
            <>
              <div className="divide-y divide-slate-200 dark:divide-slate-700 lg:hidden">
                {filteredProjects.map((project) => {
                  const tagNames = Array.isArray(project.tags)
                    ? project.tags.map(tag => typeof tag === 'string' ? tag : tag.name)
                    : [];
                  const startDateLabel = formatDate(project.start_date);
                  const endDateLabel = project.end_date ? formatDate(project.end_date) : null;
                  const isPublished = Boolean(project.is_published);
                  const description = projectDescription(project);
                  return (
                    <article key={project.id} className="p-4">
                      <div className="flex items-center gap-3">
                        {project.featured_image && (managedImage(project.featured_image) ? (
                          <AdminThumbnail src={project.featured_image} alt={project.title} className="h-14 w-14 shrink-0 rounded-lg" />
                        ) : (
                          <ProjectCoverImage
                            src={project.featured_image}
                            alt={project.title}
                            sizes="56px"
                            fallbackLabel={project.title.charAt(0).toUpperCase()}
                            className="h-14 w-14 shrink-0 rounded-lg"
                          />
                        ))}
                        <h2 className="min-w-0 text-base font-semibold text-slate-900 [overflow-wrap:anywhere] dark:text-white">
                          {project.title}
                        </h2>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{description}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => togglePublishStatus(project.slug, isPublished)}
                          className={`inline-flex min-h-10 items-center rounded-full px-3 py-1 text-xs font-medium ${
                            isPublished
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isPublished ? <Eye className="mr-1 h-3 w-3" /> : <EyeOff className="mr-1 h-3 w-3" />}
                          {isPublished ? '공개' : '비공개'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFeaturedStatus(project.slug, project.featured)}
                          className={`inline-flex min-h-10 items-center rounded-full px-3 py-1 text-xs font-medium ${
                            project.featured
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                              : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <Star className="mr-1 h-3 w-3" />
                          {project.featured ? '대표' : '일반'}
                        </button>
                        <span className="inline-flex min-h-8 items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          조회 {isViewCount(project.view_count) ? project.view_count : '미확인'}
                        </span>
                      </div>

                      {tagNames.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {tagNames.slice(0, 4).map((tag, index) => (
                            <span
                              key={index}
                              className="inline-flex min-w-0 max-w-full items-center [overflow-wrap:anywhere] rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                            >
                              {tag}
                            </span>
                          ))}
                          {tagNames.length > 4 && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                              +{tagNames.length - 4}
                            </span>
                          )}
                        </div>
                      )}

                      <dl className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2 dark:text-slate-400">
                        <div className="flex flex-wrap gap-2">
                          <dt className="w-10 font-medium text-slate-700 dark:text-slate-300">기간</dt>
                          <dd className="flex flex-wrap gap-1">
                            <span className="whitespace-nowrap">{startDateLabel}</span>
                            {endDateLabel && <span className="whitespace-nowrap">– {endDateLabel}</span>}
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <dt className="w-10 font-medium text-slate-700 dark:text-slate-300">수정일</dt>
                          <dd className="whitespace-nowrap">{formatDate(project.updated_at)}</dd>
                        </div>
                      </dl>
                      {(project.project_url || project.github_url) && (
                        <div className="mt-3 flex flex-wrap gap-3 text-xs">
                          {project.project_url && (
                            <a
                              href={project.project_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-10 items-center font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200"
                            >
                              프로젝트 링크
                            </a>
                          )}
                          {project.github_url && (
                            <a
                              href={project.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-10 items-center font-medium text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                            >
                              GitHub
                            </a>
                          )}
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200 pt-1 text-sm font-medium dark:border-slate-700">
                        <Link
                          href={`/admin/projects/edit?slug=${encodeURIComponent(project.slug)}`}
                          aria-label={`${project.title} 수정`}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 px-3 rounded-md text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-900 dark:text-blue-400 dark:hover:bg-blue-900/30 dark:hover:text-blue-200"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />수정
                        </Link>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(project.slug)}
                          aria-label={`${project.title} 삭제`}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 px-3 rounded-md text-red-600 transition-colors hover:bg-red-50 hover:text-red-900 dark:text-red-400 dark:hover:bg-red-900/30 dark:hover:text-red-200"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />삭제
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div role="region" aria-label="프로젝트 목록" tabIndex={0} className="hidden overflow-x-auto focus-visible:-outline-offset-2 lg:block">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                <thead className="bg-slate-50 dark:bg-slate-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      프로젝트
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      기술 스택
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      기간
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      상태
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      대표
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      조회수
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      수정일
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-300 uppercase tracking-wider">
                      작업
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                  {filteredProjects.map((project) => {
                    const tagNames = Array.isArray(project.tags)
                      ? project.tags.map(tag => typeof tag === 'string' ? tag : tag.name)
                      : [];
                    const startDateLabel = formatDate(project.start_date);
                    const endDateLabel = project.end_date ? formatDate(project.end_date) : null;
                    const isPublished = Boolean(project.is_published);
                    return (
                    <tr key={project.id} className="hover:bg-slate-50 dark:hover:bg-slate-700">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          {project.featured_image && (managedImage(project.featured_image) ? (
                            <AdminThumbnail src={project.featured_image} alt={project.title} className="mr-4 h-12 w-12 shrink-0 rounded-lg" />
                          ) : (
                            <ProjectCoverImage
                              src={project.featured_image}
                              alt={project.title}
                              sizes="48px"
                              fallbackLabel={project.title.charAt(0).toUpperCase()}
                              className="mr-4 h-12 w-12 shrink-0 rounded-lg"
                            />
                          ))}
                          <div>
                            <div className="text-sm font-medium text-slate-900 dark:text-white">
                              {project.title}
                            </div>
                            <div className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2">
                              {projectDescription(project)}
                            </div>
                            <div className="flex items-center space-x-2 mt-1">
                              {project.project_url && (
                                <a
                                  href={project.project_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
                                >
                                  프로젝트 링크
                                </a>
                              )}
                              {project.github_url && (
                                <a
                                  href={project.github_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                >
                                  GitHub
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {tagNames.slice(0, 3).map((tag, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200"
                            >
                              {tag}
                            </span>
                          ))}
                          {tagNames.length > 3 && (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              +{tagNames.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-900 dark:text-white">
                          {startDateLabel}
                        </div>
                        {project.end_date && endDateLabel && (
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            ~ {endDateLabel}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => togglePublishStatus(project.slug, isPublished)}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            isPublished
                              ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                          } hover:opacity-80 transition-opacity cursor-pointer`}
                        >
                          {isPublished ? (
                            <>
                              <Eye className="w-3 h-3 mr-1" />
                              공개
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3 mr-1" />
                              비공개
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => toggleFeaturedStatus(project.slug, project.featured)}
                          className={`inline-flex min-h-8 items-center rounded-full px-3 py-1 text-xs font-medium ${
                            project.featured
                              ? 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                          } hover:opacity-80 transition-opacity cursor-pointer`}
                        >
                          {project.featured ? (
                            <>
                              <Star className="w-3 h-3 mr-1" />
                              대표
                            </>
                          ) : (
                            <>
                              <Star className="w-3 h-3 mr-1" />
                              일반
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-900 dark:text-white">
                          {isViewCount(project.view_count) ? project.view_count : '미확인'}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                        {formatDate(project.updated_at)}
                      </td>
                      <td className="px-6 py-4 text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <Link
                            href={`/admin/projects/edit?slug=${encodeURIComponent(project.slug)}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-900 dark:text-blue-400 dark:hover:bg-blue-900/20 dark:hover:text-blue-200"
                            aria-label={`${project.title} 수정`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => openDeleteModal(project.slug)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-red-600 transition-colors hover:bg-red-50 hover:text-red-900 dark:text-red-400 dark:hover:bg-red-900/20 dark:hover:text-red-200"
                            aria-label={`${project.title} 삭제`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      </div>
      <ConfirmModal
        isOpen={deleteModal.isOpen}
        onClose={closeDeleteModal}
        onConfirm={deleteProject}
        title="프로젝트 삭제"
        message="정말로 이 프로젝트를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다."
        confirmText="삭제"
        cancelText="취소"
        isDestructive={true}
      />
    </div>
  );
}
