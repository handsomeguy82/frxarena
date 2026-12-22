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

    case 'holly_ribbon':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #1b221e 0%, #202d24 42%, #293c2d 76%, #344735 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="hrWarmGlow" cx="84%" cy="48%" r="36%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.22" />
                <stop offset="55%" stopColor="#991b1b" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#1b221e" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="hrRibbon" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f87171" />
                <stop offset="45%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
              <linearGradient id="hrRibbonDark" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#450a0a" />
              </linearGradient>
              <linearGradient id="hrLeaf" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f5d0c5" stopOpacity="0.92" />
                <stop offset="45%" stopColor="#7f8c72" />
                <stop offset="100%" stopColor="#2f3f2c" />
              </linearGradient>
              <radialGradient id="hrBerry" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fca5a5" />
                <stop offset="45%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </radialGradient>
            </defs>

            <rect x="0" y="0" width="360" height="64" fill="url(#hrWarmGlow)" />

            {/* Subtle dark twig stems */}
            <path d="M294 58 Q304 42 318 28 M306 54 Q316 44 334 38 M288 30 L300 42" stroke="#1c1917" strokeWidth="1.4" opacity="0.65" />

            {/* Frosted holly leaves fanned behind the red bow */}
            <path
              d="M312 24 C306 16, 294 12, 286 6 C294 6, 300 3, 304 0 C309 6, 316 9, 322 14 C318 18, 316 21, 312 24 Z"
              fill="url(#hrLeaf)"
              stroke="#451a1a"
              strokeWidth="0.6"
            />
            <path
              d="M316 26 C322 16, 336 10, 350 8 C346 14, 344 19, 346 24 C338 24, 328 28, 318 32 Z"
              fill="url(#hrLeaf)"
              stroke="#451a1a"
              strokeWidth="0.6"
            />
            <path
              d="M304 30 C294 26, 284 20, 278 18 C286 15, 294 14, 304 18 C306 22, 306 26, 304 30 Z"
              fill="#69755f"
              opacity="0.92"
            />

            {/* Flowing crimson satin ribbon trail sweeping left */}
            <path
              d="M286 38 C268 48, 254 44, 244 34 C236 26, 224 30, 226 42 C228 54, 246 62, 268 58 C279 56, 292 48, 302 40"
              stroke="url(#hrRibbon)"
              strokeWidth="4.6"
              strokeLinecap="round"
              opacity="0.92"
            />
            <path
              d="M294 36 C272 56, 256 60, 242 56"
              stroke="url(#hrRibbonDark)"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.88"
            />

            {/* Sculpted red satin bow loops */}
            <path
              d="M306 34 C290 22, 274 28, 278 40 C282 50, 296 46, 306 38 Z"
              fill="url(#hrRibbon)"
              stroke="#7f1d1d"
              strokeWidth="0.8"
            />
            <path
              d="M312 34 C326 26, 342 34, 336 46 C330 56, 316 50, 310 40 Z"
              fill="url(#hrRibbon)"
              stroke="#7f1d1d"
              strokeWidth="0.8"
            />
            {/* Highlight sheen folds */}
            <path d="M284 34 Q292 31 301 35" stroke="#fecaca" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
            <path d="M315 35 Q324 34 331 40" stroke="#fecaca" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />

            {/* Bow center knot */}
            <ellipse cx="309" cy="37" rx="5.5" ry="5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.9" />
            <ellipse cx="308" cy="35.5" rx="2.6" ry="1.8" fill="#fca5a5" opacity="0.55" />

            {/* Red holly berry cluster */}
            {[
              { cx: 318, cy: 19, r: 3.1 },
              { cx: 325, cy: 16, r: 2.8 },
              { cx: 323, cy: 23, r: 2.7 },
              { cx: 314, cy: 13, r: 2.3 },
              { cx: 330, cy: 21, r: 2.1 },
              { cx: 306, cy: 19, r: 2.4 },
            ].map((b, i) => (
              <circle key={i} cx={b.cx} cy={b.cy} r={b.r} fill="url(#hrBerry)" />
            ))}

            {/* Warm golden diamond sparkles */}
            {[
              { x: 222, y: 48, s: 3.5, d: '0s' },
              { x: 248, y: 20, s: 2.4, d: '0.7s' },
              { x: 274, y: 12, s: 3.0, d: '1.2s' },
              { x: 210, y: 26, s: 1.9, d: '0.4s' },
              { x: 342, y: 44, s: 2.6, d: '1.5s' },
              { x: 294, y: 10, s: 1.8, d: '0.9s' },
            ].map((st, i) => (
              <path
                key={i}
                className="np-star"
                d={`M${st.x} ${st.y - st.s} L${st.x + st.s * 0.25} ${st.y - st.s * 0.25} L${st.x + st.s} ${st.y} L${st.x + st.s * 0.25} ${st.y + st.s * 0.25} L${st.x} ${st.y + st.s} L${st.x - st.s * 0.25} ${st.y + st.s * 0.25} L${st.x - st.s} ${st.y} L${st.x - st.s * 0.25} ${st.y - st.s * 0.25} Z`}
                fill="#fef3c7"
                style={{ animationDelay: st.d }}
              />
            ))}
          </svg>
        </div>
      );

    case 'moonlit_petals':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #1b1a22 0%, #23212c 42%, #3a344c 78%, #5b5173 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="mpMist1" cx="84%" cy="46%" r="38%">
                <stop offset="0%" stopColor="#ede9fe" stopOpacity="0.62" />
                <stop offset="40%" stopColor="#a78bfa" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#1b1a22" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="mpMist2" cx="62%" cy="30%" r="28%">
                <stop offset="0%" stopColor="#ddd6fe" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1b1a22" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="mpPetal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="55%" stopColor="#ede9fe" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.5" />
              </linearGradient>
              <filter id="mpGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect x="0" y="0" width="360" height="64" fill="url(#mpMist1)" />
            <rect x="0" y="0" width="360" height="64" fill="url(#mpMist2)" />

            {/* Soft luminous floating petals/leaves matching screenshot */}
            {[
              { x: 204, y: 12, r: -18, s: 1.05, op: 0.45, d: '0s' },
              { x: 170, y: 44, r: -48, s: 0.92, op: 0.35, d: '0.8s' },
              { x: 234, y: 30, r: 24, s: 0.85, op: 0.82, d: '0.3s' },
              { x: 288, y: 20, r: -14, s: 1.35, op: 0.96, d: '1.1s' },
              { x: 256, y: 48, r: -36, s: 0.82, op: 0.78, d: '0.6s' },
              { x: 334, y: 34, r: -28, s: 1.18, op: 0.95, d: '1.5s' },
              { x: 356, y: 54, r: 16, s: 0.95, op: 0.82, d: '0.9s' },
            ].map((pt, i) => (
              <g
                key={i}
                className="np-petal-drift"
                transform={`translate(${pt.x} ${pt.y}) rotate(${pt.r}) scale(${pt.s})`}
                opacity={pt.op}
                filter={i >= 2 ? 'url(#mpGlow)' : undefined}
                style={{ animationDelay: pt.d }}
              >
                <path
                  d="M-12 2 C-6 -8, 8 -8, 16 -2 C10 8, -4 10, -12 2 Z"
                  fill="url(#mpPetal)"
                />
                <path d="M-8 1 Q2 -1 12 -1" stroke="#c4b5fd" strokeWidth="0.7" opacity="0.7" />
              </g>
            ))}

            {/* Crisp twinkling white stars & luminous dust orbs */}
            {[
              { x: 188, y: 20, s: 2.2, d: '0.2s' },
              { x: 222, y: 18, s: 2.8, d: '1.0s' },
              { x: 266, y: 12, s: 2.0, d: '0.5s' },
              { x: 308, y: 42, s: 6.2, d: '0.1s' },
              { x: 336, y: 12, s: 3.4, d: '1.3s' },
              { x: 296, y: 52, s: 2.1, d: '0.7s' },
              { x: 244, y: 50, s: 2.6, d: '1.6s' },
            ].map((st, i) => (
              <path
                key={i}
                className="np-star"
                d={`M${st.x} ${st.y - st.s} L${st.x + st.s * 0.22} ${st.y - st.s * 0.22} L${st.x + st.s} ${st.y} L${st.x + st.s * 0.22} ${st.y + st.s * 0.22} L${st.x} ${st.y + st.s} L${st.x - st.s * 0.22} ${st.y + st.s * 0.22} L${st.x - st.s} ${st.y} L${st.x - st.s * 0.22} ${st.y - st.s * 0.22} Z`}
                fill="#ffffff"
                style={{ animationDelay: st.d }}
              />
            ))}
            {[
              { cx: 202, cy: 36, r: 1.6 },
              { cx: 218, cy: 48, r: 2.2 },
              { cx: 254, cy: 20, r: 1.9 },
              { cx: 274, cy: 38, r: 2.8 },
              { cx: 318, cy: 22, r: 2.4 },
              { cx: 326, cy: 52, r: 3.0 },
              { cx: 348, cy: 22, r: 1.8 },
            ].map((dot, i) => (
              <circle
                key={`b-${i}`}
                className="np-star"
                cx={dot.cx}
                cy={dot.cy}
                r={dot.r}
                fill="#f5f3ff"
                opacity="0.72"
                style={{ animationDelay: `${i * 0.35}s` }}
              />
            ))}
          </svg>
        </div>
      );

    case 'velvet_frost':
      return (
        <div
          className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
          style={{
            background:
              'linear-gradient(90deg, #101920 0%, #13252c 42%, #1d3c3b 76%, #2a534b 100%)',
          }}
        >
          <svg
            viewBox="0 0 360 64"
            preserveAspectRatio="xMaxYMid slice"
            className="absolute inset-0 w-full h-full"
            fill="none"
          >
            <defs>
              <radialGradient id="vfBokeh1" cx="82%" cy="32%" r="34%">
                <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.45" />
                <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#101920" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect x="0" y="0" width="360" height="64" fill="url(#vfBokeh1)" />

            {/* Soft golden fairy bokeh dots */}
            {[
              { cx: 218, cy: 18, r: 6.5, op: 0.14 },
              { cx: 266, cy: 48, r: 8.5, op: 0.18 },
              { cx: 312, cy: 16, r: 10, op: 0.2 },
              { cx: 344, cy: 46, r: 7.5, op: 0.18 },
            ].map((bk, i) => (
              <circle key={i} cx={bk.cx} cy={bk.cy} r={bk.r} fill="#fde68a" opacity={bk.op} />
            ))}

            {/* Frosted pine branch */}
            <path d="M262 60 Q306 36 356 14" stroke="#6ee7b7" strokeWidth="1.4" opacity="0.65" />
            {[
              { x: 282, y: 49, r: -48 },
              { x: 298, y: 41, r: -40 },
              { x: 314, y: 33, r: -34 },
              { x: 330, y: 26, r: -28 },
              { x: 344, y: 20, r: -22 },
            ].map((nd, i) => (
              <g key={i} transform={`translate(${nd.x} ${nd.y}) rotate(${nd.r})`}>
                <path d="M0 0 L-10 -8 M0 0 L-4 -11 M0 0 L4 -10 M0 0 L-8 8" stroke="#a7f3d0" strokeWidth="1.3" strokeLinecap="round" opacity="0.72" />
              </g>
            ))}

            {/* Hanging tiny golden bell */}
            <g transform="translate(324 14)">
              <line x1="0" y1="-14" x2="0" y2="2" stroke="#fde68a" strokeWidth="1" />
              <path d="M-7 16 C-6 6, -3 2, 0 2 C3 2, 6 6, 7 16 Z" fill="#f59e0b" stroke="#fef3c7" strokeWidth="0.9" />
              <circle cx="0" cy="17.5" r="2" fill="#fef3c7" />
            </g>

            {/* Falling gentle snowflakes */}
            {[
              { x: 184, y: 14, r: 1.5, d: '0s' },
              { x: 208, y: 38, r: 2.0, d: '0.6s' },
              { x: 238, y: 10, r: 1.8, d: '1.1s' },
              { x: 256, y: 32, r: 1.4, d: '0.3s' },
              { x: 288, y: 16, r: 2.2, d: '0.9s' },
              { x: 348, y: 32, r: 1.6, d: '1.4s' },
            ].map((sn, i) => (
              <circle key={i} className="np-star" cx={sn.x} cy={sn.y} r={sn.r} fill="#f0fdfa" opacity="0.88" style={{ animationDelay: sn.d }} />
            ))}
          </svg>
        </div>
      );
  }
};
