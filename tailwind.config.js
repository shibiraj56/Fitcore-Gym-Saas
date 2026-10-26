/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Graphite + Violet design system core tokens
        graphite: {
          950: '#0B0A10', // Primary background
          900: '#100F17', // Sidebar background
          850: '#17151F', // Main surface
          800: '#201D2B', // Elevated card surface
          700: '#292536', // Hover surface
          600: '#302B3C', // Borders
          500: '#464055',
          400: '#5F5871',
          300: '#777184', // Muted text
          200: '#A6A1B5', // Secondary text
          100: '#D5D1E1',
          50: '#F5F3FF',  // Main text
        },
        navy: {
          50: '#F5F3FF',  // Main text
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#777184', // Muted text
          500: '#A6A1B5', // Secondary text
          600: '#A6A1B5', // Secondary text
          700: '#D5D1E1',
          800: '#F5F3FF', // High-contrast text
          900: '#F5F3FF', // Main high-contrast text
          950: '#0B0A10', // Deep primary background
        },
        surface: {
          bg: '#0B0A10',        // Primary background
          sidebar: '#100F17',   // Sidebar background
          card: '#17151F',      // Main surface
          elevated: '#201D2B',  // Elevated card surface
          hover: '#292536',     // Hover surface
          border: '#302B3C',    // Borders
          muted: '#201D2B',     // Muted panel surface
        },
        brand: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA', // Bright violet
          500: '#8B5CF6', // Primary violet
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
          950: '#2E1065',
        },
        violet: {
          DEFAULT: '#8B5CF6',
          primary: '#8B5CF6',
          bright: '#A78BFA',
          glow: 'rgba(139, 92, 246, 0.25)',
        },
        accent: {
          blue: '#3B82F6',
          success: '#34D399',
          warning: '#FBBF24',
          error: '#FB7185',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px 0 rgba(0, 0, 0, 0.3)',
        'elevated': '0 4px 6px -1px rgba(0, 0, 0, 0.5), 0 2px 4px -1px rgba(0, 0, 0, 0.3)',
        'dropdown': '0 10px 15px -3px rgba(0, 0, 0, 0.6), 0 4px 6px -2px rgba(0, 0, 0, 0.4)',
        'card': '0 2px 4px -1px rgba(0, 0, 0, 0.4), 0 1px 2px -1px rgba(0, 0, 0, 0.3)',
        'violet-glow': '0 0 20px -3px rgba(139, 92, 246, 0.28)',
        'violet-subtle': '0 0 14px 0 rgba(139, 92, 246, 0.16)',
      }
    },
  },
  plugins: [],
}
