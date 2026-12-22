import axios, { isAxiosError } from "axios";

const TOKEN_KEY = "tiger-tea.token";
const DEFAULT_API_URL = "http://localhost:3000";

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || DEFAULT_API_URL,
});

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let unauthorizedHandler: (() => void) | null = null;

export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler;
  return () => {
    unauthorizedHandler = null;
  };
}

http.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(undefined, (error: unknown) => {
  const isLoginRequest = isAxiosError(error) && error.config?.url === "/auth/login";
  if (isAxiosError(error) && error.response?.status === 401 && !isLoginRequest) {
    tokenStorage.clear();
    unauthorizedHandler?.();
  }
  return Promise.reject(error);
});

export function getErrorMessage(error: unknown, fallback = "Щось пішло не так. Спробуйте ще раз"): string {
  if (isAxiosError(error)) {
    const message = (error.response?.data as { error?: unknown } | undefined)?.error;
    if (typeof message === "string" && message) {
      return message;
    }
    if (!error.response) {
      return "Немає зв'язку з сервером";
    }
  }
  return fallback;
}

export function getErrorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}
