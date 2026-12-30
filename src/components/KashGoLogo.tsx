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
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-11 h-11 rounded-xl';
  const textSize =
    size === 'sm' ? 'text-base sm:text-lg' : size === 'lg' ? 'text-2xl' : 'text-lg sm:text-xl';

  return (
    <div className="inline-flex items-center gap-2 shrink-0 select-none">
      <div
        className={`${dims} overflow-hidden bg-white border border-slate-200/80 dark:border-slate-700/80 shadow-xs shrink-0 flex items-center justify-center`}
      >
        <img
          src="/assets/aistudio/image_feb1077a.png"
          alt="Safar-e-Kashmir"
          className="w-full h-full object-contain scale-105"
        />
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display font-extrabold tracking-tight whitespace-nowrap ${textSize} ${
              inverted ? 'text-white' : 'text-[#0B3B24] dark:text-white'
            }`}
          >
            Safar-e-
            <span className={inverted ? 'text-amber-300' : 'text-[#D97706]'}>K</span>
            <span className={inverted ? 'text-green-200' : 'text-[#16A34A]'}>ashmir</span>
          </span>
        </div>
      )}
    </div>
  );
};
