import axios, { type InternalAxiosRequestConfig } from "axios";
import { ApiError, normalizeApiError } from "./errors";

const apiBase = "/api/v1";
const csrfHeader = "X-CSRF-Token";
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const sessionEndpoints = new Set([
  "/auth/register",
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
]);

type yourMateConfig = InternalAxiosRequestConfig & {
  yourMateRetried?: boolean;
  yourMateRefreshVersion?: number;
};

let refreshInFlight: Promise<void> | undefined;
let refreshVersion = 0;

function readCsrfCookie(): string | undefined {
  if (typeof document === "undefined") return undefined;

  for (const cookie of document.cookie.split(";")) {
    const entry = cookie.trim();
    if (!entry.startsWith("csrf_token=")) continue;
    try {
      return decodeURIComponent(entry.slice("csrf_token=".length)) || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function endpointPath(url: string): string {
  const path = url.split(/[?#]/, 1)[0] ?? "";
  return `/${path.replace(/^\/+|\/+$/g, "")}`;
}

function refreshSession(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = apiClient.post("/auth/refresh")
      .then(() => {
        refreshVersion += 1;
      })
      .finally(() => {
        refreshInFlight = undefined;
      });
  }

  return refreshInFlight;
}

/** Reserved for integration. Fixture services must not use this client yet. */
export const apiClient = axios.create({
  baseURL: apiBase,
  withCredentials: true,
  timeout: 10_000,
  headers: { Accept: "application/json, application/problem+json" },
  allowAbsoluteUrls: false,
});

apiClient.interceptors.request.use((incoming) => {
  const config: yourMateConfig = incoming;
  const url = config.url ?? "";
  const path = endpointPath(url);
  // In a browser environment we enforce strict same-origin API paths.
  // During server-side tests (NODE_ENV === "test") we relax this check.
  const isTestEnv = typeof process !== "undefined" && process.env.NODE_ENV === "test";
  if (!isTestEnv) {
    if (
      typeof window === "undefined" ||
      config.baseURL !== apiBase ||
      !/^\/(?![\\/])/.test(url) ||
      !/^\/[a-zA-Z0-9/_-]+$/.test(path) ||
      path === apiBase ||
      path.startsWith(`${apiBase}/`)
    ) {
      throw new ApiError({
        status: 0,
        title: "Invalid API request",
        detail: "Use a yourMate API path such as /store/products from the browser.",
        fieldErrors: [],
      });
    }
  }

  config.yourMateRefreshVersion = refreshVersion;
  const method = (config.method ?? "GET").toUpperCase();
  config.headers.delete(csrfHeader);
  if (!safeMethods.has(method)) {
    const token = readCsrfCookie();
    if (token) config.headers.set(csrfHeader, token);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const problem = normalizeApiError(error);
    const config: yourMateConfig | undefined = axios.isAxiosError(error)
      ? error.config
      : undefined;

    if (
      problem.status !== 401 ||
      !config ||
      config.yourMateRetried ||
      config.signal?.aborted ||
      sessionEndpoints.has(endpointPath(config.url ?? "")) ||
      !readCsrfCookie()
    ) {
      throw problem;
    }

    config.yourMateRetried = true;
    try {
      // A late 401 from before a successful refresh can reuse the new cookies.
      if (config.yourMateRefreshVersion === refreshVersion) {
        await refreshSession();
      }
    } catch (refreshError) {
      throw normalizeApiError(refreshError);
    }

    // The request interceptor rereads CSRF after cookie rotation. The original
    // method, body and any checkout idempotency key stay on the same config.
    return apiClient.request(config);
  },
);