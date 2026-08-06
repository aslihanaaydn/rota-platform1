import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type UiLanguage = "tr" | "en";
export type UiTheme = "light" | "dark";

const LANGUAGE_STORAGE_KEY = "rotatakip:language";
const THEME_STORAGE_KEY = "rotatakip:theme";

type Replacements = Record<string, string | number>;
export type UiText = (
  turkish: string,
  english: string,
  values?: Replacements,
) => string;

type UiPreferences = {
  language: UiLanguage;
  setLanguage: (language: UiLanguage) => void;
  theme: UiTheme;
  setTheme: (theme: UiTheme) => void;
  text: UiText;
  formatDate: (
    value: string | number | Date,
    options?: Intl.DateTimeFormatOptions,
  ) => string;
};

const UiPreferencesContext = createContext<UiPreferences | null>(null);

const readLanguage = (): UiLanguage => {
  const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored === "tr" || stored === "en") return stored;
  return window.navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
};

const readTheme = (): UiTheme => {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

const interpolate = (value: string, replacements?: Replacements) => {
  if (!replacements) return value;
  return Object.entries(replacements).reduce(
    (result, [key, replacement]) =>
      result.replaceAll(`{{${key}}}`, String(replacement)),
    value,
  );
};

export function UiPreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<UiLanguage>(readLanguage);
  const [theme, setTheme] = useState<UiTheme>(readTheme);

  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  const text = useCallback(
    (turkish: string, english: string, replacements?: Replacements) =>
      interpolate(language === "tr" ? turkish : english, replacements),
    [language],
  );

  const formatDate = useCallback(
    (
      value: string | number | Date,
      options: Intl.DateTimeFormatOptions = {
        dateStyle: "short",
        timeStyle: "short",
      },
    ) => new Intl.DateTimeFormat(language === "tr" ? "tr-TR" : "en-GB", options).format(new Date(value)),
    [language],
  );

  const preferences = useMemo(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      text,
      formatDate,
    }),
    [formatDate, language, text, theme],
  );

  return (
    <UiPreferencesContext.Provider value={preferences}>
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  const preferences = useContext(UiPreferencesContext);
  if (!preferences) {
    throw new Error("useUiPreferences must be used within UiPreferencesProvider");
  }
  return preferences;
}
