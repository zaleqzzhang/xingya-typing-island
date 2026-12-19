import type { CSSProperties } from 'react';

const COLORS = ['#FF7A66', '#FFD25A', '#2FB995', '#4A8DF8', '#A763E8', '#FF9F43'];

export function Confetti({ count = 42 }: { count?: number }) {
  return (
    <div className="confetti-layer" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => {
        const left = (index * 37) % 100;
        const delay = ((index * 13) % 20) / 18;
        const duration = 2.4 + ((index * 7) % 15) / 10;
        const size = 7 + ((index * 5) % 8);
        const rotate = (index * 53) % 360;
        return (
          <span
            key={index}
            className={`confetti-piece ${index % 3 === 0 ? 'is-round' : ''}`}
            style={
              {
                left: `${left}%`,
                width: `${size}px`,
                height: `${index % 4 === 0 ? size * 0.45 : size}px`,
                background: COLORS[index % COLORS.length],
                animationDelay: `${delay}s`,
                animationDuration: `${duration}s`,
                transform: `rotate(${rotate}deg)`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
