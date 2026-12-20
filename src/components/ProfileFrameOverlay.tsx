import React from 'react';
import { DiscordFrameEffect } from '../game/cosmetics';

interface ProfileFrameOverlayProps {
  effect?: DiscordFrameEffect;
  compact?: boolean;
  zIndexClass?: string;
}

/**
 * Purely visual animated overlay inspired by Discord Profile Effects & Avatar Decorations.
 * Always pointer-events-none so underlying buttons/scroll remain 100% interactive.
 */
export const ProfileFrameOverlay: React.FC<ProfileFrameOverlayProps> = ({
  effect,
  compact = false,
  zIndexClass = 'z-[1]',
}) => {
  if (!effect) return null;

  switch (effect) {
    case 'sakura':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-b from-pink-400/15 via-transparent to-pink-500/10" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className="discord-petal absolute -top-2 rounded-full bg-pink-300/85 shadow-[0_0_8px_rgba(244,114,182,0.8)]"
              style={{
                left: `${10 + i * 16}%`,
                width: compact ? '6px' : '9px',
                height: compact ? '4px' : '6px',
                animationDelay: `${i * 0.65}s`,
                animationDuration: `${3.6 + (i % 3) * 0.7}s`,
              }}
            />
          ))}
        </div>
      );

    case 'galaxy':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-tr from-indigo-950/35 via-transparent to-sky-400/20" />
          {[
            [12, 20],
            [28, 65],
            [45, 16],
            [62, 74],
            [78, 28],
            [88, 58],
            [22, 44],
            [72, 14],
          ].map(([x, y], i) => (
            <span
              key={i}
              className="discord-star absolute rounded-full bg-white shadow-[0_0_8px_rgba(129,140,248,0.95)]"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: compact ? '3px' : '4px',
                height: compact ? '3px' : '4px',
                animationDelay: `${i * 0.28}s`,
              }}
            />
          ))}
        </div>
      );

    case 'cat_ears':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-b from-fuchsia-500/18 via-transparent to-purple-500/15" />
          <svg
            viewBox="0 0 120 32"
            className={`absolute left-1/2 -translate-x-1/2 top-0 ${compact ? 'w-16 h-5' : 'w-28 h-8'}`}
            fill="none"
          >
            <path
              d="M12 28 L24 4 L42 26 Z"
              fill="#EC4899"
              fillOpacity="0.35"
              stroke="#F472B6"
              strokeWidth="2.5"
            />
            <path
              d="M108 28 L96 4 L78 26 Z"
              fill="#A855F7"
              fillOpacity="0.35"
              stroke="#E879F9"
              strokeWidth="2.5"
            />
            <path d="M19 24 L25 11 L35 23 Z" fill="#FBCFE8" fillOpacity="0.55" />
            <path d="M101 24 L95 11 L85 23 Z" fill="#FBCFE8" fillOpacity="0.55" />
          </svg>
        </div>
      );

    case 'angel':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-b from-amber-100/20 via-transparent to-yellow-200/10" />
          <div
            className={`absolute left-1/2 -translate-x-1/2 rounded-full border-2 border-yellow-100/90 shadow-[0_0_16px_rgba(254,240,138,0.95)] ${
              compact ? 'top-1 w-14 h-3.5' : 'top-1.5 w-24 h-5'
            }`}
          />
          {[18, 50, 82].map((x, i) => (
            <span
              key={i}
              className="discord-star absolute rounded-full bg-yellow-100"
              style={{
                left: `${x}%`,
                top: `${compact ? 65 : 22}%`,
                width: '4px',
                height: '4px',
                animationDelay: `${i * 0.4}s`,
              }}
            />
          ))}
        </div>
      );

    case 'devil':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-t from-red-600/22 via-transparent to-rose-900/25" />
          <svg
            viewBox="0 0 120 32"
            className={`absolute left-1/2 -translate-x-1/2 top-0 ${compact ? 'w-16 h-5' : 'w-28 h-8'}`}
            fill="none"
          >
            <path
              d="M28 28 Q14 16 18 3 Q32 10 38 26 Z"
              fill="#EF4444"
              fillOpacity="0.65"
              stroke="#FCA5A5"
              strokeWidth="2"
            />
            <path
              d="M92 28 Q106 16 102 3 Q88 10 82 26 Z"
              fill="#EF4444"
              fillOpacity="0.65"
              stroke="#FCA5A5"
              strokeWidth="2"
            />
          </svg>
          {[14, 34, 66, 86].map((x, i) => (
            <span
              key={i}
              className="discord-ember absolute bottom-0 rounded-full bg-red-400 shadow-[0_0_8px_#EF4444]"
              style={{
                left: `${x}%`,
                width: compact ? '4px' : '6px',
                height: compact ? '4px' : '6px',
                animationDelay: `${i * 0.55}s`,
              }}
            />
          ))}
        </div>
      );

    case 'cyberpunk':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/12 via-transparent to-rose-500/15" />
          <div className="discord-scanline absolute inset-x-0 h-5 bg-gradient-to-b from-transparent via-cyan-300/35 to-transparent" />
          <div className="absolute top-1 left-2 right-2 h-[2px] bg-gradient-to-r from-cyan-400 via-transparent to-rose-500 opacity-75" />
          <div className="absolute bottom-1 left-2 right-2 h-[2px] bg-gradient-to-r from-rose-500 via-transparent to-cyan-400 opacity-75" />
        </div>
      );

    case 'lightning':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-br from-sky-400/15 via-transparent to-yellow-300/15" />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="discord-bolt absolute inset-0 w-full h-full"
            fill="none"
          >
            <path d="M18 0 L10 34 L22 38 L8 100" stroke="#38BDF8" strokeWidth="2.5" />
            <path d="M84 0 L76 42 L90 46 L74 100" stroke="#FACC15" strokeWidth="2.5" />
          </svg>
        </div>
      );

    case 'aurora':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="discord-aurora absolute -inset-x-10 top-0 h-2/3 bg-gradient-to-r from-emerald-400/25 via-cyan-300/30 to-indigo-400/25 blur-md" />
          <div
            className="discord-aurora absolute -inset-x-10 bottom-0 h-1/2 bg-gradient-to-r from-sky-400/15 via-emerald-300/20 to-teal-300/15 blur-md"
            style={{ animationDelay: '1.6s' }}
          />
        </div>
      );

    case 'hellfire':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-t from-orange-500/28 via-red-500/8 to-transparent" />
          {[8, 22, 38, 54, 70, 86].map((x, i) => (
            <span
              key={i}
              className="discord-ember absolute bottom-0 rounded-full bg-amber-300 shadow-[0_0_10px_#F97316]"
              style={{
                left: `${x}%`,
                width: compact ? '4px' : '7px',
                height: compact ? '4px' : '7px',
                animationDelay: `${i * 0.42}s`,
                animationDuration: `${2.1 + (i % 3) * 0.5}s`,
              }}
            />
          ))}
        </div>
      );

    case 'dragon':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div
            className="discord-aurora absolute -inset-8 bg-gradient-to-r from-emerald-400/22 via-amber-400/22 to-emerald-500/18 blur-md"
          />
          <div className="absolute top-1.5 left-2 w-4 h-4 border-t-2 border-l-2 border-amber-300/90" />
          <div className="absolute top-1.5 right-2 w-4 h-4 border-t-2 border-r-2 border-amber-300/90" />
          <div className="absolute bottom-1.5 left-2 w-4 h-4 border-b-2 border-l-2 border-emerald-300/90" />
          <div className="absolute bottom-1.5 right-2 w-4 h-4 border-b-2 border-r-2 border-emerald-300/90" />
        </div>
      );

    case 'butterfly':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-400/16 via-transparent to-cyan-300/18" />
          {[
            [16, 28, '#C084FC'],
            [78, 22, '#67E8F9'],
            [28, 72, '#E879F9'],
            [82, 68, '#A5F3FC'],
          ].map(([x, y, color], i) => (
            <span
              key={i}
              className="discord-star absolute text-xs font-bold"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                color: String(color),
                animationDelay: `${i * 0.45}s`,
              }}
            >
              ✦
            </span>
          ))}
        </div>
      );

    case 'nitro_prism':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-[1]">
          <div
            className="discord-prism-bg absolute inset-0 opacity-22"
            style={{
              backgroundImage:
                'linear-gradient(120deg, #EC4899, #A855F7, #38BDF8, #34D399, #FACC15, #EC4899)',
            }}
          />
          <div
            className="discord-prism-bg absolute top-0 inset-x-0 h-[3px]"
            style={{
              backgroundImage:
                'linear-gradient(90deg, #EC4899, #A855F7, #38BDF8, #34D399, #FACC15, #EC4899)',
            }}
          />
          <div
            className="discord-prism-bg absolute bottom-0 inset-x-0 h-[3px]"
            style={{
              backgroundImage:
                'linear-gradient(90deg, #FACC15, #34D399, #38BDF8, #A855F7, #EC4899, #FACC15)',
            }}
          />
        </div>
      );

    case 'mythical_exclusive': {
      const renderBlossom = (cx: number, cy: number, r: number, key: string) => (
        <g key={key}>
          <circle cx={cx} cy={cy} r={r * 1.45} fill="#FEF9C3" fillOpacity="0.24" />
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const px = cx + Math.cos(rad) * r * 0.66;
            const py = cy + Math.sin(rad) * r * 0.66;
            return (
              <ellipse
                key={deg}
                cx={px}
                cy={py}
                rx={r * 0.62}
                ry={r * 0.48}
                transform={`rotate(${deg} ${px} ${py})`}
                fill="#FEFCE8"
                stroke="#FEF08A"
                strokeWidth="0.6"
                strokeOpacity="0.7"
              />
            );
          })}
          <circle cx={cx} cy={cy} r={r * 0.42} fill="#FDE047" />
          <circle cx={cx} cy={cy} r={r * 0.22} fill="#FEF9C3" />
        </g>
      );
      return (
        <div className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${zIndexClass}`}>
          {/* Subtle forest mist along top & bottom borders */}
          <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-emerald-900/35 via-emerald-950/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-emerald-900/35 via-emerald-950/10 to-transparent" />

          {/* Top Botanical Vine & White Blossom Garland */}
          <svg
            viewBox="0 0 420 74"
            preserveAspectRatio="xMidYMin slice"
            className={`absolute top-0 inset-x-0 w-full ${compact ? 'h-9' : 'h-20'}`}
            fill="none"
          >
            {/* Main vine stem & curling corner tendrils */}
            <path
              d="M0 10 C40 24, 95 6, 155 18 C215 30, 275 6, 345 18 C380 24, 405 12, 420 8"
              stroke="#5A9A78"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M6 12 C-2 32, 16 40, 12 56 C10 64, 2 64, 4 58"
              stroke="#68AD87"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M20 14 C28 32, 14 48, 26 60"
              stroke="#4D8B6B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M414 10 C422 30, 404 42, 408 58 C410 66, 418 65, 416 58"
              stroke="#68AD87"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M398 14 C390 32, 402 48, 392 60"
              stroke="#4D8B6B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Soft looping vine curls */}
            <path
              d="M90 12 C110 26, 130 22, 126 10 C123 3, 114 8, 120 14"
              stroke="#68AD87"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M280 12 C298 28, 322 24, 316 12 C312 5, 304 10, 310 16"
              stroke="#68AD87"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Lush sage & emerald leaves */}
            {[
              { x: 16, y: 12, r: -28, s: 1.05, c: '#5B9E7B' },
              { x: 64, y: 16, r: 22, s: 1.15, c: '#488264' },
              { x: 102, y: 18, r: -18, s: 1.0, c: '#74B894' },
              { x: 146, y: 14, r: 30, s: 1.2, c: '#5B9E7B' },
              { x: 184, y: 16, r: -24, s: 1.25, c: '#4C8A6A' },
              { x: 222, y: 18, r: 16, s: 1.15, c: '#74B894' },
              { x: 256, y: 14, r: -30, s: 1.15, c: '#4C8A6A' },
              { x: 308, y: 18, r: 24, s: 1.1, c: '#5B9E7B' },
              { x: 356, y: 14, r: -22, s: 1.1, c: '#74B894' },
              { x: 398, y: 14, r: 34, s: 1.0, c: '#488264' },
            ].map((lf, i) => (
              <path
                key={`tl-${i}`}
                d="M0 0 C8 -10, 22 -8, 28 0 C22 8, 8 10, 0 0 Z"
                fill={lf.c}
                stroke="#2E5D46"
                strokeWidth="0.9"
                transform={`translate(${lf.x} ${lf.y}) rotate(${lf.r}) scale(${lf.s})`}
              />
            ))}

            {/* Glowing cream-white flowers with warm yellow centers */}
            {renderBlossom(42, 18, 12.5, 'tf1')}
            {renderBlossom(122, 17, 11.5, 'tf2')}
            {renderBlossom(84, 29, 7.5, 'tf3')}
            {renderBlossom(238, 19, 13.5, 'tf4')}
            {renderBlossom(202, 24, 7.0, 'tf5')}
            {renderBlossom(336, 20, 12.0, 'tf6')}
            {renderBlossom(378, 17, 9.5, 'tf7')}
          </svg>

          {/* Bottom Botanical Vine & White Blossom Garland */}
          <svg
            viewBox="0 0 420 68"
            preserveAspectRatio="xMidYMax slice"
            className={`absolute bottom-0 inset-x-0 w-full ${compact ? 'h-8' : 'h-16'}`}
            fill="none"
          >
            <path
              d="M0 58 C55 42, 115 62, 185 48 C255 36, 320 60, 385 46 C402 42, 412 50, 420 56"
              stroke="#5A9A78"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M8 56 C0 38, 18 28, 12 12 C10 6, 4 10, 8 16"
              stroke="#68AD87"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M412 56 C420 38, 402 28, 408 12 C410 6, 416 10, 412 16"
              stroke="#68AD87"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {[
              { x: 24, y: 52, r: -145, s: 1.05, c: '#5B9E7B' },
              { x: 96, y: 48, r: -165, s: 1.15, c: '#488264' },
              { x: 158, y: 52, r: -135, s: 1.25, c: '#74B894' },
              { x: 224, y: 54, r: -160, s: 1.2, c: '#5B9E7B' },
              { x: 282, y: 46, r: -140, s: 1.15, c: '#4C8A6A' },
              { x: 344, y: 52, r: -162, s: 1.1, c: '#74B894' },
              { x: 398, y: 52, r: -138, s: 1.0, c: '#488264' },
            ].map((lf, i) => (
              <path
                key={`bl-${i}`}
                d="M0 0 C8 -10, 22 -8, 28 0 C22 8, 8 10, 0 0 Z"
                fill={lf.c}
                stroke="#2E5D46"
                strokeWidth="0.9"
                transform={`translate(${lf.x} ${lf.y}) rotate(${lf.r}) scale(${lf.s})`}
              />
            ))}
            {renderBlossom(64, 51, 11.5, 'bf1')}
            {renderBlossom(122, 46, 8.2, 'bf2')}
            {renderBlossom(210, 50, 14.0, 'bf3')}
            {renderBlossom(314, 49, 10.5, 'bf4')}
            {renderBlossom(368, 48, 8.5, 'bf5')}
          </svg>

          {/* Twinkling fairy-light sparkles */}
          {[
            [18, 12],
            [42, 6],
            [74, 10],
            [86, 16],
            [26, 92],
            [52, 94],
            [78, 91],
          ].map(([x, y], i) => (
            <span
              key={i}
              className="floral-twinkle absolute text-yellow-50 leading-none"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                fontSize: compact ? '7px' : '11px',
                animationDelay: `${i * 0.38}s`,
                textShadow: '0 0 8px #FEF9C3',
              }}
            >
              ✦
            </span>
          ))}
        </div>
      );
    }

    case 'duck_exclusive':
      return (
        <div className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${zIndexClass}`}>
          {/* Underwater blue gradient fading smoothly down so profile text remains readable */}
          <div
            className={`absolute inset-x-0 top-0 ${compact ? 'h-full' : 'h-40'}`}
            style={{
              background:
                'linear-gradient(180deg, rgba(165,243,252,0.42) 0%, rgba(56,189,248,0.30) 18%, rgba(14,116,144,0.20) 46%, rgba(15,43,76,0.10) 76%, rgba(15,23,42,0) 100%)',
            }}
          />

          {/* Diagonal sunbeams piercing down through the water */}
          <svg
            viewBox="0 0 400 180"
            preserveAspectRatio="none"
            className={`absolute inset-x-0 top-0 w-full ${compact ? 'h-full' : 'h-44'} opacity-70`}
            fill="none"
          >
            <polygon points="155,14 235,14 140,180 55,180" fill="url(#pondRay)" />
            <polygon points="245,14 315,14 275,180 190,180" fill="url(#pondRay)" />
            <polygon points="325,14 378,14 360,180 300,180" fill="url(#pondRay)" />
            <defs>
              <linearGradient id="pondRay" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#7DD3FC" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#0C4A6E" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          {/* Sunlit aqua surface band with rippling highlights & lily pads */}
          <div className={`pond-shimmer absolute inset-x-[-6%] top-0 ${compact ? 'h-5' : 'h-8'}`}>
            <svg viewBox="0 0 420 40" preserveAspectRatio="none" className="w-full h-full" fill="none">
              {/* Bright sunlit water plane */}
              <rect x="0" y="0" width="420" height="28" fill="url(#waterTop)" />
              {/* Sparkling white-cyan ripple highlights */}
              <ellipse cx="145" cy="9" rx="58" ry="4" fill="#FFFFFF" fillOpacity="0.7" />
              <ellipse cx="265" cy="12" rx="68" ry="4.5" fill="#E0F2FE" fillOpacity="0.78" />
              <ellipse cx="355" cy="18" rx="44" ry="3.5" fill="#FFFFFF" fillOpacity="0.6" />
              <ellipse cx="95" cy="20" rx="54" ry="3.2" fill="#BAE6FD" fillOpacity="0.6" />
              <path
                d="M0 24 Q55 30 110 24 T220 24 T330 24 T420 25"
                stroke="#E0F2FE"
                strokeWidth="2"
                strokeOpacity="0.68"
              />
              {/* Green lily pads floating on the left */}
              <ellipse cx="32" cy="14" rx="28" ry="5" fill="#4D7C56" />
              <ellipse cx="78" cy="22" rx="34" ry="4.5" fill="#3F704B" />
              <ellipse cx="122" cy="26" rx="18" ry="3" fill="#5C8F66" />
              <defs>
                <linearGradient id="waterTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
                  <stop offset="55%" stopColor="#67E8F9" stopOpacity="0.68" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.18" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Adorable white duck DIVING head-first straight down into the pond */}
          <svg
            viewBox="0 0 110 120"
            className={`duck-bob absolute ${
              compact ? 'right-5 top-0 w-14 h-16' : 'right-10 sm:right-20 top-0 w-28 h-32'
            } drop-shadow-[0_6px_14px_rgba(12,74,110,0.45)]`}
            fill="none"
          >
            {/* Fluffy white body floating near surface */}
            <path
              d="M42 16 C40 4, 82 2, 92 16 C96 22, 86 30, 74 30 C64 30, 56 26, 42 16 Z"
              fill="#FFFDF5"
              stroke="#E2E8F0"
              strokeWidth="1.2"
            />
            {/* Waterline splash curve across body */}
            <path
              d="M36 16 Q58 20 96 15"
              stroke="#E0F2FE"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            {/* Cute orange webbed feet kicking playfully at the surface */}
            <path
              d="M84 22 L91 34 M91 34 L86 39 M91 34 L94 40 M91 34 L98 36"
              stroke="#F59E0B"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Graceful slender white neck curving straight down underwater */}
            <path
              d="M52 17 C42 26, 30 40, 32 54 C33 63, 48 64, 52 54 C56 44, 62 32, 68 22 Z"
              fill="#FEFCE8"
            />
            {/* Soft blue underwater shading along the duck neck */}
            <path
              d="M50 22 C43 32, 34 44, 34 55"
              stroke="#BAE6FD"
              strokeWidth="3.2"
              strokeOpacity="0.45"
              strokeLinecap="round"
            />
            {/* Head tilted downward */}
            <ellipse cx="42" cy="59" rx="11.5" ry="13.5" transform="rotate(-10 42 59)" fill="#FFFBEB" />
            {/* Peaceful closed eye while diving */}
            <path d="M39 55 Q41.5 58 44 55.5" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
            {/* Warm orange-yellow bill pointing straight down */}
            <path
              d="M38 69 C38 69, 39 89, 43.5 92 C48 94.5, 52 91, 51.5 85 C51 77, 49.5 70, 47 68 Z"
              fill="url(#duckBill)"
              stroke="#D97706"
              strokeWidth="0.9"
            />
            <circle cx="44" cy="75" r="1" fill="#B45309" fillOpacity="0.55" />
            <circle cx="47.5" cy="75" r="1" fill="#B45309" fillOpacity="0.55" />
            <defs>
              <linearGradient id="duckBill" x1="38" y1="68" x2="50" y2="92" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FCD34D" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
          </svg>

          {/* Rising underwater bubble trail beside the duck */}
          {[
            { right: compact ? '38%' : '26%', top: compact ? '46%' : '42px', s: compact ? 3 : 6, d: '0s' },
            { right: compact ? '43%' : '29%', top: compact ? '56%' : '56px', s: compact ? 2.5 : 4.5, d: '0.55s' },
            { right: compact ? '35%' : '24%', top: compact ? '34%' : '32px', s: compact ? 4 : 7, d: '1.1s' },
            { right: compact ? '47%' : '31%', top: compact ? '66%' : '74px', s: compact ? 2 : 4, d: '1.65s' },
            { right: compact ? '60%' : '54%', top: compact ? '52%' : '62px', s: compact ? 2.5 : 4.5, d: '0.85s' },
          ].map((b, i) => (
            <span
              key={i}
              className="duck-bubble absolute rounded-full border border-white/75 bg-white/30"
              style={{
                right: b.right,
                top: b.top,
                width: `${b.s}px`,
                height: `${b.s}px`,
                animationDelay: b.d,
              }}
            />
          ))}
        </div>
      );
  }
};
