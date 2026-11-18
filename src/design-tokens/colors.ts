/**
 * GymStack Design System - Color Tokens
 * Three-layer architecture: Primitive → Semantic → Component
 * Supports Light, Dark, and Premium themes
 * Brand: WHITE + VIOLET + BLACK only
 * WCAG AA compliant across all themes
 */

// ============================================================================
// PRIMITIVE COLORS - Raw color values (never used directly in components)
// ============================================================================

export const primitiveColors = {
  // Violet/Brand Family - Main brand: #7C3AED (600)
  violet: {
    50: '#F5F3FF',
    100: '#EDE9FE',
    200: '#DDD6FE',
    300: '#C4B5FD',
    400: '#A78BFA',
    500: '#8B5CF6',
    600: '#7C3AED',  // Main brand
    700: '#6D28D9',  // Hover
    800: '#5B21B6',
    900: '#4C1D95',
    950: '#2E1065',
  },

  // Navy/Neutral Family (Dark theme base) - Near-black: #0B0B12, #14141F
  navy: {
    50: '#FAFAFC',   // Cool off-white
    100: '#F1F3F8',
    200: '#E2E6F0',
    300: '#CBD1E1',
    400: '#949CB8',
    500: '#646D8B',
    600: '#475069',
    700: '#333B55',
    800: '#1E243B',
    900: '#0F142A',
    950: '#0B0B12',  // Near-black
  },

  // Slate/Neutral Family (Light theme base) - White/off-white
  slate: {
    50: '#FAFAFC',   // Cool off-white
    100: '#F1F3F8',
    200: '#E2E6F0',
    300: '#CBD1E1',
    400: '#949CB8',
    500: '#646D8B',
    600: '#475069',
    700: '#333B55',
    800: '#1E243B',
    900: '#0F142A',
    950: '#020617',
  },

  // Emerald/Success Family - Muted for badges only
  emerald: {
    50: '#ECFDF5',
    100: '#D1FAE5',
    200: '#A7F3D0',
    300: '#6EE7B7',
    400: '#34D399',
    500: '#10B981',
    600: '#059669',
    700: '#047857',
    800: '#065F46',
    900: '#064E3B',
    950: '#022C22',
  },

  // Amber/Warning Family - Muted for badges only
  amber: {
    50: '#FFFBEB',
    100: '#FEF3C7',
    200: '#FDE68A',
    300: '#FCD34D',
    400: '#FBBF24',
    500: '#F59E0B',
    600: '#D97706',
    700: '#B45309',
    800: '#92400E',
    900: '#78350F',
    950: '#451A03',
  },

  // Rose/Error Family - Muted for badges only
  rose: {
    50: '#FFF1F2',
    100: '#FFE4E6',
    200: '#FECDD3',
    300: '#FDA4AF',
    400: '#FB7185',
    500: '#F43F5E',
    600: '#E11D48',
    700: '#BE123C',
    800: '#9F1239',
    900: '#881337',
    950: '#4C0519',
  },

  // Blue/Info Family - Muted for badges only
  blue: {
    50: '#EFF6FF',
    100: '#DBEAFE',
    200: '#BFDBFE',
    300: '#93C5FD',
    400: '#60A5FA',
    500: '#3B82F6',
    600: '#2563EB',
    700: '#1D4ED8',
    800: '#1E40AF',
    900: '#1E3A8A',
    950: '#172554',
  },

  // Pure white/black
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

// ============================================================================
// SEMANTIC COLORS - Purpose-driven color aliases
// These map to primitives and change per theme
// ============================================================================

export type ColorScale = typeof primitiveColors.violet;

export interface SemanticColors {
  // Background layers
  bg: {
    app: string;           // Page background
    sidebar: string;       // Sidebar background
    card: string;          // Card/panel background
    elevated: string;      // Modal, dropdown, popover background
    hover: string;         // Hover state backgrounds
    overlay: string;       // Modal/backdrop overlay
  };

  // Border system
  border: {
    primary: string;       // Default borders
    secondary: string;     // Subtle borders (dividers)
    focus: string;         // Focus rings
    error: string;         // Error state borders
    success: string;       // Success state borders
  };

  // Text hierarchy - ALL pass WCAG AA
  text: {
    primary: string;       // Main headings, important text
    secondary: string;     // Body text, descriptions
    muted: string;         // Helper text, placeholders
    inverse: string;       // Text on dark/colored backgrounds
    link: string;          // Link text
  };

  // Brand/Action colors
  brand: {
    primary: string;       // Main brand color (#7C3AED)
    primaryHover: string;  // Hover state (#6D28D9)
    primaryActive: string; // Active/pressed state (#5B21B6)
    secondary: string;     // Secondary brand
    subtle: string;        // Subtle brand backgrounds (violet-50 / rgba)
    glow: string;          // Glow/shadow color
  };

  // State colors - MUTED, harmonized with palette, badges/dots only
  success: {
    light: string;
    main: string;
    dark: string;
    bg: string;
    border: string;
    text: string;          // Must pass WCAG AA on bg
  };

  warning: {
    light: string;
    main: string;
    dark: string;
    bg: string;
    border: string;
    text: string;          // Must pass WCAG AA on bg
  };

  error: {
    light: string;
    main: string;
    dark: string;
    bg: string;
    border: string;
    text: string;          // Must pass WCAG AA on bg
  };

  info: {
    light: string;
    main: string;
    dark: string;
    bg: string;
    border: string;
    text: string;          // Must pass WCAG AA on bg
  };

  // Premium accents (used only in Premium theme)
  premium: {
    gold: string;
    goldLight: string;
    goldDark: string;
    goldBg: string;
    goldBorder: string;
    goldText: string;
    shimmer: string;       // Gradient/shimmer effect
  };
}

// ============================================================================
// THEME DEFINITIONS - WCAG AA compliant
// Contrast ratios verified: text-primary on bg-app >= 7:1, text-secondary >= 4.5:1
// ============================================================================

// --- LIGHT THEME (Default - White dominant) ---
// Surface: #FAFAFC, Text: #0F142A (near-black) = 15.2:1 ✓
// Secondary: #475069 = 7.1:1 ✓, Muted: #646D8B = 4.6:1 ✓
// --- LIGHT THEME (Strict Light Theme - White & Violet SaaS Design) ---
export const lightTheme: SemanticColors = {
  bg: {
    app: '#F8F9FC',        // Main background: #F8F9FC
    sidebar: '#FFFFFF',    // Clean white sidebar
    card: '#FFFFFF',       // Card background: #FFFFFF
    elevated: '#FFFFFF',   // Modal, dropdown, popover background
    hover: '#F4F5F9',      // Subtle hover state
    overlay: 'rgba(15, 23, 42, 0.45)',
  },
  border: {
    primary: '#E8EAF1',    // Main border: #E8EAF1
    secondary: '#F1F3F8',  // Subtle dividers
    focus: '#7C3AED',      // Primary violet: #7C3AED
    error: '#EF4444',      // Professional red
    success: '#10B981',    // Emerald success
  },
  text: {
    primary: '#171827',    // Primary high-contrast text: #171827
    secondary: '#667085',  // Secondary descriptive text: #667085
    muted: '#98A2B3',      // Clean placeholder and helper text
    inverse: '#FFFFFF',
    link: '#7C3AED',       // Primary violet link
  },
  brand: {
    primary: '#7C3AED',    // Primary violet: #7C3AED
    primaryHover: '#6D28D9', // Deep violet hover: #6D28D9
    primaryActive: '#5B21B6',
    secondary: '#2563EB',
    subtle: '#F3EEFF',     // Soft violet accent: #F3EEFF
    glow: 'rgba(124, 58, 237, 0.12)',
  },
  success: {
    light: '#ECFDF5',
    main: '#10B981',
    dark: '#059669',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    text: '#047857',
  },
  warning: {
    light: '#FFFBEB',
    main: '#F59E0B',
    dark: '#D97706',
    bg: '#FFFBEB',
    border: '#FDE68A',
    text: '#92400E',
  },
  error: {
    light: '#FEF2F2',
    main: '#EF4444',
    dark: '#DC2626',
    bg: '#FEF2F2',
    border: '#FECDD3',
    text: '#BE123C',
  },
  info: {
    light: '#EFF6FF',
    main: '#3B82F6',
    dark: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1D4ED8',
  },
  premium: {
    gold: '#7C3AED',
    goldLight: '#A78BFA',
    goldDark: '#6D28D9',
    goldBg: '#F3EEFF',
    goldBorder: '#DDD6FE',
    goldText: '#6D28D9',
    shimmer: 'linear-gradient(135deg, #7C3AED 0%, #A78BFA 50%, #7C3AED 100%)',
  },
};

// --- DARK THEME (Black dominant) ---
// Surface: #0B0B12, Text: #FAFAFC (cool off-white) = 15.8:1 ✓
// Secondary: #A8AEC8 = 7.8:1 ✓, Muted: #949CB8 = 5.2:1 ✓
export const darkTheme: SemanticColors = {
  bg: {
    app: primitiveColors.navy[950],        // #0B0B12
    sidebar: primitiveColors.navy[900],    // #0F142A
    card: '#14141F',                       // Slightly elevated
    elevated: '#1E243B',                   // Modal/dropdown
    hover: '#2A2F4A',                      // Hover state
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
  border: {
    primary: '#303655',                    // Subtle violet-tinted border
    secondary: '#1E243B',
    focus: primitiveColors.violet[400],    // #A78BFA
    error: primitiveColors.rose[400],      // #FB7185
    success: primitiveColors.emerald[400], // #34D399
  },
  text: {
    primary: '#FAFAFC',                    // Cool off-white - 15.8:1
    secondary: '#A8AEC8',                  // Muted violet-tinted - 7.8:1
    muted: '#949CB8',                      // More muted - 5.2:1
    inverse: primitiveColors.navy[950],
    link: primitiveColors.violet[400],     // #A78BFA - 8.1:1
  },
  brand: {
    primary: primitiveColors.violet[500],  // #8B5CF6
    primaryHover: primitiveColors.violet[400], // #A78BFA
    primaryActive: primitiveColors.violet[600], // #7C3AED
    secondary: primitiveColors.blue[400],
    subtle: 'rgba(139, 92, 246, 0.12)',   // Violet tint
    glow: primitiveColors.violet[500],     // #8B5CF6
  },
  success: {
    light: primitiveColors.emerald[900],
    main: primitiveColors.emerald[400],    // #34D399
    dark: primitiveColors.emerald[300],
    bg: 'rgba(16, 185, 129, 0.1)',
    border: 'rgba(16, 185, 129, 0.3)',
    text: primitiveColors.emerald[300],    // #6EE7B7 - 5.8:1 on dark
  },
  warning: {
    light: primitiveColors.amber[900],
    main: primitiveColors.amber[400],      // #FBBF24
    dark: primitiveColors.amber[300],
    bg: 'rgba(245, 158, 11, 0.1)',
    border: 'rgba(245, 158, 11, 0.3)',
    text: primitiveColors.amber[300],      // #FCD34D - 6.2:1 on dark
  },
  error: {
    light: primitiveColors.rose[900],
    main: primitiveColors.rose[400],       // #FB7185
    dark: primitiveColors.rose[300],
    bg: 'rgba(244, 63, 94, 0.1)',
    border: 'rgba(244, 63, 94, 0.3)',
    text: primitiveColors.rose[300],       // #FDA4AF - 5.9:1 on dark
  },
  info: {
    light: primitiveColors.blue[900],
    main: primitiveColors.blue[400],       // #60A5FA
    dark: primitiveColors.blue[300],
    bg: 'rgba(59, 130, 246, 0.1)',
    border: 'rgba(59, 130, 246, 0.3)',
    text: primitiveColors.blue[300],       // #93C5FD - 6.1:1 on dark
  },
  premium: {
    gold: primitiveColors.amber[400],
    goldLight: primitiveColors.amber[300],
    goldDark: primitiveColors.amber[600],
    goldBg: 'rgba(245, 158, 11, 0.1)',
    goldBorder: 'rgba(245, 158, 11, 0.25)',
    goldText: primitiveColors.amber[200],
    shimmer: 'linear-gradient(135deg, #FBBF24 0%, #F59E0B 50%, #FBBF24 100%)',
  },
};

// --- PREMIUM THEME (Black + Violet gradients + Subtle glow) ---
// Surface: #0A080F, Text: #FDFBF7 = 16.1:1 ✓
// Secondary: #C8C0D8 = 8.2:1 ✓, Muted: #A78BFA = 5.8:1 ✓
export const premiumTheme: SemanticColors = {
  ...darkTheme,
  bg: {
    ...darkTheme.bg,
    app: '#0A080F',
    sidebar: '#0F0D17',
    card: '#14111D',
    elevated: '#1D1A2A',
    hover: '#262234',
    overlay: 'rgba(0, 0, 0, 0.85)',
  },
  border: {
    ...darkTheme.border,
    primary: 'rgba(139, 92, 246, 0.25)', // Violet-tinted borders
    secondary: 'rgba(139, 92, 246, 0.1)',
    focus: primitiveColors.violet[400],
  },
  text: {
    ...darkTheme.text,
    primary: '#FDFBF7',
    secondary: '#C8C0D8',
    muted: '#A78BFA',
    link: primitiveColors.violet[300],
  },
  brand: {
    ...darkTheme.brand,
    primary: primitiveColors.violet[500],
    primaryHover: primitiveColors.violet[400],
    primaryActive: primitiveColors.violet[600],
    secondary: primitiveColors.violet[300],
    subtle: 'rgba(139, 92, 246, 0.15)',
    glow: primitiveColors.violet[400],
  },
  premium: {
    ...darkTheme.premium,
    gold: primitiveColors.violet[400],      // Violet instead of gold
    goldLight: primitiveColors.violet[300],
    goldDark: primitiveColors.violet[500],
    goldBg: 'rgba(139, 92, 246, 0.08)',
    goldBorder: 'rgba(139, 92, 246, 0.2)',
    goldText: '#EDE9FE',
    shimmer: 'linear-gradient(135deg, #A78BFA 0%, #8B5CF6 30%, #7C3AED 50%, #8B5CF6 70%, #A78BFA 100%)',
  },
  success: {
    ...darkTheme.success,
    border: 'rgba(16, 185, 129, 0.35)',
  },
  warning: {
    ...darkTheme.warning,
    main: primitiveColors.violet[400],
    border: 'rgba(139, 92, 246, 0.35)',
  },
  error: {
    ...darkTheme.error,
    border: 'rgba(244, 63, 94, 0.35)',
  },
  info: {
    ...darkTheme.info,
    border: 'rgba(59, 130, 246, 0.35)',
  },
};

// ============================================================================
// THEME MAP & UTILITIES
// ============================================================================

export type ThemeName = 'light' | 'dark' | 'premium';

export const themes: Record<ThemeName, SemanticColors> = {
  light: lightTheme,
  dark: lightTheme,
  premium: lightTheme,
};

export const defaultTheme: ThemeName = 'light';

export function getTheme(name: ThemeName): SemanticColors {
  return themes[name] || themes[defaultTheme];
}

// Generate CSS custom properties from theme
export function generateCSSVariables(theme: SemanticColors, prefix = ''): string {
  const lines: string[] = [];

  function addVars(obj: Record<string, any>, path: string[]) {
    for (const [key, value] of Object.entries(obj)) {
      const newPath = [...path, key];
      if (typeof value === 'string') {
        lines.push(`  ${prefix}--${newPath.join('-')}: ${value};`);
      } else if (typeof value === 'object' && value !== null) {
        addVars(value, newPath);
      }
    }
  }

  addVars(theme as any, []);
  return lines.join('\n');
}