import { Boxes, ShieldCheck, Store } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

const HIGHLIGHTS = [
  {
    icon: Boxes,
    title: 'Multi-Warehouse Ledger',
    desc: 'Real-time stock balances with immutable movement tracking across locations.',
  },
  {
    icon: ShieldCheck,
    title: 'FEFO & Recall Traceability',
    desc: 'Lot-level expiry control, instant quarantine, and end-to-end batch history.',
  },
  {
    icon: Store,
    title: 'Branded Public Storefront',
    desc: 'Publish verified products to your own customer catalogue in one click.',
  },
];

export function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-[100dvh] bg-navy-950 relative overflow-x-hidden flex items-center justify-center p-2.5 sm:p-4">
      {/* Ambient animated background glows */}
      <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-teal-500/15 blur-3xl animate-pulse-glow" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 w-[28rem] h-[28rem] rounded-full bg-teal-600/15 blur-3xl animate-float-slow" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-navy-900/60 backdrop-blur-xl">
        {/* Left Brand Showcase (Desktop) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-6 xl:p-7 bg-gradient-to-br from-navy-900 via-navy-950 to-navy-900 text-white border-r border-white/10">
          <div className="space-y-4">
            <BrandLogo size="lg" showText subtitle="Supply Chain SaaS" light />

            <div className="space-y-2 pt-1 animate-fade-in-up">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-500/15 text-teal-300 border border-teal-400/25">
                Multi-Tenant Traceability
              </span>
              <h2 className="text-xl font-bold leading-snug tracking-tight">
                Track Every Good, Across Every Trail.
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Unify warehouses, batches, orders, staff portals, and your public storefront in one secure workspace.
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-4">
            {HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  style={{ animationDelay: `${idx * 80}ms` }}
                  className="animate-fade-in-up flex items-start gap-2.5 p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-teal-400/30 transition-all duration-200"
                >
                  <div className="w-7 h-7 rounded-lg bg-teal-500/15 text-teal-300 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-400 leading-snug">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-7 flex flex-col justify-center animate-scale-in">
          <div className="w-full max-w-md mx-auto">
            <div className="flex items-center gap-3 mb-3.5 sm:mb-4">
              <BrandLogo size="lg" />
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">{title}</h1>
                <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
              </div>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
