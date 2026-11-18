/**
 * GymStack Design System - Main Export
 * Complete design token system with light, dark, and premium themes
 */

export * from './colors';
export * from './spacing';
export * from './typography';

// Animation/transition tokens
export const transitions = {
  // Duration
  duration: {
    instant: '0ms',
    fastest: '50ms',
    fast: '100ms',
    normal: '150ms',
    slow: '200ms',
    slower: '300ms',
    slowest: '500ms',
  },

  // Easing
  easing: {
    linear: 'linear',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    // Brand-specific - subtle bounce for premium feel
    brand: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  },
} as const;

// Semantic transitions
export const semanticTransitions = {
  // Colors
  colors: `color ${transitions.duration.fast} ${transitions.easing.easeOut},
           background-color ${transitions.duration.fast} ${transitions.easing.easeOut},
           border-color ${transitions.duration.fast} ${transitions.easing.easeOut}`,

  // Transform
  transform: `transform ${transitions.duration.fast} ${transitions.easing.easeOut}`,

  // Opacity
  opacity: `opacity ${transitions.duration.fast} ${transitions.easing.easeOut}`,

  // Box shadow
  shadow: `box-shadow ${transitions.duration.normal} ${transitions.easing.easeOut}`,

  // All (for interactive elements)
  all: `all ${transitions.duration.fast} ${transitions.easing.easeOut}`,

  // Premium/gold shimmer
  shimmer: `background-position ${transitions.duration.slowest} ${transitions.easing.linear}`,
} as const;

// Motion/animation keyframes
export const keyframes = {
  // Fade
  fadeIn: `
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
  `,
  fadeOut: `
    @keyframes fadeOut {
      from { opacity: 1; }
      to { opacity: 0; }
    }
  `,

  // Slide
  slideInFromTop: `
    @keyframes slideInFromTop {
      from { transform: translateY(-100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
  `,
  slideInFromBottom: `
    @keyframes slideInFromBottom {
      from { transform: translateY(100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
  `,
  slideInFromLeft: `
    @keyframes slideInFromLeft {
      from { transform: translateX(-100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `,
  slideInFromRight: `
    @keyframes slideInFromRight {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `,

  // Scale
  scaleIn: `
    @keyframes scaleIn {
      from { transform: scale(0.95); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
  `,
  scaleOut: `
    @keyframes scaleOut {
      from { transform: scale(1); opacity: 1; }
      to { transform: scale(0.95); opacity: 0; }
    }
  `,

  // Spin
  spin: `
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  `,

  // Pulse
  pulse: `
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
  `,

  // Shimmer (for premium loading states)
  shimmer: `
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
  `,

  // Bounce (for notifications)
  bounce: `
    @keyframes bounce {
      0%, 100% { transform: translateY(-25%); animation-timing-function: cubic-bezier(0.8, 0, 1, 1); }
      50% { transform: translateY(0); animation-timing-function: cubic-bezier(0, 0, 0.2, 1); }
    }
  `,

  // Wiggle (for errors)
  wiggle: `
    @keyframes wiggle {
      0%, 100% { transform: rotate(-3deg); }
      50% { transform: rotate(3deg); }
    }
  `,
} as const;

// Component-specific token presets
export const componentTokens = {
  button: {
    height: {
      sm: '32px',
      md: '40px',
      lg: '48px',
    },
    padding: {
      sm: '0 12px',
      md: '0 16px',
      lg: '0 20px',
    },
    fontSize: {
      sm: '0.75rem',
      md: '0.875rem',
      lg: '1rem',
    },
    borderRadius: '8px',
    fontWeight: '600',
    transition: semanticTransitions.all,
  },

  input: {
    height: {
      sm: '36px',
      md: '44px',
      lg: '52px',
    },
    padding: {
      sm: '0 12px',
      md: '0 14px',
      lg: '0 16px',
    },
    fontSize: {
      sm: '0.8125rem',
      md: '0.875rem',
      lg: '1rem',
    },
    borderRadius: '8px',
    transition: semanticTransitions.colors,
  },

  card: {
    padding: {
      none: '0',
      sm: '16px',
      md: '24px',
      lg: '32px',
    },
    borderRadius: '12px',
    borderWidth: '1px',
    transition: semanticTransitions.shadow,
  },

  modal: {
    borderRadius: '16px',
    padding: '24px',
    maxWidth: {
      sm: '400px',
      md: '560px',
      lg: '800px',
      xl: '1024px',
    },
    transition: `${semanticTransitions.transform}, ${semanticTransitions.opacity}`,
  },

  dropdown: {
    borderRadius: '12px',
    padding: '8px',
    minWidth: '200px',
    maxWidth: '360px',
    shadow: 'dropdown',
    transition: `${semanticTransitions.transform}, ${semanticTransitions.opacity}`,
  },

  tooltip: {
    borderRadius: '6px',
    padding: '8px 12px',
    fontSize: '0.75rem',
    maxWidth: '280px',
    shadow: 'lg',
    transition: `${semanticTransitions.transform}, ${semanticTransitions.opacity}`,
  },

  badge: {
    borderRadius: '9999px',
    padding: {
      sm: '2px 8px',
      md: '4px 12px',
    },
    fontSize: {
      sm: '0.6875rem',
      md: '0.75rem',
    },
    fontWeight: '600',
  },

  avatar: {
    size: {
      xs: '24px',
      sm: '32px',
      md: '40px',
      lg: '48px',
      xl: '64px',
      '2xl': '80px',
    },
    borderRadius: '9999px',
    borderWidth: '2px',
  },

  table: {
    headerHeight: '44px',
    rowHeight: '52px',
    cellPadding: '0 16px',
    headerFontSize: '0.75rem',
    bodyFontSize: '0.875rem',
    borderWidth: '1px',
  },

  skeleton: {
    borderRadius: '8px',
    animation: 'pulse 2s ease-in-out infinite',
  },
} as const;

// Focus ring styles (accessible)
export const focusRing = {
  width: '2px',
  offset: '2px',
  color: 'var(--brand-primary)',
  style: 'solid',
} as const;

// Selection styles
export const selection = {
  backgroundColor: 'var(--brand-primary)',
  color: 'var(--text-inverse)',
} as const;

// Scrollbar styles
export const scrollbar = {
  width: '6px',
  track: 'var(--bg-sidebar)',
  thumb: 'var(--border-primary)',
  thumbHover: 'var(--brand-primary)',
  radius: '9999px',
} as const;