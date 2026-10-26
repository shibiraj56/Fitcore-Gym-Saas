import React from 'react';

interface GymStackIconProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'emerald' | 'white' | 'dark' | 'gradient' | 'violet';
}

const sizeMap = {
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
  xl: 'w-12 h-12',
  '2xl': 'w-14 h-14',
};

/**
 * Geometric fitness/stack-inspired brand icon for GymStack.
 * Symbolizes modern pin-loaded weight stacks, fitness dumbbells, and unified cloud software tiers.
 */
export const GymStackIcon: React.FC<GymStackIconProps> = ({
  className = '',
  size = 'md',
  variant = 'gradient',
}) => {
  const sizeClasses = sizeMap[size] || sizeMap.md;

  return (
    <svg
      className={`${sizeClasses} ${className} flex-shrink-0`}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="GymStack Brand Icon"
    >
      <defs>
        <linearGradient id="gymstack-emerald-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="gymstack-navy-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="gymstack-pin-grad" x1="20" y1="4" x2="20" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id="gymstack-violet-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>

      {/* Rounded Container Plate / Shield Background */}
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill={
          variant === 'white'
            ? '#FFFFFF'
            : variant === 'emerald'
            ? '#10B981'
            : variant === 'violet'
            ? 'url(#gymstack-violet-grad)'
            : 'url(#gymstack-navy-grad)'
        }
      />

      {/* Top Stack Plate (Light / Speed tier) */}
      <rect
        x="11"
        y="9"
        width="18"
        height="4"
        rx="2"
        fill={variant === 'white' ? '#0F172A' : '#10B981'}
        fillOpacity={variant === 'white' ? 0.75 : 0.85}
      />

      {/* Middle Stack Plate (Endurance / Balance tier) */}
      <rect
        x="8"
        y="16"
        width="24"
        height="4.5"
        rx="2.25"
        fill={variant === 'white' ? '#0F172A' : '#10B981'}
        fillOpacity={variant === 'white' ? 0.9 : 0.95}
      />

      {/* Base Stack Plate (Power / Strength Foundation) */}
      <rect
        x="6"
        y="23.5"
        width="28"
        height="5"
        rx="2.5"
        fill={variant === 'white' ? '#059669' : '#34D399'}
      />

      {/* Central Selector Barbell Pin / Connected Stack Core */}
      <rect
        x="18.5"
        y="6"
        width="3"
        height="26"
        rx="1.5"
        fill={variant === 'white' ? '#10B981' : '#FFFFFF'}
      />

      {/* Magnetic Pin Selector Indicator Knob */}
      <circle
        cx="20"
        cy="18.25"
        r="2.2"
        fill={variant === 'white' ? '#059669' : '#10B981'}
        stroke={variant === 'white' ? '#FFFFFF' : '#0F172A'}
        strokeWidth="1.2"
      />
    </svg>
  );
};

interface GymStackLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  inverted?: boolean; // For dark backgrounds (e.g. Sidebar)
  showTagline?: boolean;
  showSubtitle?: boolean;
  showAttribution?: boolean;
}

export const GymStackLogo: React.FC<GymStackLogoProps> = ({
  className = '',
  size = 'md',
  inverted = false,
  showTagline = false,
  showSubtitle = true,
  showAttribution = false,
}) => {
  const iconSize = size === 'sm' ? 'sm' : size === 'lg' ? 'xl' : size === 'xl' ? '2xl' : 'md';

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <GymStackIcon
        size={iconSize}
        variant={inverted ? 'gradient' : 'gradient'}
        className="shadow-sm"
      />
      <div className="flex flex-col text-left">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-black tracking-tight font-sans ${
              size === 'sm'
                ? 'text-base'
                : size === 'lg'
                ? 'text-2xl sm:text-3xl'
                : size === 'xl'
                ? 'text-3xl sm:text-4xl'
                : 'text-lg'
            } ${inverted ? 'text-white' : 'text-navy-900'}`}
          >
            Gym<span className="text-brand-500">Stack</span>
          </span>
        </div>

        {showSubtitle && (
          <span
            className={`font-bold tracking-wider uppercase font-sans text-[9px] sm:text-[10px] leading-tight ${
              inverted ? 'text-navy-400' : 'text-navy-500'
            }`}
          >
            Gym Management Platform
          </span>
        )}

        {showTagline && (
          <span
            className={`text-xs mt-0.5 font-medium italic ${
              inverted ? 'text-brand-400' : 'text-brand-600'
            }`}
          >
            Your Gym. Everything Connected.
          </span>
        )}

        {showAttribution && (
          <span
            className={`text-[9px] mt-0.5 tracking-tight ${
              inverted ? 'text-navy-500' : 'text-navy-400'
            }`}
          >
            Powered by <strong className="font-semibold">SR CODE LABS</strong>
          </span>
        )}
      </div>
    </div>
  );
};
