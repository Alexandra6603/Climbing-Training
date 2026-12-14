/**
 * Настраивает мини-приложение. Фон, шапку и нижнюю панель Telegram красит тема (src/theme/theme.ts).
 */
export const setupTelegramWebApp = () => {
  const webApp = window.Telegram?.WebApp;
  if (!webApp?.initData) return;
  const supports = (version: string) => webApp.isVersionAtLeast?.(version) ?? false;

  webApp.ready();
  webApp.expand();
  // Свайп вниз по контенту больше не сворачивает приложение — скролл ведёт себя как обычно.
  if (supports("7.7")) webApp.disableVerticalSwipes?.();
};

const FORM_FIELD = "input, textarea, select, [contenteditable='true'], label, button, a";

/**
 * Скрывает клавиатуру при тапе по пустому месту экрана.
 * На мобильных (особенно с цифровой клавиатурой в iOS) иначе её не убрать.
 */
export const setupKeyboardDismiss = () => {
  document.addEventListener("pointerup", (event) => {
    if (event.pointerType === "mouse") return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !active.matches("input, textarea, select, [contenteditable='true']")) return;
    const target = event.target;
    if (target instanceof Element && target.closest(FORM_FIELD)) return;
    active.blur();
  });

  // «Готово»/Enter в однострочном поле без формы — тоже убирает клавиатуру.
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (event.key !== "Enter" || !(target instanceof HTMLInputElement) || target.form) return;
    target.blur();
  });
};
