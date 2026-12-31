"use client";
import React, { createContext, useCallback, useContext, useState, useEffect, useRef } from 'react';
import { adminApi, authApi } from '@/lib/api';
import { ApiRequestError } from '@/lib/api-client';
import type { AdminProfileResponse, AdminUser } from '@/types';

function permissionNames(permissions: AdminProfileResponse['permissions']) {
  return permissions.map(permission => typeof permission === 'string' ? permission : permission.name);
}
interface AdminContextType {
  user: AdminUser | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  logoutStatus: 'pending' | 'failed' | null;
  login: (username: string, password: string, otp?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}
const AdminContext = createContext<AdminContextType | undefined>(undefined);
export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [logoutStatus, setLogoutStatus] = useState<AdminContextType['logoutStatus']>(null);
  const retryLogout = useRef<(() => Promise<void>) | null>(null);
  const activeSession = useRef<string | number | null>(null);
  const authCheck = useRef<symbol | null>(null);
  const isAuthenticated = !!user;

  const clearAdmin = useCallback(() => {
    authCheck.current = null;
    activeSession.current = null;
    setUser(null);
    setPermissions([]);
    setIsLoading(false);
    setAuthError(null);
  }, []);

  const discardChangedSession = useCallback(() => {
    if (activeSession.current === null) return false;
    if (authApi.getToken() && activeSession.current === authApi.getSessionVersion()) return false;
    // 다른 탭이 이미 새 계정으로 로그인했을 수 있어 이 탭의 화면만 비운다.
    clearAdmin();
    return true;
  }, [clearAdmin]);

  const checkAuth = useCallback(async () => {
    const check = Symbol();
    authCheck.current = check;
    try {
      setIsLoading(true);
      setAuthError(null);
      if (!authApi.getToken()) return clearAdmin();
      activeSession.current = authApi.getSessionVersion();
      const response = await authApi.get<AdminProfileResponse>('/admin/me');
      if (check !== authCheck.current || discardChangedSession()) return;
      if (response.success && response.data) {
        setUser(response.data.user);
        setPermissions(permissionNames(response.data.permissions));
        setAuthError(null);
      } else {
        authApi.clearToken();
        clearAdmin();
      }
    } catch (error) {
      if (check !== authCheck.current || discardChangedSession()) return;
      if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
        authApi.clearToken();
        clearAdmin();
      } else {
        // 일시적인 서버/통신 장애로는 기존 자격 정보를 폐기하지 않는다.
        setAuthError('인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해주세요.');
      }
    } finally {
      if (check === authCheck.current) setIsLoading(false);
    }
  }, [clearAdmin, discardChangedSession]);
  const login = async (username: string, password: string, otp?: string): Promise<boolean> => {
    try {
      const response = await adminApi.login(username, password, otp);
      if (response.success && response.data) {
        const { user, token, refreshToken, permissions } = response.data;
        authCheck.current = null;
        authApi.setToken(token);
        activeSession.current = authApi.getSessionVersion();
        if (refreshToken) {
          authApi.setRefreshToken(refreshToken);
        }
        setUser(user);
        setPermissions(permissionNames(permissions));
        setIsLoading(false);
        setAuthError(null);
        authApi.startTokenValidation();
        return true;
      } else {
        const errorMessage = response.message || '로그인에 실패했습니다.';
        if (response.needsOtp) throw new ApiRequestError(errorMessage, { status: 401, data: response });
        throw new Error(errorMessage);
      }
    } catch (error) {
      if (error instanceof Error) throw error;
      throw new Error('로그인에 실패했습니다.');
    }
  };
  const logout = async () => {
    if (discardChangedSession() || (activeSession.current === null && !retryLogout.current)) return;
    const request = retryLogout.current ?? authApi.createLogoutRequest();
    retryLogout.current = null;
    clearAdmin();
    setLogoutStatus('pending');
    try {
      await request();
      setLogoutStatus(null);
    } catch {
      retryLogout.current = request;
      setLogoutStatus('failed');
    }
  };
  useEffect(() => {
    void checkAuth();
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', discardChangedSession);
    window.addEventListener('pageshow', discardChangedSession);
    window.addEventListener('focus', discardChangedSession);
    return () => {
      authCheck.current = null;
      retryLogout.current = null;
      window.removeEventListener('storage', discardChangedSession);
      window.removeEventListener('pageshow', discardChangedSession);
      window.removeEventListener('focus', discardChangedSession);
    };
  }, [checkAuth, discardChangedSession]);
  const value = {
    user,
    permissions,
    isAuthenticated,
    isLoading,
    authError,
    logoutStatus,
    login,
    logout,
    checkAuth,
  };
  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  );
}
export function useAdmin() {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
}
export function usePermission(permission: string) {
  const { user, permissions } = useAdmin();
  return user?.role === 'super_admin' || permissions.includes(permission);
}
export function useRole(role: string) {
  const { user } = useAdmin();
  return user?.role === role;
}
