'use client';
import { adminTime } from '@/lib/admin-time';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAdmin } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { PersonalInfo } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminErrorState } from '../components/AdminState';
/**
 * @description 포트폴리오에 표시될 개인정보를 관리하는 페이지입니다.
 * @returns {JSX.Element} 개인정보 관리 페이지 컴포넌트.
 */
export default function PersonalInfoPage() {
  const { isAuthenticated } = useAdmin();
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    id: '',
    full_name: '',
    name: '',
    title: '',
    bio: '',
    about: '',
    location: '',
    email: '',
    phone: '',
    avatar_url: '',
    resume_url: '',
    github_url: '',
    linkedin_url: '',
    twitter_url: '',
    instagram_url: '',
    updated_at: ''
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedInfo, setSavedInfo] = useState(personalInfo);
  const savingRef = useRef(false);
  const hasChanges = (Object.keys(personalInfo) as Array<keyof PersonalInfo>).some(key =>
    key !== 'updated_at' && key !== 'id' && (personalInfo[key] ?? '') !== (savedInfo[key] ?? '')
  );
  const draftRevision = useRef(0);
  /**
   * @description 개인정보를 서버에서 불러옵니다.
   * @returns {Promise<void>}
   */
  const fetchPersonalInfo = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const response = await authApi.get<PersonalInfo>('/admin/personal-info');
      ensureApiSuccess(response, '개인정보를 불러올 수 없습니다.');
      if (response.data) {
        setPersonalInfo(response.data);
        setSavedInfo(response.data);
      }
    } catch (error) {
      const errorMessage = getErrorMessage(error, '개인정보를 불러오는데 실패했습니다.');
      setLoadError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (isAuthenticated) {
      fetchPersonalInfo();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchPersonalInfo]);
  /**
   * @description 입력값 변경 시 상태를 업데이트합니다.
   * @param {keyof PersonalInfo} field 변경할 필드.
   * @param {string} value 새로운 값.
   * @returns {void}
   */
  const handleInputChange = (field: keyof PersonalInfo, value: string) => {
    draftRevision.current += 1;
    setPersonalInfo(prev => ({
      ...prev,
      [field]: value
    }));
  };
  /**
   * @description 변경된 개인정보를 저장합니다.
   * @returns {Promise<void>}
   */
  const handleSave = async () => {
    if (savingRef.current) return;
    if (!hasChanges) {
      toast('변경된 내용이 없습니다.', {
        duration: 2000,
        icon: 'ℹ️',
      });
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const savedRevision = draftRevision.current;
    try {
      const payload: Record<string, unknown> = { ...personalInfo };
      const response = await authApi.put<PersonalInfo>('/admin/personal-info', payload);
      ensureApiSuccess(response, '개인정보 저장에 실패했습니다.');
      toast.success('개인정보를 저장했습니다.');
      const saved = { ...personalInfo, ...response.data };
      setSavedInfo(saved);
      if (draftRevision.current === savedRevision) setPersonalInfo(saved);
    } catch (error) {
      toast.error(getErrorMessage(error, '개인정보 저장 중 오류가 발생했습니다.'), {
        duration: 4000,
        icon: '⚠️',
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  /**
   * @description 개인정보 입력 폼 제출을 처리합니다.
   * @param {React.FormEvent<HTMLFormElement>} event 폼 제출 이벤트.
   * @returns {void}
   */
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSave();
  };
  if (loading) {
    return (
      <div className="admin-section">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-4 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="admin-section">
        <AdminErrorState
          title="개인정보를 불러오지 못했습니다"
          description={loadError}
          onRetry={fetchPersonalInfo}
        />
      </div>
    );
  }
  return (
    <div className="admin-section">
      <form onSubmit={handleSubmit}>
        <header className="mb-6 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <h1 className="text-2xl font-semibold tracking-tight">개인정보 관리</h1>
          <p className="muted-text mt-2 text-sm leading-6">이름, 직책과 한 줄 소개는 홈과 소개에 표시됩니다. 푸터 문구와 대표 연락처, 검색·공유 문구는 사이트 설정에서 관리합니다.</p>
        </header>
        <div>
          <div className="grid gap-8 md:grid-cols-2 md:gap-10">
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                기본 정보
              </h2>
              <div>
                <label htmlFor="personal-full-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  표시 이름
                </label>
                <input
                  id="personal-full-name"
                  type="text"
                  value={personalInfo.full_name || ''}
                  onChange={(e) => handleInputChange('full_name', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="예: 홍길동"
                />
              </div>
              <div>
                <label htmlFor="personal-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  대체 이름
                </label>
                <input
                  id="personal-name"
                  type="text"
                  value={personalInfo.name || ''}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="예: 홍길동"
                />
              </div>
              <div>
                <label htmlFor="personal-title" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  직책/타이틀
                </label>
                <input
                  id="personal-title"
                  type="text"
                  value={personalInfo.title || ''}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="예: 풀스택 개발자"
                />
              </div>
              <div>
                <label htmlFor="personal-bio" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  한 줄 소개
                </label>
                <textarea
                  id="personal-bio"
                  value={personalInfo.bio || ''}
                  onChange={(e) => handleInputChange('bio', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="메인 페이지에 표시될 짧은 소개"
                />
              </div>
              <div>
                <label htmlFor="personal-about" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  상세 소개
                </label>
                <textarea
                  id="personal-about"
                  value={personalInfo.about || ''}
                  onChange={(e) => handleInputChange('about', e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="소개 페이지에 표시할 상세 소개"
                />
              </div>
            </div>
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                연락처 정보
              </h2>
              <div>
                <label htmlFor="personal-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  이메일
                </label>
                <input
                  id="personal-email"
                  type="email"
                  value={personalInfo.email || ''}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="example@email.com"
                />
                <p className="muted-text mt-2 text-sm">사이트 설정에 연락처 이메일을 입력하면 소개와 푸터에 그 주소를 우선 표시합니다.</p>
              </div>
              <div>
                <label htmlFor="personal-phone" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  전화번호
                </label>
                <input
                  id="personal-phone"
                  type="tel"
                  value={personalInfo.phone || ''}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="010-1234-5678"
                />
              </div>
              <div>
                <label htmlFor="personal-location" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  위치
                </label>
                <input
                  id="personal-location"
                  type="text"
                  value={personalInfo.location || ''}
                  onChange={(e) => handleInputChange('location', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                  placeholder="예: 서울, 대한민국"
                />
              </div>
              <div className="mt-8">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  소셜 미디어
                </h3>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="personal-github-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      GitHub URL
                    </label>
                    <input
                      id="personal-github-url"
                      type="url"
                      value={personalInfo.github_url || ''}
                      onChange={(e) => handleInputChange('github_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://github.com/username"
                    />
                  </div>
                  <div>
                    <label htmlFor="personal-linkedin-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      LinkedIn URL
                    </label>
                    <input
                      id="personal-linkedin-url"
                      type="url"
                      value={personalInfo.linkedin_url || ''}
                      onChange={(e) => handleInputChange('linkedin_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://linkedin.com/in/username"
                    />
                  </div>
                  <div>
                    <label htmlFor="personal-twitter-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Twitter URL
                    </label>
                    <input
                      id="personal-twitter-url"
                      type="url"
                      value={personalInfo.twitter_url || ''}
                      onChange={(e) => handleInputChange('twitter_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://twitter.com/username"
                    />
                  </div>
                  <div>
                    <label htmlFor="personal-instagram-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Instagram URL
                    </label>
                    <input
                      id="personal-instagram-url"
                      type="url"
                      value={personalInfo.instagram_url || ''}
                      onChange={(e) => handleInputChange('instagram_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://instagram.com/username"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-8">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                  기타 URL
                </h3>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="personal-avatar-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      프로필 이미지 URL
                    </label>
                    <input
                      id="personal-avatar-url"
                      type="url"
                      value={personalInfo.avatar_url || ''}
                      onChange={(e) => handleInputChange('avatar_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://example.com/profile.jpg"
                    />
                  </div>
                  <div>
                    <label htmlFor="personal-resume-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      이력서 URL
                    </label>
                    <input
                      id="personal-resume-url"
                      type="url"
                      value={personalInfo.resume_url || ''}
                      onChange={(e) => handleInputChange('resume_url', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
                      placeholder="https://example.com/resume.pdf"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="admin-form-actions">
          <p className="muted-text text-sm" role="status">
            {hasChanges ? '저장하지 않은 변경 사항이 있습니다.' : savedInfo.updated_at
              ? '마지막 저장 ' + adminTime(savedInfo.updated_at)
              : '변경된 내용이 없습니다.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {hasChanges && <button type="button" className="action-secondary" disabled={saving} onClick={() => setPersonalInfo(savedInfo)}>변경 취소</button>}
            <button type="submit" className="action-primary" disabled={!hasChanges || saving}>{saving ? '저장 중…' : '저장'}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
