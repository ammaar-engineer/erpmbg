import axios from "axios";

export type ApiError = {
  message: string;
  status?: number;
  code?: string;
};

export const apiClient = axios.create({
  baseURL: "/api",
  timeout: 15_000,
  headers: {
    Accept: "application/json",
  },
  paramsSerializer: {
    indexes: null,
  },
});

/** Return a consistent, safe-to-display error shape for API consumers. */
export function normalizeApiError(error: unknown): ApiError {
  if (!axios.isAxiosError<{ message?: unknown; error?: unknown }>(error)) {
    return { message: "An unexpected error occurred." };
  }

  const axiosError = error;
  const body = axiosError.response?.data;
  const candidate = body?.message ?? body?.error;
  const message =
    typeof candidate === "string" && candidate.trim().length > 0
      ? candidate
      : axiosError.code === "ECONNABORTED" || axiosError.code === "ETIMEDOUT"
        ? "The request timed out. Please try again."
        : axiosError.response
          ? "The request could not be completed."
          : "Unable to reach the server. Check your connection and try again.";

  return {
    message,
    ...(axiosError.response ? { status: axiosError.response.status } : {}),
    ...(axiosError.code ? { code: axiosError.code } : {}),
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) =>
    Promise.reject(axios.isCancel(error) ? error : normalizeApiError(error)),
);
