"use client";
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAdmin } from '@/contexts/AdminContext';
import { 
  Activity,
  Search,
  Calendar,
  User,
  FileText,
  FolderOpen,
  UserPlus,
  Trash2,
  Edit3,
  Plus,
  Eye,
  Settings,
  Tag,
  Mail,
  Download
} from 'lucide-react';
import { authApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { adminTime } from '@/lib/admin-time';
import { useAdminPage } from '../components/useAdminPage';
import AdminPagination from '../components/AdminPagination';
import { AdminActivityLog } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import {
  AdminErrorState,
  AdminEmptyState,
  AdminListSkeleton,
  AdminPageLoading,
} from '../components/AdminState';

type LogStats = {
  total: number;
  today: number;
  uniqueUsers: number;
  uniqueResources: number;
  users: string[];
  actions: string[];
  resources: string[];
};

/**
 * @description 관리자 활동 로그를 조회하는 페이지입니다.
 * @returns {JSX.Element} 활동 로그 페이지 컴포넌트.
 */
export default function ActivityLogs() {
  const { isAuthenticated, isLoading } = useAdmin();
  const [stats, setStats] = useState<LogStats>();
  const [statsError, setStatsError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [resourceFilter, setResourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/admin-login');
    }
  }, [isAuthenticated, isLoading, router]);
  const filters = useMemo(() => ({
    user: userFilter, action: actionFilter, resource_type: resourceFilter, date_filter: dateFilter,
  }), [userFilter, actionFilter, resourceFilter, dateFilter]);
  const list = useAdminPage<AdminActivityLog>(isAuthenticated, '/admin/logs', filters, searchQuery, 50);
  const { items: logs, loading, error: loadError } = list;

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    authApi.get<LogStats>('/admin/logs/stats', { include_options: true }).then(response => {
      if (!active) return;
      ensureApiSuccess(response, '로그 통계를 가져오지 못했습니다.');
      setStats(response.data);
      setStatsError(null);
    }).catch(error => {
      if (active) setStatsError(getErrorMessage(error, '로그 통계를 가져오지 못했습니다.'));
    });
    return () => { active = false; };
  }, [isAuthenticated, attempt]);

  const exportLogs = async () => {
    if (exporting || loading || loadError) return;
    setExporting(true);
    try {
      const file = await authApi.downloadCsv('/admin/logs/export', { ...filters, search: searchQuery.trim() });
      const url = URL.createObjectURL(file);
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'activity-logs-' + new Date().toISOString().replace(/[:.]/g, '-') + '.csv';
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, '로그 내보내기에 실패했습니다.'));
    } finally {
      setExporting(false);
    }
  };
  /**
   * @description 액션 유형에 따른 라벨과 아이콘 정보를 반환합니다.
   * @param {string} action 액션 이름.
   * @returns {{ label: string; icon: typeof Activity; color: string; bgColor: string }} 액션 정보.
   */
  const getActionInfo = (action: string) => {
    switch (action) {
      case 'admin_login':
      case 'login':
        return { label: '로그인', icon: User, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900' };
      case 'admin_logout':
      case 'logout':
        return { label: '로그아웃', icon: User, color: 'text-slate-600 dark:text-slate-400', bgColor: 'bg-slate-100 dark:bg-slate-700' };
      case 'create':
        return { label: '생성', icon: Plus, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900' };
      case 'update':
        return { label: '수정', icon: Edit3, color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-100 dark:bg-yellow-900' };
      case 'delete':
        return { label: '삭제', icon: Trash2, color: 'text-red-600 dark:text-red-400', bgColor: 'bg-red-100 dark:bg-red-900' };
      case 'view':
        return { label: '조회', icon: Eye, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-100 dark:bg-purple-900' };
      default:
        return { label: action, icon: Activity, color: 'text-slate-600 dark:text-slate-400', bgColor: 'bg-slate-100 dark:bg-slate-700' };
    }
  };
  /**
   * @description 리소스 유형에 따른 라벨과 아이콘 정보를 반환합니다.
   * @param {string} resourceType 리소스 유형.
   * @returns {{ label: string; icon: typeof Activity; color: string }} 리소스 정보.
   */
  const getResourceInfo = (resourceType: string) => {
    switch (resourceType) {
      case 'auth':
        return { label: '인증', icon: User, color: 'text-blue-600 dark:text-blue-400' };
      case 'blog':
        return { label: '블로그', icon: FileText, color: 'text-green-600 dark:text-green-400' };
      case 'project':
        return { label: '프로젝트', icon: FolderOpen, color: 'text-purple-600 dark:text-purple-400' };
      case 'tag':
        return { label: '태그', icon: Tag, color: 'text-orange-600 dark:text-orange-400' };
      case 'user':
        return { label: '사용자', icon: UserPlus, color: 'text-indigo-600 dark:text-indigo-400' };
      case 'contact':
        return { label: '연락처', icon: Mail, color: 'text-pink-600 dark:text-pink-400' };
      case 'settings':
        return { label: '설정', icon: Settings, color: 'text-gray-600 dark:text-gray-400' };
      default:
        return { label: resourceType, icon: Activity, color: 'text-slate-600 dark:text-slate-400' };
    }
  };
  /**
   * @description 상세 정보를 보기 쉽게 가공합니다.
   * @param {string} details 상세 문자열.
   * @returns {string} 정리된 상세 문자열.
   */
  const formatDetails = (details: string) => {
    if (!details) return '-';
    return details;
  };
  const formatIpAddress = (ip: string) => {
    if (!ip) return '-';
    if (ip.startsWith('::ffff:')) {
      return ip.substring(7); 
    }
    return ip;
  };
  /**
   * @description 사용자 에이전트를 분석해 운영체제와 브라우저를 추출합니다.
   * @param {string} userAgent 사용자 에이전트 문자열.
   * @returns {string} OS와 브라우저 정보.
   */
  const formatUserAgent = (userAgent: string) => {
    if (!userAgent) return '-';
    if (userAgent.includes(' | ') && !userAgent.includes('/')) return userAgent;
    try {
      let os = 'Unknown';
      if (userAgent.includes('Windows')) {
        if (userAgent.includes('Windows NT 10.0')) os = 'Windows 10/11';
        else if (userAgent.includes('Windows NT 6.3')) os = 'Windows 8.1';
        else if (userAgent.includes('Windows NT 6.2')) os = 'Windows 8';
        else if (userAgent.includes('Windows NT 6.1')) os = 'Windows 7';
        else os = 'Windows';
      } else if (userAgent.includes('Macintosh')) {
        if (userAgent.includes('Mac OS X 10_15')) os = 'macOS 10.15';
        else if (userAgent.includes('Mac OS X 11_')) os = 'macOS 11';
        else if (userAgent.includes('Mac OS X 12_')) os = 'macOS 12';
        else if (userAgent.includes('Mac OS X 13_')) os = 'macOS 13';
        else if (userAgent.includes('Mac OS X 14_')) os = 'macOS 14';
        else os = 'macOS';
      } else if (userAgent.includes('Linux')) {
        if (userAgent.includes('Android')) {
          const androidVersion = userAgent.match(/Android (\d+)/);
          os = androidVersion ? `Android ${androidVersion[1]}` : 'Android';
        } else {
          os = 'Linux';
        }
      } else if (userAgent.includes('iPhone')) {
        const iosVersion = userAgent.match(/OS (\d+)_/);
        os = iosVersion ? `iOS ${iosVersion[1]}` : 'iOS';
      } else if (userAgent.includes('iPad')) {
        const iosVersion = userAgent.match(/OS (\d+)_/);
        os = iosVersion ? `iPadOS ${iosVersion[1]}` : 'iPadOS';
      }
      const browser = [
        ['Edge', /(?:Edg(?:A|iOS)?|Edge)\/(\d+)/],
        ['Opera', /(?:OPR|Opera)\/(\d+)/],
        ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
        ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
        ['Safari', /Version\/(\d+).*Safari/],
      ] as const;
      for (const [name, pattern] of browser) {
        const match = pattern.exec(userAgent);
        if (match) return `${os} | ${name} ${match[1]}`;
      }
      return `${os} | Unknown`;
    } catch {
      return '-';
    }
  };
  const uniqueUsers = stats?.users ?? [];
  const uniqueActions = stats?.actions ?? [];
  const uniqueResources = stats?.resources ?? [];
  if (isLoading) {
    return <AdminPageLoading />;
  }
  if (!isAuthenticated) {
    return null;
  }
  return (
    <div className="admin-section">
      <div className="min-w-0">
        <div className="mb-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">활동 로그</h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                관리자들의 모든 활동을 추적하고 모니터링합니다
              </p>
            </div>
            <button type="button" onClick={exportLogs} disabled={loading || exporting || !!loadError || !list.total}
              className="flex items-center justify-center disabled:opacity-50 space-x-2 rounded-lg bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700 sm:justify-start">
              <Download className="w-4 h-4" />
              <span>{exporting ? '내보내는 중…' : '로그 내보내기'}</span>
            </button>
          </div>
        </div>
        {statsError && <AdminErrorState compact embedded description={statsError} onRetry={() => setAttempt(value => value + 1)} />}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">전체 활동</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats?.total ?? '–'}</p>
              </div>
              <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">오늘 활동</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">
                  {stats?.today ?? '–'}
                </p>
              </div>
              <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
                <Calendar className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">활성 사용자</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats?.uniqueUsers ?? '–'}</p>
              </div>
              <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-lg">
                <User className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">리소스 타입</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats?.uniqueResources ?? '–'}</p>
              </div>
              <div className="p-3 bg-orange-100 dark:bg-orange-900 rounded-lg">
                <FolderOpen className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                aria-label="활동 로그 검색"
                placeholder="사용자명, 액션, 리소스 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
              />
            </div>
            <select
              aria-label="사용자"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
            >
              <option value="all">모든 사용자</option>
              {uniqueUsers.map(user => (
                <option key={user} value={user}>{user}</option>
              ))}
            </select>
            <select
              aria-label="액션"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
            >
              <option value="all">모든 액션</option>
              {uniqueActions.map(action => (
                <option key={action} value={action}>{getActionInfo(action).label}</option>
              ))}
            </select>
            <select
              aria-label="리소스"
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
            >
              <option value="all">모든 리소스</option>
              {uniqueResources.map(resource => (
                <option key={resource} value={resource}>{getResourceInfo(resource).label}</option>
              ))}
            </select>
            <select
              aria-label="기간"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-900 dark:text-white"
            >
              <option value="all">전체 기간</option>
              <option value="today">오늘</option>
              <option value="yesterday">어제</option>
              <option value="week">최근 7일</option>
              <option value="month">이번 달</option>
            </select>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex flex-wrap justify-between gap-2 p-4 text-sm text-slate-600 dark:text-slate-400">
            <output>{loading || loadError ? '–' : list.total}건</output>
            <span>한국 시간 기준 · CSV는 필터 결과 중 최신 10,000건까지 저장합니다.</span>
          </div>
          {loading ? (
            <div className="p-8">
              <AdminListSkeleton rows={5} variant="table" />
            </div>
          ) : loadError ? (
            <AdminErrorState
              embedded
              heading="h2"
              description={loadError}
              onRetry={list.refresh}
            />
          ) : logs.length > 0 ? (
            <>
              <div className="divide-y divide-slate-200 dark:divide-slate-700 lg:hidden">
                {logs.map((log, index) => {
                  const actionInfo = getActionInfo(log.action);
                  const resourceInfo = getResourceInfo(log.resource_type);
                  const ActionIcon = actionInfo.icon;
                  const ResourceIcon = resourceInfo.icon;
                  return (
                    <article key={log.id || `log-card-${index}`} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700">
                              <User className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {log.username || '알 수 없음'}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {adminTime(log.created_at)}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${actionInfo.bgColor} ${actionInfo.color}`}>
                          <ActionIcon className="h-3 w-3" />
                          <span>{actionInfo.label}</span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="inline-flex min-h-8 items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                          <ResourceIcon className={`h-3.5 w-3.5 ${resourceInfo.color}`} />
                          {resourceInfo.label}
                        </span>
                        {log.resource_name && (
                          <span className="inline-flex min-h-8 max-w-full items-center truncate rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            {log.resource_name}
                          </span>
                        )}
                      </div>

                      <dl className="mt-4 space-y-3 text-sm">
                        <div>
                          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">상세 정보</dt>
                          <dd className="mt-1 break-words text-slate-900 dark:text-white">
                            {formatDetails(log.details || '')}
                          </dd>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">IP 주소</dt>
                            <dd className="mt-1 break-words text-slate-600 dark:text-slate-300">
                              {formatIpAddress(log.ip_address || '')}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">OS + 브라우저</dt>
                            <dd className="mt-1 break-words text-slate-600 dark:text-slate-300">
                              {formatUserAgent(log.user_agent || '')}
                            </dd>
                          </div>
                        </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
              <div role="region" aria-label="활동 로그 목록" tabIndex={0} className="hidden overflow-x-auto focus-visible:-outline-offset-2 lg:block">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                <thead className="bg-slate-50 dark:bg-slate-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      사용자
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      액션
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      리소스
                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                  상세 정보
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                  IP 주소
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                  OS + 브라우저
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                  시간
                                </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                  {logs.map((log, index) => {
                    const actionInfo = getActionInfo(log.action);
                    const resourceInfo = getResourceInfo(log.resource_type);
                    const ActionIcon = actionInfo.icon;
                    const ResourceIcon = resourceInfo.icon;
                    return (
                      <tr key={log.id || `log-${index}`} className="hover:bg-slate-50 dark:hover:bg-slate-700">
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
                              <User className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                            </div>
                            <span className="text-sm font-medium text-slate-900 dark:text-white">
                              {log.username}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium ${actionInfo.bgColor} ${actionInfo.color}`}>
                            <ActionIcon className="w-3 h-3" />
                            <span>{actionInfo.label}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <ResourceIcon className={`w-4 h-4 ${resourceInfo.color}`} />
                            <span className="text-sm text-slate-900 dark:text-white">
                              {resourceInfo.label}
                            </span>
                            {log.resource_name && (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                ({log.resource_name})
                              </span>
                            )}
                          </div>
                        </td>
                                                            <td className="px-6 py-4">
                                      <span className="text-sm text-slate-900 dark:text-white">
                                        {formatDetails(log.details || '')}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4">
                                      <span className="text-sm text-slate-500 dark:text-slate-400">
                                        {formatIpAddress(log.ip_address || '')}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4">
                                      <span className="text-sm text-slate-500 dark:text-slate-400">
                                        {formatUserAgent(log.user_agent || '')}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4">
                                      <span className="text-sm text-slate-500 dark:text-slate-400">
                                        {adminTime(log.created_at)}
                                      </span>
                                    </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
              <AdminPagination {...list} />
            </>
          ) : (
            <AdminEmptyState
              embedded
              heading="h2"
              icon={Activity}
              title={
                searchQuery || userFilter !== 'all' || actionFilter !== 'all' || resourceFilter !== 'all' || dateFilter !== 'all'
                  ? '검색 결과가 없습니다'
                  : '활동 로그가 없습니다'
              }
              description={
                searchQuery || userFilter !== 'all' || actionFilter !== 'all' || resourceFilter !== 'all' || dateFilter !== 'all'
                  ? '다른 검색어나 필터로 다시 확인해보세요.'
                  : '관리자 활동이 기록되면 이 목록에 표시됩니다.'
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
