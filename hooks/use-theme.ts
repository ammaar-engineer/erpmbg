"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

/** Provides hydration-safe theme state and helpers for light/dark switching. */
export function useAppTheme() {
  const { theme, resolvedTheme, setTheme, ...themeControls } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = resolvedTheme ?? theme;

  return {
    ...themeControls,
    theme,
    resolvedTheme,
    currentTheme,
    mounted,
    isDark: mounted && currentTheme === "dark",
    isLight: mounted && currentTheme === "light",
    setTheme,
    setLight: () => setTheme("light"),
    setDark: () => setTheme("dark"),
    toggleTheme: () => setTheme(currentTheme === "dark" ? "light" : "dark"),
  };
}
