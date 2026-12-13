import axios from "axios";
import { getLanguage } from "../i18n/language";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000",
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("crux-session");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Сервер отвечает ошибками и шлёт письма на языке интерфейса.
  config.headers["Accept-Language"] = getLanguage();
  return config;
});

/** Текст ошибки от бэкенда ({ message }) или запасной вариант. */
export const errorMessage = (error: unknown, fallback: string) => {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === "string" && message ? message : fallback;
};
