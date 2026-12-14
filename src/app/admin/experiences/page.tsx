"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { authApi } from "@/lib/api";
import ConfirmModal from '@/components/ConfirmModal';
import toast from 'react-hot-toast';
import { Briefcase, Plus, Calendar, Edit, Trash2, X, Save } from 'lucide-react';
import { experienceDate, experienceLabel, experiencePeriod, experienceTypes, isCurrentExperience } from '@/lib/experience';
import { validateDateRange } from '@/utils/validation';
import { AdminExperience } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminEmptyState, AdminErrorState, AdminListSkeleton } from '../components/AdminState';
const emptyExperience = {
  type: 'work', title: '', company: '', start_date: '', end_date: '',
  is_current: false, description: '', achievements: '',
};

export default function ExperiencesPage() {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const savePending = useRef(false);
  const [experiences, setExperiences] = useState<AdminExperience[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingExperience, setEditingExperience] = useState<AdminExperience | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; experienceId: string | null }>({
    isOpen: false,
    experienceId: null
  });
  const [formData, setFormData] = useState(emptyExperience);
  /**
   * @description 경험 목록을 불러옵니다.
   * @returns {Promise<void>}
   */
  const fetchExperiences = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const response = await authApi.get<AdminExperience[]>('/admin/experiences/timeline');
      ensureApiSuccess(response, '경험을 불러오는데 실패했습니다.');
      setExperiences((response.data ?? []).map(experience => ({
        ...experience,
        company: experience.company ?? experience.company_or_institution
      })));
    } catch (error) {
      const errorMessage = getErrorMessage(error, '경험을 불러오는데 실패했습니다.');
      if (!background) {
        setLoadError(errorMessage);
        setExperiences([]);
      }
      toast.error(errorMessage);
    } finally {
      if (!background) setLoading(false);
    }
  }, []);
  useEffect(() => {
    fetchExperiences();
  }, [fetchExperiences]);
  /**
   * @description 입력값 변경 시 폼 상태를 업데이트합니다.
   * @param {React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>} e 입력 이벤트.
   * @returns {void}
   */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };
  /**
   * @description 경험 추가/수정 모달을 엽니다.
   * @param {AdminExperience} [experience] 편집할 경험.
   * @returns {void}
   */
  const openModal = (experience?: AdminExperience) => {
    if (experience) {
      setEditingExperience(experience);
      setFormData({
        type: experience.type || 'work',
        title: experience.title,
        company: experience.company || '',
        start_date: experienceDate(experience.start_date),
        end_date: experienceDate(experience.end_date),
        is_current: !experience.end_date && isCurrentExperience(experience),
        description: experience.description || '',
        achievements: experience.achievements ? experience.achievements.join('\n') : ''
      });
    } else {
      setEditingExperience(null);
      setFormData(emptyExperience);
    }
    setShowModal(true);
  };
  /**
   * @description 경험 모달을 닫고 입력값을 초기화합니다.
   * @returns {void}
   */
  const closeModal = () => {
    setShowModal(false);
    setEditingExperience(null);
    setFormData(emptyExperience);
  };
  const requestClose = () => {
    if (!savePending.current) closeModal();
  };
  /**
   * @description 경험 정보를 저장합니다.
   * @returns {Promise<void>}
   */
  const handleSave = async () => {
    if (savePending.current) return;
    if (!formData.title.trim()) {
      toast.error('제목을 입력해주세요.');
      return;
    }
    const endDate = formData.is_current ? '' : formData.end_date;
    const periodError = validateDateRange(formData.start_date, endDate);
    if (periodError) {
      toast.error(periodError);
      return;
    }
    savePending.current = true;
    titleInputRef.current?.focus();
    setSaving(true);
    try {
      const { achievements: achievementsText, company, title, description, type } = formData;
      const savedAchievements = editingExperience?.achievements?.join('\n') ?? '';
      const companyChanged = !editingExperience || company !== (editingExperience.company ?? '');
      const achievementsChanged = !editingExperience || achievementsText !== savedAchievements;
      const data = {
        type, title, description,
        ...(!editingExperience || formData.start_date !== experienceDate(editingExperience.start_date)
          ? { start_date: formData.start_date || null } : {}),
        ...(!editingExperience || endDate !== experienceDate(editingExperience.end_date)
          ? { end_date: endDate || null } : {}),
        ...(!editingExperience || formData.is_current !== isCurrentExperience(editingExperience)
          ? { is_current: formData.is_current } : {}),
        ...(companyChanged ? { company } : {}),
        ...(achievementsChanged ? {
          achievements: achievementsText.split('\n').map(achievement => achievement.trim()).filter(Boolean),
        } : {}),
      };
      let response;
      if (editingExperience) {
        response = await authApi.put(`/admin/experiences/${editingExperience.id}`, data);
      } else {
        response = await authApi.post('/admin/experiences', data);
      }
      ensureApiSuccess(response, '경험 저장에 실패했습니다.');
      toast.success(editingExperience ? '경험이 수정되었습니다.' : '경험이 추가되었습니다.');
      await fetchExperiences(true);
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, '경험 저장에 실패했습니다.'));
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };
  /**
   * @description 삭제 확인 모달을 엽니다.
   * @param {string} experienceId 삭제할 경험 ID.
   * @returns {void}
   */
  const openDeleteModal = (experienceId: string) => {
    setDeleteModal({ isOpen: true, experienceId });
  };
  const closeDeleteModal = () => {
    setDeleteModal({ isOpen: false, experienceId: null });
  };
  /**
   * @description 선택한 경험을 삭제합니다.
   * @returns {Promise<void>}
   */
  const handleDelete = async () => {
    if (!deleteModal.experienceId) return;
    try {
      const response = await authApi.delete(`/admin/experiences/${deleteModal.experienceId}`);
      ensureApiSuccess(response, '경험 삭제에 실패했습니다.');
      toast.success('경험이 삭제되었습니다.');
      await fetchExperiences();
    } catch (error) {
      toast.error(getErrorMessage(error, '경험 삭제에 실패했습니다.'));
    }
  };
  if (loading) {
    return (
      <div className="admin-section">
        <div className="min-w-0">
          <AdminListSkeleton rows={3} />
        </div>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="admin-section">
        <div className="min-w-0">
          <AdminErrorState
            title="경험을 불러오지 못했습니다"
            description={loadError}
            onRetry={() => { void fetchExperiences(); }}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="admin-section">
      <div className="min-w-0">
        <div>
          <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center space-x-3">
              <Briefcase className="w-8 h-8 shrink-0 text-blue-600 dark:text-blue-400" />
              <h1 className="break-keep text-2xl font-semibold tracking-tight">
                경험 관리
              </h1>
            </div>
            <button
              onClick={() => openModal()}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition duration-150 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>경험 추가</span>
            </button>
          </div>
          <div className="space-y-4">
            {experiences.map(experience => {
              const period = experiencePeriod(experience);
              return (
                <div
                  key={experience.id}
                  className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-4 transition-colors sm:p-6"
                >
                  <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
                    <div className="min-w-0 w-full flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-3">
                        <h2 className="break-words text-lg font-semibold text-gray-900 dark:text-white">
                          {experience.title}
                        </h2>
                        {experience.company && (
                          <span className="max-w-full break-words px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-sm rounded-full">
                            {experience.company}
                          </span>
                        )}
                      </div>
                      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm muted-text">
                        <span className="tag">{experienceLabel(experience.type)}</span>
                        {period && <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="size-4" aria-hidden="true" />
                          {period}
                        </span>}
                      </div>
                      {experience.description && (
                        <p className="break-words text-gray-700 dark:text-gray-300 mb-3">
                          {experience.description}
                        </p>
                      )}
                      {experience.achievements && experience.achievements.length > 0 && (
                        <div>
                          <h3 className="mb-2 text-sm font-medium">주요 성과</h3>
                          <ul className="space-y-1">
                            {experience.achievements.map((achievement, achievementIndex) => (
                              <li key={achievementIndex} className="text-sm text-gray-600 dark:text-gray-400 flex items-start space-x-2">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>{achievement}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 self-end items-center gap-2 sm:ml-4 sm:self-start">
                      <button
                        onClick={() => openModal(experience)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400"
                        aria-label={`${experience.title} 수정`}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openDeleteModal(experience.id)}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-red-700 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                        aria-label={`${experience.title} 삭제`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {experiences.length === 0 && (
              <AdminEmptyState
                heading="h2"
                icon={Briefcase}
                title="경험이 없습니다"
                description="첫 번째 경험을 추가하면 이 목록에 표시됩니다."
                action={{ label: '경험 추가', onClick: () => openModal(), icon: Plus }}
              />
            )}
          </div>
        </div>
      </div>
      <Dialog
        open={showModal}
        onClose={requestClose}
        initialFocus={titleInputRef}
        aria-busy={saving || undefined}
        onKeyDown={event => {
          if (event.key === 'Escape' && savePending.current) event.preventDefault();
        }}
        className="admin-shell fixed inset-0 flex items-center justify-center p-4 z-50"
        style={{ background: 'transparent' }}
      >
        <DialogBackdrop className="absolute inset-0 bg-black/75" />
        <DialogPanel
          className="relative bg-white dark:bg-slate-800 rounded-lg p-4 sm:p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        >
              <div className="flex items-center justify-between mb-4">
                <DialogTitle as="h2" id="experience-modal-title" className="text-lg font-semibold text-gray-900 dark:text-white">
                  {editingExperience ? '경험 수정' : '경험 추가'}
                </DialogTitle>
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={saving}
                  aria-label="닫기"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-700 dark:hover:text-gray-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); void handleSave(); }} className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="exp-type" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                    경험 유형 *
                  </label>
                  <select
                    id="exp-type"
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  >
                    {Object.entries(experienceTypes).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                    {editingExperience?.type === 'project' && <option value="project">프로젝트</option>}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="exp-title" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                      직책/제목 *
                    </label>
                    <input
                      ref={titleInputRef}
                      id="exp-title"
                      type="text"
                      name="title"
                      value={formData.title}
                      onChange={handleInputChange}
                      required
                      placeholder="예: 프론트엔드 개발자"
                      className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 dark:placeholder:text-slate-400 transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="exp-company" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                      회사/기관
                    </label>
                    <input
                      id="exp-company"
                      type="text"
                      name="company"
                      value={formData.company}
                      onChange={handleInputChange}
                      placeholder="예: (주)회사명"
                      className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 dark:placeholder:text-slate-400 transition-colors"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="exp-start" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {formData.type === 'certification' ? '취득일' : '시작일'}
                    </label>
                    <input
                      id="exp-start"
                      type="date"
                      name="start_date"
                      value={formData.start_date}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="exp-end" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {formData.type === 'certification' ? '만료일' : '종료일'}
                    </label>
                    <input
                      id="exp-end"
                      type="date"
                      name="end_date"
                      min={formData.start_date || undefined}
                      value={formData.is_current ? '' : formData.end_date}
                      disabled={formData.is_current}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                </div>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                  <input type="checkbox" name="is_current" checked={formData.is_current} className="size-5 accent-teal-700"
                    onChange={event => {
                      const checked = event.target.checked;
                      setFormData(prev => ({ ...prev, is_current: checked }));
                    }}
                  />
                  {formData.type === 'certification' ? '현재 유효함 (만료일 없음)' : '현재 진행 중 (종료일 없음)'}
                </label>
                <div className="space-y-1.5">
                  <label htmlFor="exp-desc" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                    설명
                  </label>
                  <textarea
                    id="exp-desc"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={3}
                    placeholder="경험에 대한 간단한 설명을 입력하세요."
                    className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 dark:placeholder:text-slate-400 resize-y min-h-[76px] transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="exp-achievements" className="block text-sm font-medium text-gray-700 dark:text-slate-300">
                    주요 성과 (관리자에게만 표시)
                  </label>
                  <textarea
                    id="exp-achievements"
                    name="achievements"
                    value={formData.achievements}
                    onChange={handleInputChange}
                    rows={4}
                    placeholder="한 줄에 하나씩 입력하세요. (예: 프로젝트 성과 1)"
                    className="w-full px-3 py-2.5 text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 dark:placeholder:text-slate-400 resize-y min-h-[100px] transition-colors"
                  />
                  <p className="text-xs text-gray-500 dark:text-slate-400">줄바꿈으로 구분해 입력하면 목록으로 저장됩니다.</p>
                </div>
                <div className="flex justify-end gap-3 pt-2 border-t border-gray-200 dark:border-slate-600">
                  <button
                    type="button"
                    onClick={requestClose}
                    disabled={saving}
                    className="px-4 py-2 rounded-lg text-gray-600 dark:text-slate-400 hover:text-gray-800 hover:bg-gray-100 dark:hover:text-slate-200 dark:hover:bg-slate-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:hover:scale-100"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? '저장 중...' : '저장'}</span>
                  </button>
                </div>
              </form>
        </DialogPanel>
      </Dialog>
      <ConfirmModal
        isOpen={deleteModal.isOpen}
        onClose={closeDeleteModal}
        onConfirm={handleDelete}
        title="경험 삭제"
        message="정말로 이 경험을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다."
        confirmText="삭제"
        cancelText="취소"
        isDestructive={true}
      />
    </div>
  );
}
