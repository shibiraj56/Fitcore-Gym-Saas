/**
 * GymStack Theme System - ThemeContext & ThemeProvider
 * Supports light, dark, and premium themes with persistence
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { ThemeName, themes, getTheme, generateCSSVariables, SemanticColors } from '../design-tokens';

export type { ThemeName } from '../design-tokens';

interface ThemeContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  toggleTheme: () => void;
  availableThemes: ThemeName[];
  colors: SemanticColors;
  isTransitioning: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Theme order - Light Only SaaS
const themeOrder: ThemeName[] = ['light'];

export function ThemeProvider({
  children,
  defaultTheme = 'light',
  storageKey = 'gymstack-theme',
  onThemeChange,
}: {
  children: ReactNode;
  defaultTheme?: ThemeName;
  storageKey?: string;
  onThemeChange?: (theme: ThemeName) => void;
}) {
  const [theme] = useState<ThemeName>('light');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Apply light theme strictly to document
  useEffect(() => {
    setMounted(true);

    const root = document.documentElement;
    const themeColors = getTheme('light');

    // Remove all legacy theme classes and enforce theme-light
    root.classList.remove('theme-dark', 'theme-premium', 'dark');
    root.classList.add('theme-light');

    // Clean up local storage
    try {
      localStorage.setItem(storageKey, 'light');
    } catch {
      // Ignore in restricted environments
    }

    // Apply CSS variables
    const cssVars = generateCSSVariables(themeColors);
    const styleId = 'gymstack-theme-vars';

    let styleEl = document.getElementById(styleId) as HTMLStyleElement;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `:root {\n${cssVars}\n}`;

    // Update meta theme-color for mobile browsers
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', '#F8F9FC');
    }
  }, []);

  const setTheme = useCallback(() => {
    // Light only SaaS - no-op
  }, []);

  const toggleTheme = useCallback(() => {
    // Light only SaaS - no-op
  }, []);

  const colors = useMemo(() => getTheme('light'), []);

  const value = useMemo(
    () => ({
      theme: 'light' as ThemeName,
      setTheme,
      toggleTheme,
      availableThemes: themeOrder,
      colors,
      isTransitioning,
    }),
    [setTheme, toggleTheme, colors, isTransitioning]
  );

  if (!mounted) {
    // Return a minimal context during SSR/hydration
    return (
      <ThemeContext.Provider value={value}>
        {children}
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

// Hook for accessing just the colors (lighter weight)
export function useThemeColors(): SemanticColors {
  const { colors } = useTheme();
  return colors;
}

// Hook for checking current theme
export function useCurrentTheme(): ThemeName {
  const { theme } = useTheme();
  return theme;
}

// Utility: Get theme-aware className
export function useThemeClass(baseClass: string, themeVariants?: Partial<Record<ThemeName, string>>): string {
  const { theme } = useTheme();
  const variant = themeVariants?.[theme];
  return variant ? `${baseClass} ${variant}` : baseClass;
}

// Component: Theme-aware wrapper for conditional rendering
export function ThemeSwitch({
  children,
}: {
  children: (theme: ThemeName) => ReactNode;
}) {
  const { theme } = useTheme();
  return <>{children(theme)}</>;
}

// Component: Render different content per theme
export function ThemeBranch({
  light,
  dark,
  premium,
}: {
  light?: ReactNode;
  dark?: ReactNode;
  premium?: ReactNode;
}) {
  const { theme } = useTheme();
  switch (theme) {
    case 'light':
      return <>{light}</>;
    case 'premium':
      return <>{premium ?? dark}</>;
    default:
      return <>{dark}</>;
  }
}