import { useContext } from "react";
import { UiPreferencesContext } from "./ui-preferences-context";

export function useUiPreferences() {
  const preferences = useContext(UiPreferencesContext);
  if (!preferences) {
    throw new Error("useUiPreferences must be used within UiPreferencesProvider");
  }
  return preferences;
}
