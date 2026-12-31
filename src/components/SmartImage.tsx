import { Layers } from 'lucide-react';
import { useState } from 'react';

interface SmartImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  tone?: 'navy' | 'slate' | 'cobalt' | 'brass';
  priority?: boolean;
}

const TONE_CLASSES: Record<NonNullable<SmartImageProps['tone']>, string> = {
  navy: 'from-[#07111F] via-[#0D1C33] to-[#172E50]',
  slate: 'from-[#0E1726] via-[#1B2940] to-[#324259]',
  cobalt: 'from-[#0D1C33] via-[#163B6B] to-[#1E4E8C]',
  brass: 'from-[#14171D] via-[#242934] to-[#524022]',
};

export function SmartImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  tone = 'navy',
  priority = false,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col justify-between bg-gradient-to-br ${TONE_CLASSES[tone]} p-6 text-[#F7F5F0] overflow-hidden ${className}`}
      >
        <div className="bg-navy-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative z-10 flex items-center justify-between text-[#F7F5F0]/60">
          <Layers className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="relative z-10 max-w-xs">
          <p className="font-display text-lg font-semibold tracking-tight text-[#F7F5F0]/95 leading-snug">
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
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
    />
  );
}
