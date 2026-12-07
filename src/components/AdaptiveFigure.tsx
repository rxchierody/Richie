import React, { useLayoutEffect, useRef } from 'react';
import { cn, getAdaptiveFigureSize, type AdaptiveFigureVariant } from '../lib/utils';

interface AdaptiveFigureProps {
  text: string;
  variant?: AdaptiveFigureVariant;
  className?: string;
}

export const AdaptiveFigure = ({
  text,
  variant = 'stat' as AdaptiveFigureVariant,
  className,
}: AdaptiveFigureProps) => {
  const elRef = useRef<HTMLParagraphElement | null>(null);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const fit = () => {
      el.style.fontSize = '';
      const availableWidth = el.clientWidth;
      if (availableWidth <= 0) return;

      const contentWidth = el.scrollWidth;
      if (contentWidth > availableWidth) {
        const computedPx = parseFloat(window.getComputedStyle(el).fontSize) || 20;
        let nextPx = Math.max(9, Math.floor(computedPx * (availableWidth / contentWidth) * 0.96));
        el.style.fontSize = `${nextPx}px`;

        let guard = 0;
        while (el.scrollWidth > el.clientWidth && nextPx > 9 && guard < 16) {
          nextPx = Math.max(9, nextPx - 0.5);
          el.style.fontSize = `${nextPx}px`;
          guard += 1;
        }
      }
    };

    fit();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => fit());
      ro.observe(el);
      if (el.parentElement) ro.observe(el.parentElement);
      return () => ro.disconnect();
    }
  }, [text, variant, className]);

  return (
    <p
      ref={elRef}
      title={text}
      className={cn(
        getAdaptiveFigureSize(text, variant),
        'block w-full max-w-full whitespace-nowrap overflow-hidden tabular-nums leading-tight',
        className
      )}
    >
      {text}
    </p>
  );
};
