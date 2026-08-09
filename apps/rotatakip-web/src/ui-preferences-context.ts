import { createContext } from "react";

export type UiLanguage = "tr" | "en";
export type UiTheme = "light" | "dark";
export type Replacements = Record<string, string | number>;
export type UiText = (
  turkish: string,
  english: string,
  values?: Replacements,
) => string;

export type UiPreferences = {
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

export const UiPreferencesContext = createContext<UiPreferences | null>(null);
