import { BrandLogo } from '../ui/BrandLogo';

export function AuthSubmittingState({
  heading = 'Signing in to your workspace...',
  subheading = 'Verifying credentials & loading supply chain intelligence',
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-5 animate-fade-in-up"
    >
      <div className="relative flex items-center justify-center">
        <span className="absolute w-24 h-24 rounded-full bg-teal-500/15 animate-ping" />
        <span className="absolute w-20 h-20 rounded-full border-2 border-teal-500/30 border-t-[#079FAD] animate-spin" />
        <div className="relative w-16 h-16 rounded-2xl bg-[#0B1B31] shadow-lg shadow-teal-500/20 flex items-center justify-center">
          <BrandLogo size="lg" />
        </div>
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl font-extrabold tracking-tight text-[#0B1B31]">
          Goods<span className="text-[#079FAD]">Trail</span>
        </h2>
        <p className="text-sm font-medium text-slate-600">{heading}</p>
        <p className="text-[11px] text-slate-400">{subheading}</p>
      </div>

      <div className="w-48 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#0B1B31] via-[#079FAD] to-[#16B8B0] animate-[pulse_1.1s_ease-in-out_infinite] translate-x-1/2" />
      </div>
    </div>
  );
}
