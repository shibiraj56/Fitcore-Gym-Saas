/**
 * GymStack Design System - Typography Tokens
 * Professional type scale with Inter as primary, JetBrains Mono for code
 * Single geometric sans + mono for IDs
 */

export const fontFamilies = {
  sans: [
    'Inter',
    'ui-sans-serif',
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    'Segoe UI',
    'Roboto',
    'Helvetica Neue',
    'Arial',
    'sans-serif',
  ].join(', '),

  mono: [
    'JetBrains Mono',
    'ui-monospace',
    'SFMono-Regular',
    'Menlo',
    'Monaco',
    'Consolas',
    'Liberation Mono',
    'Courier New',
    'monospace',
  ].join(', '),

  display: [
    'Inter',
    'ui-sans-serif',
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    'Segoe UI',
    'Roboto',
    'Helvetica Neue',
    'Arial',
    'sans-serif',
  ].join(', '),
} as const;

export const fontWeights = {
  thin: '100',
  extralight: '200',
  light: '300',
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
  black: '900',
} as const;

export const fontSizes = {
  '2xs': '0.625rem',    // 10px
  xs: '0.75rem',        // 12px
  sm: '0.875rem',       // 14px
  base: '1rem',         // 16px
  lg: '1.125rem',       // 18px
  xl: '1.25rem',        // 20px
  '2xl': '1.5rem',      // 24px
  '3xl': '1.875rem',    // 30px
  '4xl': '2.25rem',     // 36px
  '5xl': '3rem',        // 48px
  '6xl': '3.75rem',     // 60px
  '7xl': '4.5rem',      // 72px
  '8xl': '6rem',        // 96px
  '9xl': '8rem',        // 128px
} as const;

export const lineHeights = {
  none: '1',
  tight: '1.1',
  snug: '1.25',
  normal: '1.5',
  relaxed: '1.625',
  loose: '2',
} as const;

export const letterSpacings = {
  tighter: '-0.05em',
  tight: '-0.025em',
  normal: '0',
  wide: '0.025em',
  wider: '0.05em',
  widest: '0.1em',
} as const;

// Semantic typography styles - ready to use in components
export const typography = {
  // Display styles (marketing, hero)
  display: {
    '2xl': {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(2.5rem, 5vw, 4.5rem)',
      fontWeight: fontWeights.extrabold,
      lineHeight: lineHeights.tight,
      letterSpacing: letterSpacings.tighter,
    },
    xl: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(2rem, 4vw, 3.75rem)',
      fontWeight: fontWeights.bold,
      lineHeight: lineHeights.tight,
      letterSpacing: letterSpacings.tighter,
    },
    lg: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(1.75rem, 3vw, 3rem)',
      fontWeight: fontWeights.bold,
      lineHeight: lineHeights.snug,
      letterSpacing: letterSpacings.tight,
    },
    md: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(1.5rem, 2.5vw, 2.25rem)',
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.snug,
      letterSpacing: letterSpacings.tight,
    },
    sm: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(1.25rem, 2vw, 1.875rem)',
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.normal,
    },
  },

  // Heading styles (page titles, section headers)
  heading: {
    h1: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes['4xl'],
      fontWeight: fontWeights.extrabold,
      lineHeight: lineHeights.tight,
      letterSpacing: letterSpacings.tight,
    },
    h2: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes['3xl'],
      fontWeight: fontWeights.bold,
      lineHeight: lineHeights.snug,
      letterSpacing: letterSpacings.tight,
    },
    h3: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes['2xl'],
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.snug,
      letterSpacing: letterSpacings.normal,
    },
    h4: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.normal,
    },
    h5: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.medium,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.normal,
    },
    h6: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.medium,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.wide,
      textTransform: 'uppercase' as const,
    },
  },

  // Body text styles
  body: {
    lg: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.lg,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.relaxed,
    },
    md: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
    sm: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
    xs: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
    '2xs': {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes['2xs'],
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
  },

  // Label/styles for form elements, UI labels
  label: {
    lg: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.wide,
    },
    md: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.wider,
    },
    sm: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes['2xs'],
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.normal,
      letterSpacing: letterSpacings.widest,
      textTransform: 'uppercase' as const,
    },
  },

  // Button text
  button: {
    lg: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.none,
      letterSpacing: letterSpacings.normal,
    },
    md: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.none,
      letterSpacing: letterSpacings.normal,
    },
    sm: {
      fontFamily: fontFamilies.sans,
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.none,
      letterSpacing: letterSpacings.wide,
    },
  },

  // Code/mono styles
  code: {
    lg: {
      fontFamily: fontFamilies.mono,
      fontSize: fontSizes.base,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
    md: {
      fontFamily: fontFamilies.mono,
      fontSize: fontSizes.sm,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
    sm: {
      fontFamily: fontFamilies.mono,
      fontSize: fontSizes.xs,
      fontWeight: fontWeights.normal,
      lineHeight: lineHeights.normal,
    },
  },

  // Special: metric/stat numbers
  metric: {
    xl: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(2.5rem, 4vw, 4rem)',
      fontWeight: fontWeights.extrabold,
      lineHeight: lineHeights.none,
      letterSpacing: letterSpacings.tighter,
    },
    lg: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(2rem, 3vw, 3rem)',
      fontWeight: fontWeights.bold,
      lineHeight: lineHeights.tight,
      letterSpacing: letterSpacings.tight,
    },
    md: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(1.5rem, 2.5vw, 2.25rem)',
      fontWeight: fontWeights.bold,
      lineHeight: lineHeights.tight,
      letterSpacing: letterSpacings.tight,
    },
    sm: {
      fontFamily: fontFamilies.display,
      fontSize: 'clamp(1.25rem, 2vw, 1.75rem)',
      fontWeight: fontWeights.semibold,
      lineHeight: lineHeights.snug,
      letterSpacing: letterSpacings.normal,
    },
  },
} as const;

// CSS variable generator for typography
export function generateTypographyCSSVariables(): string {
  const lines: string[] = [];

  // Font families
  lines.push(`  --font-sans: ${fontFamilies.sans};`);
  lines.push(`  --font-mono: ${fontFamilies.mono};`);
  lines.push(`  --font-display: ${fontFamilies.display};`);

  // Font weights
  Object.entries(fontWeights).forEach(([key, value]) => {
    lines.push(`  --font-weight-${key}: ${value};`);
  });

  // Font sizes
  Object.entries(fontSizes).forEach(([key, value]) => {
    lines.push(`  --font-size-${key}: ${value};`);
  });

  // Line heights
  Object.entries(lineHeights).forEach(([key, value]) => {
    lines.push(`  --line-height-${key}: ${value};`);
  });

  // Letter spacings
  Object.entries(letterSpacings).forEach(([key, value]) => {
    lines.push(`  --letter-spacing-${key}: ${value};`);
  });

  return lines.join('\n');
}