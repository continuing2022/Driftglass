import React from 'react';

/**
 * Hidden SVG filter primitives providing genuine optical lens refraction
 * and subtle chromatic edge dispersion for visionOS Liquid Glass surfaces.
 */
export const LiquidGlassDefs: React.FC = () => {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 opacity-0"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Subtle curved-meniscus optical displacement */}
        <filter id="liquid-glass-displacement" x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.022"
            numOctaves={2}
            seed={7}
            result="refractNoise"
          />
          <feGaussianBlur in="refractNoise" stdDeviation="2.2" result="smoothLens" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothLens"
            scale={7}
            xChannelSelector="R"
            yChannelSelector="G"
            result="displaced"
          />
        </filter>

        {/* Prismatic chromatic aberration for bright glass edges & SVG connector threads */}
        <filter id="chromatic-prism-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feOffset in="SourceGraphic" dx="-0.9" dy="0" result="redShift" />
          <feOffset in="SourceGraphic" dx="0.9" dy="0" result="cyanShift" />
          <feColorMatrix
            in="redShift"
            type="matrix"
            values="1 0 0 0 0  0 0.2 0 0 0  0 0 0.4 0 0  0 0 0 0.7 0"
            result="redTint"
          />
          <feColorMatrix
            in="cyanShift"
            type="matrix"
            values="0.2 0 0 0 0  0 0.95 0 0 0  0 0 1 0 0  0 0 0 0.75 0"
            result="cyanTint"
          />
          <feBlend mode="screen" in="redTint" in2="cyanTint" result="prism" />
          <feBlend mode="screen" in="SourceGraphic" in2="prism" />
        </filter>
      </defs>
    </svg>
  );
};
