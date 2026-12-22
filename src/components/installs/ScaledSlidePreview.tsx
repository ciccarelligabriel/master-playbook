import { useEffect, useRef, useState } from 'react';
import {
  LOGICAL_SLIDE_HEIGHT,
  LOGICAL_SLIDE_WIDTH,
  SlideRenderer,
  type SlideRendererProps,
} from './SlideRenderer';

interface ScaledSlidePreviewProps extends SlideRendererProps {
  className?: string;
}

/**
 * Renders a fixed 1920x1080 logical slide scaled cleanly to fit any container width/height.
 */
export function ScaledSlidePreview({
  className = '',
  interactive,
  onUpdateSlide,
  ...rendererProps
}: ScaledSlidePreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.5);
  const isInteractive = Boolean(interactive ?? onUpdateSlide);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = (width: number, height: number) => {
      if (width <= 0) return;
      const scaleX = width / LOGICAL_SLIDE_WIDTH;
      const nextScale =
        height > 0 ? Math.min(scaleX, height / LOGICAL_SLIDE_HEIGHT) : scaleX;
      setScale(nextScale);
    };

    const rect = el.getBoundingClientRect();
    updateScale(rect.width, rect.height);

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const nextRect = el.getBoundingClientRect();
      updateScale(nextRect.width, nextRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scaledWidth = LOGICAL_SLIDE_WIDTH * scale;
  const scaledHeight = LOGICAL_SLIDE_HEIGHT * scale;

  return (
    <div
      ref={containerRef}
      className={`flex h-full w-full min-h-0 min-w-0 items-center justify-center overflow-hidden ${className}`}
    >
      <div
        style={{
          width: scaledWidth,
          height: scaledHeight,
          position: 'relative',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: LOGICAL_SLIDE_WIDTH,
            height: LOGICAL_SLIDE_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: isInteractive ? 'auto' : 'none',
          }}
        >
          <SlideRenderer
            {...rendererProps}
            interactive={isInteractive}
            onUpdateSlide={onUpdateSlide}
          />
        </div>
      </div>
    </div>
  );
}
