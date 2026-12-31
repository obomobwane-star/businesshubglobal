import { Layers } from 'lucide-react';
import { useState } from 'react';

interface SmartImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  tone?: 'navy' | 'slate' | 'cobalt' | 'brass';
}

const TONE_CLASSES: Record<NonNullable<SmartImageProps['tone']>, string> = {
  navy: 'from-[#060D1A] via-[#0F1E3A] to-[#1A335C]',
  slate: 'from-[#0F172A] via-[#1E293B] to-[#334155]',
  cobalt: 'from-[#0B1528] via-[#1E3A8A] to-[#1D4ED8]',
  brass: 'from-[#111827] via-[#1F2937] to-[#4A3B22]',
};

export function SmartImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  tone = 'navy',
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col justify-between bg-gradient-to-br ${TONE_CLASSES[tone]} p-6 text-white overflow-hidden ${className}`}
      >
        <div className="bg-navy-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative z-10 flex items-center justify-between text-white/60">
          <Layers className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="relative z-10 max-w-xs">
          <p className="font-display text-lg font-semibold tracking-tight text-white/95 leading-snug">
            {title || alt}
          </p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
