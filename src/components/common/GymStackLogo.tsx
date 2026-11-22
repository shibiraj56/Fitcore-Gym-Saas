import React, { useState } from 'react';

export interface GymStackIconProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'emerald' | 'white' | 'dark' | 'gradient' | 'violet';
  alt?: string;
}

const iconSizeMap: Record<string, string> = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
  xl: 'w-12 h-12',
  '2xl': 'w-16 h-16',
};

/**
 * GymStack 3D Neon Purple Dumbbell-G Icon.
 * Uses the official cropped symbol asset from the GymStack brand identity.
 * Includes graceful SVG fallback in case image asset cannot be loaded.
 */
export const GymStackIcon: React.FC<GymStackIconProps> = ({
  className = '',
  size = 'md',
  variant = 'violet',
  alt = 'GymStack — Gym Management',
}) => {
  const [hasError, setHasError] = useState(false);
  const sizeClasses = iconSizeMap[size] || iconSizeMap.md;

  if (hasError) {
    // Graceful SVG fallback preserving geometric stack & neon violet palette
    return (
      <svg
        className={`${sizeClasses} ${className} flex-shrink-0`}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={alt}
      >
        <defs>
          <linearGradient id="gymstack-violet-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="gymstack-emerald-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <linearGradient id="gymstack-navy-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>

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
        {/* Dumbbell plates */}
        <rect x="6" y="14" width="4" height="12" rx="2" fill="#FFFFFF" fillOpacity={0.9} />
        <rect x="30" y="14" width="4" height="12" rx="2" fill="#FFFFFF" fillOpacity={0.9} />
        <rect x="10" y="18.5" width="20" height="3" rx="1.5" fill="#FFFFFF" fillOpacity={0.8} />
        {/* Stylized G */}
        <path
          d="M 26 12 H 18 C 14.7 12 13 14 13 18 V 22 C 13 26 15 28 19 28 H 23 C 26 28 27 26 27 23 V 19 H 19 V 22 H 24 V 24 C 24 25.5 23 26 21 26 H 18 C 15.5 26 15 24 15 21 V 19 C 15 16 16.5 14 19 14 H 26 V 12 Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center flex-shrink-0 select-none ${sizeClasses} ${className}`}
    >
      <img
        src="/gymstack-symbol.png"
        alt={alt}
        className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(139,92,246,0.35)]"
        onError={() => setHasError(true)}
        loading="eager"
      />
    </div>
  );
};

export interface GymStackLogoProps {
  variant?: 'full' | 'symbol' | 'wordmark';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  inverted?: boolean;
  showTagline?: boolean;
  showSubtitle?: boolean;
  showAttribution?: boolean;
  alt?: string;
  layout?: 'horizontal' | 'vertical';
}

const logoHeightMap: Record<string, string> = {
  xs: 'h-6',
  sm: 'h-8 sm:h-9',
  md: 'h-10 sm:h-12',
  lg: 'h-14 sm:h-16',
  xl: 'h-20 sm:h-24',
  '2xl': 'h-28 sm:h-36',
};

const fullIconSizeMap: Record<string, { icon: string; text: string; iconProp: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' }> = {
  xs: { icon: 'h-5 w-5', text: 'text-sm sm:text-base', iconProp: 'xs' },
  sm: { icon: 'h-7 w-7', text: 'text-base sm:text-lg', iconProp: 'sm' },
  md: { icon: 'h-8 sm:h-9 w-8 sm:w-9', text: 'text-xl sm:text-2xl', iconProp: 'md' },
  lg: { icon: 'h-10 sm:h-12 w-10 sm:w-12', text: 'text-2xl sm:text-3xl', iconProp: 'lg' },
  xl: { icon: 'h-12 sm:h-14 w-12 sm:w-14', text: 'text-3xl sm:text-4xl', iconProp: 'xl' },
  '2xl': { icon: 'h-16 sm:h-20 w-16 sm:w-20', text: 'text-4xl sm:text-5xl', iconProp: '2xl' },
};

const wordmarkHeightMap: Record<string, string> = {
  xs: 'h-5',
  sm: 'h-6',
  md: 'h-8 sm:h-9',
  lg: 'h-10 sm:h-12',
  xl: 'h-14 sm:h-16',
  '2xl': 'h-20 sm:h-24',
};

/**
 * Official GymStack Product Logo Component.
 * Supports:
 *  - 'full': Original neon 3D dumbbell symbol + GymStack gradient wordmark + GYM MANAGEMENT subtitle
 *  - 'symbol': Compact 3D dumbbell-G icon for collapsed nav, mobile, and small avatars
 *  - 'wordmark': Horizontal branding for topbars and headers
 */
