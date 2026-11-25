import React, { useRef, useCallback } from 'react';

interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  recommended?: boolean;
  recGlowColor?: string;
  glassBlur?: number;
  children: React.ReactNode;
}

/**
 * Zero-rerender cursor-tracking Liquid Glass container.
 * Updates CSS custom properties (--mx, --my) directly on the DOM node
 * so specular rim reflections and chromatic prism bevels follow the pointer at 60fps.
 */
export const LiquidGlassSurface = React.forwardRef<HTMLDivElement, LiquidGlassSurfaceProps>(
  (
    {
      recommended = false,
      recGlowColor,
      glassBlur,
      className = '',
      style,
      onPointerMove,
      children,
      ...rest
    },
    forwardedRef
  ) => {
    const innerRef = useRef<HTMLDivElement | null>(null);

    const setRefs = useCallback(
      (node: HTMLDivElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const el = innerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          el.style.setProperty('--mx', `${x.toFixed(1)}px`);
          el.style.setProperty('--my', `${y.toFixed(1)}px`);
        }
        onPointerMove?.(e);
      },
      [onPointerMove]
    );

    const mergedStyle: React.CSSProperties = {
      ...style,
      ...(recGlowColor ? ({ '--rec-glow': recGlowColor } as React.CSSProperties) : {}),
      ...(glassBlur !== undefined ? ({ '--glass-blur': `${glassBlur}px` } as React.CSSProperties) : {}),
    };

    return (
      <div
        ref={setRefs}
        onPointerMove={handlePointerMove}
        style={mergedStyle}
        className={`liquid-glass ${recommended ? 'liquid-glass-recommended' : ''} ${className}`}
        {...rest}
      >
        <div className="liquid-refract-rim" />
        {children}
      </div>
    );
  }
);

LiquidGlassSurface.displayName = 'LiquidGlassSurface';
