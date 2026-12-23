import { BrandLogo } from '../ui/BrandLogo';

export function AuthShell({ title, subtitle, children }) {
  return (
    <div className="h-[100dvh] overflow-hidden overscroll-none bg-navy-950 relative flex items-center justify-center p-2.5 sm:p-4">
      {/* Ambient animated background glows */}
      <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl animate-pulse-glow" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-teal-600/15 blur-3xl animate-float-slow" />

      <div className="relative z-10 w-full max-w-4xl max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2rem)] grid grid-cols-1 lg:grid-cols-12 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-navy-900/60 backdrop-blur-xl">
        {/* Left Visual Animation Showcase (Desktop) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-6 xl:p-7 bg-gradient-to-br from-navy-900 via-navy-950 to-navy-900 text-white border-r border-white/10 relative overflow-hidden">
          <BrandLogo size="lg" showText subtitle="Supply Chain Intelligence" light />

          {/* Pure GoodsTrail Animated Supply-Chain Visual (no marketing text) */}
          <div className="relative flex-1 flex items-center justify-center my-4">
            <div className="relative w-64 h-64 flex items-center justify-center">
              {/* Outer orbital rings */}
              <div className="absolute inset-2 rounded-full border border-teal-400/15 animate-[spin_26s_linear_infinite]" />
              <div className="absolute inset-8 rounded-full border border-dashed border-sky-400/20 animate-[spin_18s_linear_infinite_reverse]" />

              {/* Animated GoodsTrail Route SVG */}
              <svg viewBox="0 0 260 220" fill="none" className="w-full h-full relative z-10">
                <defs>
                  <linearGradient id="gtTrailGrad" x1="20" y1="180" x2="240" y2="40" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
                    <stop offset="50%" stopColor="#079FAD" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="gtCubeTop" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#2dd4bf" />
                    <stop offset="100%" stopColor="#079FAD" />
                  </linearGradient>
                </defs>

                {/* Curved Supply Trail */}
                <path
                  id="goodsTrailPath"
                  d="M28 168 C78 168, 84 110, 130 110 C176 110, 182 52, 232 52"
                  stroke="url(#gtTrailGrad)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="7 6"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="26"
                    to="0"
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                </path>

                {/* Origin Node */}
                <circle cx="28" cy="168" r="10" fill="#0B1B31" stroke="#2dd4bf" strokeWidth="2.5" />
                <circle cx="28" cy="168" r="4" fill="#2dd4bf" />

                {/* Destination Node */}
                <circle cx="232" cy="52" r="10" fill="#0B1B31" stroke="#38bdf8" strokeWidth="2.5" />
                <circle cx="232" cy="52" r="4" fill="#38bdf8" />

                {/* Moving Pulse Packet along Trail */}
                <circle r="5.5" fill="#5eead4">
                  <animateMotion dur="3.4s" repeatCount="indefinite" rotate="auto">
                    <mpath href="#goodsTrailPath" />
                  </animateMotion>
                </circle>

                {/* Floating Central GoodsTrail Isometric Cube */}
                <g className="animate-float-slow">
                  <polygon
                    points="130,68 166,88 130,108 94,88"
                    fill="url(#gtCubeTop)"
                    fillOpacity="0.92"
                    stroke="#99f6e4"
                    strokeWidth="1.5"
                  />
                  <polygon
                    points="94,88 130,108 130,148 94,128"
                    fill="#0e3a57"
                    stroke="#38bdf8"
                    strokeOpacity="0.5"
                    strokeWidth="1.5"
                  />
                  <polygon
                    points="166,88 130,108 130,148 166,128"
                    fill="#134e6f"
                    stroke="#2dd4bf"
                    strokeOpacity="0.5"
                    strokeWidth="1.5"
                  />
                </g>
              </svg>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-teal-300/80 border-t border-white/10 pt-3">
            <span>GOODSTRAIL</span>
            <span>TRACE · VERIFY · DELIVER</span>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-7 flex flex-col justify-center overflow-y-auto animate-scale-in">
          <div className="w-full max-w-md mx-auto">
            {title && (
              <div className="flex items-center gap-3 mb-3.5 sm:mb-4">
                <BrandLogo size="lg" />
                <div className="min-w-0">
                  <h1 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">{title}</h1>
                  {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
                </div>
              </div>
            )}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
