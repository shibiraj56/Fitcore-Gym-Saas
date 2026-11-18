/**
 * GymStack Design System - Spacing & Layout Tokens
 * Consistent spacing scale based on 4px base unit
 */

export const spacing = {
  // Base unit: 4px
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  7: '1.75rem',   // 28px
  8: '2rem',      // 32px
  9: '2.25rem',   // 36px
  10: '2.5rem',   // 40px
  11: '2.75rem',  // 44px
  12: '3rem',     // 48px
  14: '3.5rem',   // 56px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
  28: '7rem',     // 112px
  32: '8rem',     // 128px
  36: '9rem',     // 144px
  40: '10rem',    // 160px
  44: '11rem',    // 176px
  48: '12rem',    // 192px
  52: '13rem',    // 208px
  56: '14rem',    // 224px
  60: '15rem',    // 240px
  64: '16rem',    // 256px
  72: '18rem',    // 288px
  80: '20rem',    // 320px
  96: '24rem',    // 384px
} as const;

// Semantic spacing aliases
export const semanticSpacing = {
  // Component internal spacing
  xs: spacing[1],      // 4px - tight internal padding
  sm: spacing[2],      // 8px - small internal padding
  md: spacing[4],      // 16px - default internal padding
  lg: spacing[6],      // 24px - large internal padding
  xl: spacing[8],      // 32px - extra large internal padding

  // Layout spacing
  'layout-xs': spacing[2],   // 8px - tight component gaps
  'layout-sm': spacing[3],   // 12px - small component gaps
  'layout-md': spacing[4],   // 16px - default component gaps
  'layout-lg': spacing[6],   // 24px - large section gaps
  'layout-xl': spacing[8],   // 32px - extra large section gaps
  'layout-2xl': spacing[12], // 48px - major section gaps
  'layout-3xl': spacing[16], // 64px - page-level gaps

  // Container max widths
  'container-sm': '640px',
  'container-md': '768px',
  'container-lg': '1024px',
  'container-xl': '1280px',
  'container-2xl': '1440px',
  'container-full': '100%',

  // Sidebar widths
  'sidebar-collapsed': '64px',
  'sidebar-compact': '200px',
  'sidebar-default': '256px',
  'sidebar-wide': '320px',

  // Header/nav heights
  'header-height': '64px',
  'header-height-sm': '56px',
  'mobile-header-height': '56px',
} as const;

// Border radius scale
export const borderRadius = {
  none: '0',
  xs: '0.125rem',   // 2px
  sm: '0.25rem',    // 4px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  '2xl': '1rem',    // 16px
  '3xl': '1.5rem',  // 24px
  full: '9999px',
} as const;

// Semantic border radius
export const semanticBorderRadius = {
  button: borderRadius.lg,        // 8px
  input: borderRadius.lg,         // 8px
  card: borderRadius.xl,          // 12px
  modal: borderRadius['2xl'],     // 16px
  badge: borderRadius.full,       // pill
  avatar: borderRadius.full,      // circle
  tooltip: borderRadius.md,       // 6px
  dropdown: borderRadius.xl,      // 12px
} as const;

// Shadow scale - soft, layered, violet-tinted
export const shadows = {
  none: 'none',
  xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',

  // Brand shadows - violet-tinted
  'brand-sm': '0 0 0 1px rgba(139, 92, 246, 0.1), 0 1px 2px 0 rgba(139, 92, 246, 0.05)',
  'brand-md': '0 0 0 1px rgba(139, 92, 246, 0.15), 0 4px 8px -2px rgba(139, 92, 246, 0.15)',
  'brand-lg': '0 0 0 1px rgba(139, 92, 246, 0.2), 0 12px 24px -4px rgba(139, 92, 246, 0.2)',
  'brand-glow': '0 0 20px rgba(139, 92, 246, 0.3), 0 0 40px rgba(139, 92, 246, 0.15)',

  // Premium violet shadows
  'premium-sm': '0 0 0 1px rgba(139, 92, 246, 0.1), 0 1px 2px 0 rgba(139, 92, 246, 0.05)',
  'premium-md': '0 0 0 1px rgba(139, 92, 246, 0.15), 0 4px 8px -2px rgba(139, 92, 246, 0.15)',
  'premium-lg': '0 0 0 1px rgba(139, 92, 246, 0.2), 0 12px 24px -4px rgba(139, 92, 246, 0.2)',
  'premium-glow': '0 0 20px rgba(139, 92, 246, 0.3), 0 0 40px rgba(139, 92, 246, 0.15)',

  // Dropdown/modal shadows
  dropdown: '0 10px 40px -10px rgba(0, 0, 0, 0.4), 0 2px 8px -2px rgba(0, 0, 0, 0.2)',
  modal: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)',
} as const;

// Z-index scale
export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  toast: 800,
  max: 9999,
} as const;

// Breakpoints
export const breakpoints = {
  xs: '320px',
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

// Container queries (for future use)
export const containerQueries = {
  sm: '400px',
  md: '600px',
  lg: '800px',
  xl: '1000px',
} as const;