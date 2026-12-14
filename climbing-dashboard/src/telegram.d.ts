export {};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        initDataUnsafe?: { start_param?: string; user?: { language_code?: string } };
        version?: string;
        colorScheme?: 'light' | 'dark';
        onEvent?: (event: string, handler: () => void) => void;
        ready: () => void;
        expand: () => void;
        isVersionAtLeast?: (version: string) => boolean;
        setBackgroundColor?: (color: string) => void;
        setHeaderColor?: (color: string) => void;
        setBottomBarColor?: (color: string) => void;
        disableVerticalSwipes?: () => void;
        hideKeyboard?: () => void;
        openTelegramLink?: (url: string) => void;
      };
    };
  }
}
