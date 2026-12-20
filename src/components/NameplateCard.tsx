import React from 'react';
import type { NameplateStyle } from '../game/cosmetics';

interface NameplateArtProps {
  style: NameplateStyle;
  /** Render slightly stronger art right-aligned, fading seamlessly into dark base on the left */
  className?: string;
}

/**
 * Pure SVG/CSS animated nameplate background artwork matching the 5 shop nameplate themes:
 * rainy_pond, moonlit_night, cosmic_nebula, twilight_stardust, solar_ember.
 * Always pointer-events-none so text/buttons inside the row/header stay interactive.
 */
export const NameplateArt: React.FC<NameplateArtProps> = ({ style, className = '' }) => {
  switch (style) {
    case 'rainy_pond':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #1b2a21 0%, #1f3326 38%, #284b52 72%, #3a687c 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <linearGradient id="rpWater" x1="150" y1="0" x2="360" y2="64" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1b2a21" stopOpacity="0" />
                <stop offset="32%" stopColor="#2a4f5a" stopOpacity="0.6" />
                <stop offset="70%" stopColor="#4f8096" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#2b4f61" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="rpLeaf" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#94cf4d" />
                <stop offset="100%" stopColor="#35662c" />
              </linearGradient>
            </defs>

            {/* Serene pond water pool */}
            <path d="M135 64 Q185 24 255 20 Q315 16 360 12 L360 64 Z" fill="url(#rpWater)" />

            {/* Soft dark foliage behind left bank */}
            <path d="M120 64 C132 32, 162 12, 185 4 C178 24, 165 44, 152 64 Z" fill="#233b27" opacity="0.85" />
            <path d="M148 56 C158 26, 190 10, 212 12 C196 30, 178 46, 166 64 Z" fill="#2d4c2d" opacity="0.9" />

            {/* Pond rocks */}
            <path d="M180 56 C176 38, 198 18, 224 22 C240 26, 248 44, 240 58 Z" fill="#7c8279" />
            <path d="M186 50 C186 36, 204 24, 220 26 C214 38, 202 48, 186 50 Z" fill="#9ea398" opacity="0.65" />
            <path d="M312 36 C318 16, 344 10, 360 16 L360 40 Z" fill="#525a5d" />
            <path d="M318 30 C324 18, 340 14, 352 18 L346 28 Z" fill="#828a8c" opacity="0.65" />
            <ellipse cx="268" cy="62" rx="34" ry="8" fill="#1b2626" opacity="0.7" />
            <ellipse cx="344" cy="62" rx="28" ry="9" fill="#2b3838" opacity="0.8" />

            {/* Glossy lily pads & raindrop leaves */}
            <path d="M214 14 C232 2, 260 4, 272 18 C252 24, 228 22, 214 14 Z" fill="url(#rpLeaf)" />
            <path d="M218 14 Q244 10 266 17" stroke="#c7f086" strokeWidth="1" opacity="0.7" />
            <path d="M250 18 C264 6, 290 6, 300 22 C282 26, 262 25, 250 18 Z" fill="url(#rpLeaf)" opacity="0.92" />
            <path d="M158 34 C172 18, 198 16, 206 32 C188 38, 170 38, 158 34 Z" fill="#467a31" />
            <path d="M170 46 C188 34, 216 36, 224 52 C204 58, 182 56, 170 46 Z" fill="#3a662b" />

            {/* Concentric ripple rings & rain splash */}
            <ellipse className="np-ripple" cx="294" cy="48" rx="18" ry="5" stroke="#d8f3ff" strokeWidth="1.2" opacity="0.75" />
            <ellipse
              className="np-ripple"
              cx="294"
              cy="48"
              rx="10"
              ry="3"
              stroke="#ffffff"
              strokeWidth="1.1"
              style={{ animationDelay: '0.8s' }}
            />
            <path d="M294 48 L294 35" stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
            <circle cx="294" cy="33" r="1.4" fill="#ffffff" opacity="0.9" />

            {/* Falling rain streaks */}
            {[
              { x: 175, y: 4, h: 18, d: '0s' },
              { x: 205, y: 12, h: 16, d: '0.5s' },
              { x: 238, y: 2, h: 20, d: '0.9s' },
              { x: 274, y: 8, h: 18, d: '0.25s' },
              { x: 306, y: 4, h: 22, d: '1.1s' },
              { x: 338, y: 10, h: 18, d: '0.7s' },
            ].map((r, i) => (
              <line
                key={i}
                className="np-rain"
                x1={r.x}
                y1={r.y}
                x2={r.x - 4}
                y2={r.y + r.h}
                stroke="#cfeefa"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.65"
                style={{ animationDelay: r.d }}
              />
            ))}
          </svg>
        </div>
      );

    case 'moonlit_night':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #161b33 0%, #17234c 42%, #1d418c 78%, #2253a8 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="mnGlow" cx="76%" cy="38%" r="36%">
                <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.65" />
                <stop offset="35%" stopColor="#60a5fa" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1d418c" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="mnCloud" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.92" />
                <stop offset="45%" stopColor="#7b9fd4" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#324c7f" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="mnCloudSoft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8ba9d8" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#263863" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Moon aura */}
            <rect x="0" y="0" width="360" height="64" fill="url(#mnGlow)" />

            {/* Soft back cloud bank */}
            <path
              d="M150 64 Q166 44 190 48 Q208 32 238 40 Q262 34 282 52 Q302 48 322 64 Z"
              fill="url(#mnCloudSoft)"
            />

            {/* Glowing crescent moon */}
            <path
              d="M278 12 A15 15 0 1 0 294 34 A12.5 12.5 0 1 1 278 12 Z"
              fill="#f8fafc"
              style={{ filter: 'drop-shadow(0 0 8px rgba(224,242,254,0.95))' }}
            />

            {/* Shooting star streak */}
            <g className="np-meteor">
              <line x1="232" y1="28" x2="264" y2="33" stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
              <circle cx="264" cy="33" r="1.6" fill="#ffffff" />
            </g>

            {/* Fluffy illuminated foreground clouds */}
            <path
              d="M294 64 C296 42, 316 28, 334 32 C338 14, 354 6, 360 10 L360 64 Z"
              fill="url(#mnCloud)"
            />
            <path
              d="M180 64 C194 48, 224 46, 242 56 C256 48, 276 52, 290 64 Z"
              fill="url(#mnCloudSoft)"
            />

            {/* Twinkling 4-point stars */}
            {[
              { x: 212, y: 14, s: 2.2, d: '0s' },
              { x: 242, y: 10, s: 1.5, d: '0.6s' },
              { x: 318, y: 14, s: 3.4, d: '1.1s' },
              { x: 298, y: 38, s: 1.8, d: '0.35s' },
              { x: 222, y: 30, s: 2.8, d: '1.5s' },
              { x: 178, y: 20, s: 1.4, d: '0.9s' },
            ].map((st, i) => (
              <path
                key={i}
                className="np-star"
                d={`M${st.x} ${st.y - st.s} L${st.x + st.s * 0.28} ${st.y - st.s * 0.28} L${st.x + st.s} ${st.y} L${st.x + st.s * 0.28} ${st.y + st.s * 0.28} L${st.x} ${st.y + st.s} L${st.x - st.s * 0.28} ${st.y + st.s * 0.28} L${st.x - st.s} ${st.y} L${st.x - st.s * 0.28} ${st.y - st.s * 0.28} Z`}
                fill="#ffffff"
                style={{ animationDelay: st.d }}
              />
            ))}
          </svg>
        </div>
      );

    case 'cosmic_nebula':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #211528 0%, #241331 40%, #3a1752 72%, #201a3f 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="cnPinkTop" cx="72%" cy="10%" r="36%">
                <stop offset="0%" stopColor="#f5d0fe" stopOpacity="0.92" />
                <stop offset="35%" stopColor="#d946ef" stopOpacity="0.68" />
                <stop offset="70%" stopColor="#7e22ce" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#211528" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="cnPinkRight" cx="88%" cy="68%" r="34%">
                <stop offset="0%" stopColor="#e879f9" stopOpacity="0.72" />
                <stop offset="45%" stopColor="#6b21a8" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="cnIndigo" cx="62%" cy="76%" r="32%">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#211528" stopOpacity="0" />
              </radialGradient>
            </defs>

            <g className="np-nebula">
              <rect x="0" y="0" width="360" height="64" fill="url(#cnPinkTop)" />
              <rect x="0" y="0" width="360" height="64" fill="url(#cnPinkRight)" />
              <rect x="0" y="0" width="360" height="64" fill="url(#cnIndigo)" />
            </g>

            {/* Dark cosmic dust lanes for depth */}
            <ellipse cx="268" cy="36" rx="52" ry="11" transform="rotate(-12 268 36)" fill="#12091c" opacity="0.52" />
            <ellipse cx="322" cy="24" rx="44" ry="12" transform="rotate(8 322 24)" fill="#170c29" opacity="0.45" />

            {/* Crisp twinkling nebula stars */}
            {[
              { x: 184, y: 18, r: 1.1, d: '0.2s' },
              { x: 202, y: 46, r: 1.5, d: '1.0s' },
              { x: 238, y: 24, r: 1.2, d: '0.5s' },
              { x: 266, y: 12, r: 1.6, d: '1.4s' },
              { x: 290, y: 42, r: 1.3, d: '0.8s' },
              { x: 318, y: 18, r: 1.0, d: '1.8s' },
              { x: 344, y: 48, r: 1.4, d: '0.3s' },
              { x: 252, y: 52, r: 1.0, d: '1.2s' },
            ].map((st, i) => (
              <circle
                key={i}
                className="np-star"
                cx={st.x}
                cy={st.y}
                r={st.r}
                fill={i % 2 === 0 ? '#fdf4ff' : '#c4b5fd'}
                style={{ animationDelay: st.d }}
              />
            ))}
          </svg>
        </div>
      );

    case 'twilight_stardust':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(108deg, #1a1d36 0%, #242954 38%, #474d8c 64%, #7e9bd8 84%, #c6a0e6 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <linearGradient id="tsBand1" x1="160" y1="64" x2="360" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#3b4d8c" stopOpacity="0" />
                <stop offset="40%" stopColor="#8bb2ea" stopOpacity="0.6" />
                <stop offset="75%" stopColor="#f3e8ff" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#e9d5ff" stopOpacity="0.6" />
              </linearGradient>
              <linearGradient id="tsBand2" x1="190" y1="54" x2="360" y2="18" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity="0" />
                <stop offset="50%" stopColor="#e9b5ec" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.88" />
              </linearGradient>
            </defs>

            {/* Diagonal luminous Milky Way shimmer ribbons */}
            <path d="M135 64 L315 0 L360 0 L360 32 L255 64 Z" fill="url(#tsBand1)" opacity="0.88" />
            <path d="M210 64 L360 12 L360 64 Z" fill="url(#tsBand2)" opacity="0.8" />
            <path d="M175 64 Q260 36 360 22 L360 36 Q268 48 205 64 Z" fill="#ffffff" opacity="0.28" />

            {/* Soft 4-point diamond sparkles */}
            {[
              { x: 244, y: 36, s: 7.5, d: '0s' },
              { x: 298, y: 18, s: 5.5, d: '0.8s' },
              { x: 334, y: 30, s: 6.5, d: '1.3s' },
              { x: 212, y: 20, s: 3.2, d: '0.45s' },
              { x: 274, y: 12, s: 2.8, d: '1.6s' },
              { x: 318, y: 50, s: 4.0, d: '0.95s' },
              { x: 186, y: 10, s: 2.2, d: '1.15s' },
              { x: 256, y: 50, s: 2.4, d: '0.25s' },
            ].map((st, i) => (
              <path
                key={i}
                className="np-star"
                d={`M${st.x} ${st.y - st.s} L${st.x + st.s * 0.2} ${st.y - st.s * 0.2} L${st.x + st.s} ${st.y} L${st.x + st.s * 0.2} ${st.y + st.s * 0.2} L${st.x} ${st.y + st.s} L${st.x - st.s * 0.2} ${st.y + st.s * 0.2} L${st.x - st.s} ${st.y} L${st.x - st.s * 0.2} ${st.y - st.s * 0.2} Z`}
                fill="#ffffff"
                opacity={i < 3 ? 0.92 : 0.72}
                style={{ animationDelay: st.d }}
              />
            ))}
          </svg>
        </div>
      );

    case 'solar_ember':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #271215 0%, #3d1815 36%, #8f3915 68%, #e87a1c 88%, #fde68a 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="seCore" cx="95%" cy="54%" r="48%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="22%" stopColor="#fef08a" stopOpacity="0.92" />
                <stop offset="52%" stopColor="#f97316" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#271215" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="seStreak" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#fb923c" stopOpacity="0" />
                <stop offset="65%" stopColor="#fde047" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* Blazing solar flare core */}
            <rect x="0" y="0" width="360" height="64" fill="url(#seCore)" />

            {/* High-speed glowing horizontal ember streaks */}
            {[
              { x: 205, y: 12, w: 68, h: 2.2, d: '0s' },
              { x: 245, y: 20, w: 78, h: 3.4, d: '0.45s' },
              { x: 185, y: 28, w: 54, h: 1.8, d: '0.9s' },
              { x: 230, y: 36, w: 92, h: 3.0, d: '0.25s' },
              { x: 215, y: 45, w: 62, h: 2.4, d: '1.15s' },
              { x: 258, y: 54, w: 80, h: 3.2, d: '0.7s' },
              { x: 192, y: 52, w: 42, h: 1.6, d: '1.4s' },
              { x: 274, y: 8, w: 58, h: 2.4, d: '0.6s' },
            ].map((sk, i) => (
              <rect
                key={i}
                className="np-streak"
                x={sk.x}
                y={sk.y}
                width={sk.w}
                height={sk.h}
                rx={sk.h / 2}
                fill="url(#seStreak)"
                style={{ animationDelay: sk.d }}
              />
            ))}

            {/* Glowing ember orbs near flare */}
            {[
              { cx: 318, cy: 18, r: 4.5 },
              { cx: 336, cy: 36, r: 6.5 },
              { cx: 304, cy: 46, r: 4.0 },
              { cx: 288, cy: 26, r: 3.2 },
            ].map((orb, i) => (
              <circle
                key={i}
                className="np-star"
                cx={orb.cx}
                cy={orb.cy}
                r={orb.r}
                fill="#fffbeb"
                opacity="0.88"
                style={{ animationDelay: `${i * 0.4}s` }}
              />
            ))}
          </svg>
        </div>
      );
  }
};
