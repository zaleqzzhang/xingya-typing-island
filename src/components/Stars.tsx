import { Star } from 'lucide-react';

export function Stars({
  count,
  size = 20,
  total = 3,
  className = '',
}: {
  count: number;
  size?: number;
  total?: number;
  className?: string;
}) {
  return (
    <span className={`stars-row ${className}`} aria-label={`${count} 颗星`}>
      {Array.from({ length: total }).map((_, index) => (
        <Star
          key={index}
          size={size}
          strokeWidth={2.2}
          className={index < count ? 'star-filled' : 'star-empty'}
          fill={index < count ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}

export function LogoMark({ size = 42 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="15" fill="url(#logo-bg)" />
      <path
        d="M24 7.2l4.2 8.5 9.3 1.4-6.7 6.6 1.6 9.3L24 28.6 15.6 33l1.6-9.3-6.7-6.6 9.3-1.4L24 7.2z"
        fill="#FFD25A"
      />
      <circle cx="19.7" cy="30.5" r="2.1" fill="#17324D" />
      <circle cx="28.3" cy="30.5" r="2.1" fill="#17324D" />
      <path d="M21 36c1.8 1.8 4.2 1.8 6 0" stroke="#17324D" strokeWidth="2.1" strokeLinecap="round" />
      <defs>
        <linearGradient id="logo-bg" x1="6" y1="4" x2="43" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#64DDBB" />
          <stop offset="1" stopColor="#25AD90" />
        </linearGradient>
      </defs>
    </svg>
  );
}
