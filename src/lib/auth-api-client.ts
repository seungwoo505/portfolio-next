import type { ApiResponse } from "@/types";
import {
  API_BASE_URL,
  buildHeaders,
  createApiRequestError,
  readApiResponse,
  shouldThrowApiResponse,
  throwNormalizedRequestError,
  type QueryParamValue,
} from "@/lib/api-client";

type UploadProgress = (percent: number) => void;

// 진행률이 필요한 파일 전송만 XHR을 쓰고, 응답과 토큰 처리는 일반 요청과 공유한다.
function sendFile(url: string, config: RequestInit, progress: UploadProgress) {
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = 300_000;
    new Headers(config.headers).forEach((value, name) => xhr.setRequestHeader(name, value));
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total) progress(Math.min(99, Math.floor(event.loaded * 100 / event.total)));
    };
    xhr.onerror = xhr.onabort = () => reject(new Error('이미지 전송이 중단되었습니다.'));
    xhr.ontimeout = () => reject(new Error('이미지 전송 시간이 초과되었습니다.'));
    xhr.onload = () => {
      const headers = new Headers();
      for (const key of ['content-type', 'x-new-token', 'x-new-refresh-token', 'retry-after']) {
        const value = xhr.getResponseHeader(key);
        if (value) headers.set(key, value);
      }
      resolve(new Response(xhr.responseText || null, { status: xhr.status, headers }));
    };
    xhr.send(config.body as FormData);
  });
}

type ApiResponseErrorBody = ApiResponse<unknown> & {
  retryAfter?: number;
};

type AuthTokenSnapshot = {
  token: string | null;
  refreshToken: string | null;
  sessionVersion: string | number;
};

type PendingAuthResponse = {
  snapshot: AuthTokenSnapshot;
  completed: Promise<void>;
  finish: () => void;
};

export class AuthenticatedApiClient {
  private baseURL: string;
  private token: string | null = null;
  private sessionVersion = 0;
  private pendingResponses = new Set<PendingAuthResponse>();

  constructor(baseURL: string = API_BASE_URL) {
    this.baseURL = baseURL;
  }

