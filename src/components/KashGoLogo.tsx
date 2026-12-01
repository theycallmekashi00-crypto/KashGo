import React from 'react';

interface KashGoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  showWordmark?: boolean;
}

export const KashGoLogo: React.FC<KashGoLogoProps> = ({
  size = 'md',
  inverted = false,
  showWordmark = true,
}) => {
  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-10 h-10 rounded-xl';
  const textSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div
        className={`${dims} flex items-center justify-center shadow-sm ${
          inverted
            ? 'bg-white text-[#16A34A]'
            : 'bg-[#16A34A] text-white'
        }`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className={size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6'}
          aria-hidden="true"
        >
          {/* Mountain peaks */}
          <path
            d="M3 24L11 11L16.5 19.5L20.5 14L29 24H3Z"
            fill="currentColor"
            fillOpacity="0.24"
          />
          <path
            d="M4 24L11.2 12L16.5 20L20.5 14.5L28 24"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Small Chinar leaf motif above peak */}
          <path
            d="M16 4L17.4 7.2L20.8 6.4L18.5 9.1L20.4 11.4L16.8 10.6L16 13.5L15.2 10.6L11.6 11.4L13.5 9.1L11.2 6.4L14.6 7.2L16 4Z"
            fill="currentColor"
          />
        </svg>
      </div>
      {showWordmark && (
        <span
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${textSize} ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          Kash<span className={inverted ? 'text-green-200' : 'text-[#16A34A]'}>Go</span>
        </span>
      )}
    </div>
  );
};