export const GymStackLogo: React.FC<GymStackLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  inverted = true,
  showTagline = false,
  showSubtitle = true,
  showAttribution = false,
  alt = 'GymStack — Gym Management',
  layout,
}) => {
  const [fullImgError, setFullImgError] = useState(false);
  const [wordmarkImgError, setWordmarkImgError] = useState(false);

  // 1. Symbol Only Variant
  if (variant === 'symbol') {
    const iconSize = size === '2xl' ? '2xl' : size === 'xl' ? 'xl' : size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : size === 'xs' ? 'xs' : 'md';
    return <GymStackIcon size={iconSize} className={className} alt={alt} />;
  }

  // 2. Full Neon 3D Logo Variant with official 3D icon AND complete GymStack wordmark
  if (variant === 'full') {
    const resolvedLayout = layout || (showTagline || className.includes('text-center') || className.includes('mx-auto') ? 'vertical' : 'horizontal');
    const sizeConfig = fullIconSizeMap[size] || fullIconSizeMap.md;

    // Render image or graceful SVG fallback icon
    const renderIcon = () => (
      <div className="flex-shrink-0 select-none">
        {!fullImgError ? (
          <img
            src="/gymstack-logo.png"
            alt={alt}
            className={`${sizeConfig.icon} object-contain filter drop-shadow-[0_4px_16px_rgba(139,92,246,0.35)] transition-transform duration-200`}
            onError={() => setFullImgError(true)}
            loading="eager"
          />
        ) : (
          <GymStackIcon
            size={sizeConfig.iconProp}
            variant={inverted ? 'violet' : 'violet'}
            className="filter drop-shadow-[0_4px_16px_rgba(139,92,246,0.35)]"
            alt={alt}
          />
        )}
      </div>
    );

    // Complete GymStack Wordmark with crisp white/charcoal and purple accent
    const renderWordmark = () => (
      <span className={`font-black tracking-tight font-sans leading-none ${sizeConfig.text} ${inverted ? 'text-white' : 'text-[#171827]'}`}>
        Gym<span className={inverted ? 'text-[#A855F7]' : 'text-[#7C3AED]'}>Stack</span>
      </span>
    );

    if (resolvedLayout === 'vertical') {
      return (
        <div className={`inline-flex flex-col items-center justify-center select-none ${className}`}>
          {/* Centered Lockup: Official 3D Icon & Complete GymStack Wordmark */}
          <div className="inline-flex items-center justify-center gap-2.5">
            {renderIcon()}
            {renderWordmark()}
          </div>

          {showSubtitle && !showTagline && (
            <span className={`font-bold tracking-wider uppercase font-sans text-[9px] sm:text-[10px] leading-tight mt-1 text-center ${inverted ? 'text-white/70' : 'text-[#667085]'}`}>
              Gym Management
            </span>
          )}

          {showTagline && (
            <p className={`text-xs font-medium italic mt-1.5 tracking-wide text-center ${inverted ? 'text-[#DDD6FE]' : 'text-[#667085]'}`}>
              Your Gym. Everything Connected.
            </p>
          )}

          {showAttribution && (
            <p className={`text-[10px] mt-1 tracking-tight text-center ${inverted ? 'text-white/50' : 'text-[#667085]'}`}>
              Powered by <strong className={`font-semibold ${inverted ? 'text-white/80' : 'text-[#7C3AED]'}`}>SR CODE LABS</strong>
            </p>
          )}
        </div>
      );
    }

    // Default Horizontal Layout: Icon + (GymStack Wordmark + Subtitle / Tagline)
    return (
      <div className={`inline-flex items-center gap-2.5 sm:gap-3 select-none ${className}`}>
        {renderIcon()}
        <div className="flex flex-col text-left min-w-0">
          <div className="flex items-center">
            {renderWordmark()}
          </div>

          {showSubtitle && (
            <span className={`font-bold tracking-wider uppercase font-sans text-[9px] sm:text-[10px] leading-tight mt-1 ${inverted ? 'text-white/70' : 'text-[#667085]'}`}>
              Gym Management
            </span>
          )}

          {showTagline && (
            <span className={`text-xs mt-0.5 font-medium italic ${inverted ? 'text-[#DDD6FE]' : 'text-[#7C3AED]'}`}>
              Your Gym. Everything Connected.
            </span>
          )}

          {showAttribution && (
            <span className={`text-[9px] mt-0.5 tracking-tight ${inverted ? 'text-white/50' : 'text-[#667085]'}`}>
              Powered by <strong className={`font-semibold ${inverted ? 'text-white/80' : 'text-[#7C3AED]'}`}>SR CODE LABS</strong>
            </span>
          )}
        </div>
      </div>
    );
  }

  // 3. Wordmark / Horizontal Layout Variant (e.g. Sidebar header, Top navigation)
  if (variant === 'wordmark' && !wordmarkImgError) {
    const wmHeight = wordmarkHeightMap[size] || wordmarkHeightMap.md;

    return (
      <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <img
          src="/gymstack-wordmark.png"
          alt={alt}
          className={`${wmHeight} w-auto max-w-full object-contain filter drop-shadow-[0_2px_12px_rgba(139,92,246,0.25)]`}
          onError={() => setWordmarkImgError(true)}
          loading="eager"
        />

        {showAttribution && (
          <span className="text-[9px] text-navy-400 font-mono tracking-tight ml-1">
            by <strong className="text-brand-300 font-semibold">SR CODE LABS</strong>
          </span>
        )}
      </div>
    );
  }

  // 4. Structured Composite Fallback (Hybrid Icon + Clean Typography)
  const iconSize = size === 'sm' ? 'sm' : size === 'lg' ? 'xl' : size === 'xl' ? '2xl' : 'md';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <GymStackIcon
        size={iconSize}
        variant={inverted ? 'violet' : 'violet'}
        className="shadow-violet-subtle"
        alt={alt}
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
            } text-white`}
          >
            Gym<span className="text-brand-400">Stack</span>
          </span>
        </div>

        {showSubtitle && (
          <span className="font-bold tracking-wider uppercase font-sans text-[9px] sm:text-[10px] leading-tight text-navy-400">
            Gym Management Platform
          </span>
        )}

        {showTagline && (
          <span className="text-xs mt-0.5 font-medium italic text-brand-400">
            Your Gym. Everything Connected.
          </span>
        )}

        {showAttribution && (
          <span className="text-[9px] mt-0.5 tracking-tight text-navy-400">
            Powered by <strong className="font-semibold text-brand-300">SR CODE LABS</strong>
          </span>
        )}
      </div>
    </div>
  );
};