  setToken(token: string) {
    this.sessionVersion += 1;
    // 다른 탭의 새 로그인과 같은 세션 안의 토큰 갱신을 구분한다.
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_login_id", crypto.randomUUID());
    }
    this.storeToken(token);
  }

  private storeToken(token: string) {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_token", token);
    } else {
      this.token = token;
    }
  }

  setRefreshToken(refreshToken: string) {
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_refresh_token", refreshToken);
    }
  }

  getRefreshToken(): string | null {
    if (typeof window !== "undefined") {
      return localStorage.getItem("admin_refresh_token");
    }

    return null;
  }

  clearToken() {
    this.sessionVersion += 1;
    this.token = null;
    if (typeof window !== "undefined") {
      localStorage.removeItem("admin_token");
      localStorage.removeItem("admin_refresh_token");
      localStorage.removeItem("admin_login_id");
    }
  }

  getToken(): string | null {
    return typeof window === "undefined" ? this.token : localStorage.getItem("admin_token");
  }

  getSessionVersion(): string | number {
    return typeof window === "undefined" ? this.sessionVersion :
      localStorage.getItem("admin_login_id") ?? this.sessionVersion;
  }

  private getTokenSnapshot(): AuthTokenSnapshot {
    return {
      token: this.getToken(),
      refreshToken: this.getRefreshToken(),
      sessionVersion: this.getSessionVersion(),
    };
  }

  private haveTokensChanged(snapshot: AuthTokenSnapshot): boolean {
    const current = this.getTokenSnapshot();
    return (
      current.token !== snapshot.token ||
      current.refreshToken !== snapshot.refreshToken
    );
  }

  private async waitForConcurrentTokenRefresh(
    snapshot: AuthTokenSnapshot
  ): Promise<boolean> {
    while (this.getSessionVersion() === snapshot.sessionVersion) {
      if (this.haveTokensChanged(snapshot)) return !!this.getToken();
      const pending = [...this.pendingResponses].filter(({ snapshot: other }) =>
        other.sessionVersion === snapshot.sessionVersion &&
        other.token === snapshot.token && other.refreshToken === snapshot.refreshToken
      );
      if (pending.length === 0) return false;
      // 응답 처리를 마친 요청은 대기 집합에서 먼저 빠지므로 서로 401을 기다리지 않는다.
      await Promise.race(pending.map(({ completed }) => completed));
    }
    return false;
  }

  private trackResponse(snapshot: AuthTokenSnapshot): () => void {
    let complete!: () => void;
    const completed = new Promise<void>((resolve) => { complete = resolve; });
    const pending = { snapshot, completed, finish: complete };
    this.pendingResponses.add(pending);
    return () => {
      this.pendingResponses.delete(pending);
      pending.finish();
    };
  }

  private canApplyTokens(snapshot: AuthTokenSnapshot): boolean {
    return this.getSessionVersion() === snapshot.sessionVersion && !this.haveTokensChanged(snapshot);
  }

  private applyResponseTokens(response: Response, snapshot: AuthTokenSnapshot) {
    if (!this.canApplyTokens(snapshot)) return;
    const newToken = response.headers.get("X-New-Token");
    const newRefreshToken = response.headers.get("X-New-Refresh-Token");

    if (newToken) {
      this.storeToken(newToken);
    }

    if (newRefreshToken) {
      this.setRefreshToken(newRefreshToken);
    }
  }

  private async send<T>(url: string, options: RequestInit, snapshot: AuthTokenSnapshot, progress?: UploadProgress) {
    const finish = this.trackResponse(snapshot);
    try {
      const config = this.buildRequestConfig(options, snapshot);
      const response = await (progress ? sendFile(url, config, progress) : fetch(url, config));
      this.applyResponseTokens(response, snapshot);
      const data = response.ok && response.headers.get("content-type")?.startsWith("text/csv")
        ? { success: true, data: await response.blob() as T }
        : await readApiResponse<T>(response);
      return { response, data };
    } finally {
      finish();
    }
  }

  private buildRequestConfig(
    options: RequestInit,
    tokens: AuthTokenSnapshot
  ): RequestInit {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

    return {
      ...options,
      headers: buildHeaders(
        {
          ...(!isFormData && { "Content-Type": "application/json" }),
          "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
          Pragma: "no-cache",
          Expires: "0",
          "Last-Modified": new Date().toUTCString(),
          ...(tokens.token && { Authorization: `Bearer ${tokens.token}` }),
          ...(tokens.refreshToken && { "X-Refresh-Token": tokens.refreshToken }),
        },
        options.headers
      ),
      cache: options.cache ?? "no-store",
    };
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    progress?: UploadProgress
  ): Promise<ApiResponse<T>> {
    let url = `${this.baseURL}${endpoint}`;

    if (options.method === "GET" || !options.method) {
      const separator = endpoint.includes("?") ? "&" : "?";
      url += `${separator}_t=${Date.now()}`;
    }

    const tokenSnapshot = this.getTokenSnapshot();

    try {
      let { response, data } = await this.send<T>(url, options, tokenSnapshot, progress);
      let responseSnapshot = tokenSnapshot;

      if (
        response.status === 401 &&
        (await this.waitForConcurrentTokenRefresh(tokenSnapshot)) &&
        this.getSessionVersion() === tokenSnapshot.sessionVersion
      ) {
        const retrySnapshot = this.getTokenSnapshot();
        ({ response, data } = await this.send<T>(url, options, retrySnapshot, progress));
        responseSnapshot = retrySnapshot;
      }

      if (shouldThrowApiResponse(response)) {
        throw createApiRequestError(
          response,
          data as ApiResponseErrorBody,
          response.status === 429
            ? "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."
            : `HTTP ${response.status}`
        );
      }

      if (response.status === 401) {
        await this.handleTokenExpiration(responseSnapshot);
      }

      return data;
    } catch (error) {
      return throwNormalizedRequestError(error);
    }
  }

  createLogoutRequest() {
    const session = this.getTokenSnapshot();
    this.clearToken();

    // 실패해도 이전 세션의 자격 정보는 이 요청의 재시도에만 사용한다.
    return async () => {
      if (!session.token) return;
      const response = await fetch(`${this.baseURL}/admin/logout`, this.buildRequestConfig({
        method: "POST",
        keepalive: true,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      }, session));
      if (response.status === 401) return;

      // 만료된 토큰이 갱신된 직후 서버의 세션 폐기만 실패할 수 있다.
      session.token = response.headers.get("X-New-Token") ?? session.token;
      session.refreshToken = response.headers.get("X-New-Refresh-Token") ?? session.refreshToken;
      if (!response.ok || (await readApiResponse(response))?.success !== true) {
        throw new Error("서버 로그아웃을 확인하지 못했습니다.");
      }
    };
  }

  private async handleTokenExpiration(snapshot?: AuthTokenSnapshot) {
    if (snapshot && !this.canApplyTokens(snapshot)) return;
    this.clearToken();
    if (
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin") &&
      window.location.pathname !== "/admin-login"
    ) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 인증 실패 시 기존 관리자 상태를 폐기하도록 전체 문서를 다시 로드한다.
      window.location.href = "/admin-login";
    }
  }

  async refreshToken(): Promise<boolean> {
    const snapshot = this.getTokenSnapshot();
    if (!snapshot.refreshToken) return false;
    const finish = this.trackResponse(snapshot);
    let status: number | undefined;
    let refreshed = false;
    try {
      const response = await fetch(`${this.baseURL}/admin/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken: snapshot.refreshToken }),
      });
      status = response.status;
      const data = await readApiResponse<{
        token: string;
        refreshToken?: string;
      }>(response);

      if (response.ok && data.success && data.data?.token && this.canApplyTokens(snapshot)) {
        this.storeToken(data.data.token);
        if (data.data.refreshToken) {
          this.setRefreshToken(data.data.refreshToken);
        }
        refreshed = true;
      }
    } catch {
      // 네트워크·응답 유실은 토큰 무효의 증거가 아니므로 재시도할 자격 증명을 보존한다.
    } finally {
      finish();
    }
    if (refreshed) return true;
    if (status === 401) {
      if (await this.waitForConcurrentTokenRefresh(snapshot)) return true;
      await this.handleTokenExpiration(snapshot);
    }
    return false;
  }

  async validateToken(): Promise<boolean> {
    try {
      const response = await this.get("/admin/me");
      return response.success;
    } catch (error: unknown) {
      if (
        (error as { response?: { status: number }; message?: string })?.response
          ?.status === 401 ||
        (error as { message?: string })?.message?.includes("401")
      ) {
        const refreshed = await this.refreshToken();
        if (refreshed) {
          return true;
        }

        await this.handleTokenExpiration();
        return false;
      }

      return false;
    }
  }

  startTokenValidation(intervalMs: number = 2 * 60 * 1000) {
    if (typeof window === "undefined") return;
    const token = this.getToken();
    if (!token) return;

    const version = this.getSessionVersion();
    const interval = setInterval(async () => {
      if (version !== this.getSessionVersion() || !this.getToken() || !await this.validateToken()) {
        clearInterval(interval);
      }
    }, intervalMs);

    window.addEventListener("beforeunload", () => {
      clearInterval(interval);
    });

    return interval;
  }

  async get<T>(
    endpoint: string,
    params?: Record<string, QueryParamValue>
  ): Promise<ApiResponse<T>> {
    const searchParams = params
      ? new URLSearchParams(
          Object.entries(params).map(([key, value]) => [key, String(value)])
        ).toString()
      : "";
    const url = searchParams ? `${endpoint}?${searchParams}` : endpoint;

    return this.request<T>(url);
  }

  async downloadCsv(endpoint: string, params: Record<string, string>): Promise<Blob> {
    const response = await this.get<Blob>(endpoint, params);
    if (!response.success || !(response.data instanceof Blob) || !response.data.type.startsWith("text/csv")) {
      throw new Error(response.message || "CSV 파일을 내려받지 못했습니다.");
    }
    return response.data;
  }

  async post<T>(
    endpoint: string,
    data?: Record<string, unknown>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(
    endpoint: string,
    data?: Record<string, unknown>
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T>(endpoint: string, data?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "DELETE",
    });
  }

  async uploadImage(file: File, progress?: UploadProgress): Promise<ApiResponse<{ url: string }>> {
    const formData = new FormData();
    formData.append("image", file);

    try {
      return await this.request<{ url: string }>("/admin/upload/image", {
        method: "POST",
        body: formData,
      }, progress);
    } catch (error) {
      return {
        success: false,
        data: undefined,
        message: error instanceof Error ? error.message : "이미지 업로드에 실패했습니다.",
      };
    }
  }

  async generateSummary(
    content: string,
    includeKeywords?: boolean,
    techTags?: string[]
  ): Promise<
    ApiResponse<{
      summary: string;
      keywords?: string[];
      keywordsString?: string;
      originalLength: number;
      summaryLength: number;
    }>
  > {
    return this.post<{
      summary: string;
      keywords?: string[];
      keywordsString?: string;
      originalLength: number;
      summaryLength: number;
    }>("/admin/ai/summarize", { content, includeKeywords, techTags });
  }

  async generateKeywords(
    content: string,
    maxKeywords?: number,
    techTags?: string[]
  ): Promise<
    ApiResponse<{
      keywords: string[];
      keywordsString: string;
      originalLength: number;
      keywordCount: number;
    }>
  > {
    return this.post<{
      keywords: string[];
      keywordsString: string;
      originalLength: number;
      keywordCount: number;
    }>("/admin/ai/keywords", { content, maxKeywords, techTags });
  }

  async createCategory(
    name: string
  ): Promise<ApiResponse<{ id: string; name: string }>> {
    return this.post<{ id: string; name: string }>(
      "/admin/skills/categories",
      { name }
    );
  }

  async deleteCategory(id: string): Promise<ApiResponse<void>> {
    return this.delete<void>(`/admin/skills/categories/${id}`);
  }
}

export const authApi = new AuthenticatedApiClient();
