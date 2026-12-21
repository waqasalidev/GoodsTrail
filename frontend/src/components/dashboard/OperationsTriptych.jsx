import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, GitBranch, Zap } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

const BAR_HEIGHTS = [
  24, 36, 48, 56, 50, 44, 38, 32, 52, 58, 64, 59,
  100,
  90, 76, 68, 62, 66, 60, 72, 75, 86, 82, 77,
];

const SPARKLES = [
  { x: 0.01, y: 0.01, size: 0.5 },
  { x: 0.28, y: 0.26, size: 0.72 },
];
const SPARKLE_POINTS = [
  [0.5, 0.06],
  [0.59, 0.41],
  [0.94, 0.5],
  [0.59, 0.59],
  [0.5, 0.94],
  [0.41, 0.59],
  [0.06, 0.5],
  [0.41, 0.41],
];

function drawRoundedPolygon(ctx, pts, roundness = 0.34) {
  const n = pts.length;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const before = (i) => lerp(pts[i], pts[(i - 1 + n) % n], roundness);
  const after = (i) => lerp(pts[i], pts[(i + 1) % n], roundness);

  ctx.beginPath();
  const start = after(0);
  ctx.moveTo(start[0], start[1]);
  for (let i = 1; i <= n; i += 1) {
    const idx = i % n;
    const b = before(idx);
    const a = after(idx);
    ctx.lineTo(b[0], b[1]);
    ctx.quadraticCurveTo(pts[idx][0], pts[idx][1], a[0], a[1]);
  }
  ctx.closePath();
}

function SparkleCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const base = Math.min(rect.width, rect.height);
      for (const sp of SPARKLES) {
        const size = base * sp.size;
        const ox = rect.width * sp.x;
        const oy = rect.height * sp.y;
        const pts = SPARKLE_POINTS.map(([px, py]) => [ox + px * size, oy + py * size]);

        drawRoundedPolygon(ctx, pts, 0.34);
        ctx.fillStyle = 'rgba(255, 220, 202, 0.55)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.1, size * 0.15);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.78)';
        ctx.shadowBlur = size * 0.06;
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={canvasRef} className="w-4 h-4 shrink-0" aria-hidden="true" />;
}

const FLOW_BANDS = [
  { source: [0.08, 0.26], target: [0.29, 0.32], color: 'rgba(255, 189, 144, 0.60)' },
  { source: [0.23, 0.42], target: [0.3, 0.335], color: 'rgba(255, 149, 80, 0.70)' },
  { source: [0.5, 0.75], target: [0.32, 0.355], color: 'rgba(255, 136, 64, 0.82)' },
  { source: [0.69, 0.98], target: [0.33, 0.365], color: 'rgba(255, 181, 128, 0.54)' },
  { source: [0.39, 0.51], target: [0.31, 0.345], color: 'rgba(255, 105, 0, 0.96)' },
];

const FLOW_THREADS = [
  { source: 0.05, target: 0.3, alpha: 0.68 },
  { source: 0.2, target: 0.315, alpha: 0.6 },
  { source: 0.62, target: 0.342, alpha: 0.84 },
  { source: 0.82, target: 0.352, alpha: 0.74 },
  { source: 0.97, target: 0.36, alpha: 0.64 },
];

function DecisionFlowCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const w = rect.width;
      const h = rect.height;
      const sx = w * 0.38;
      const tx = w * 0.74;

      for (const b of FLOW_BANDS) {
        ctx.beginPath();
        ctx.moveTo(0, h * b.source[0]);
        ctx.bezierCurveTo(sx, h * b.source[0], tx, h * b.target[0], w, h * b.target[0]);
        ctx.lineTo(w, h * b.target[1]);
        ctx.bezierCurveTo(tx, h * b.target[1], sx, h * b.source[1], 0, h * b.source[1]);
        ctx.closePath();
        ctx.fillStyle = b.color;
        ctx.fill();
      }

      ctx.lineWidth = Math.max(0.75, w * 0.0014);
      for (const th of FLOW_THREADS) {
        ctx.beginPath();
        ctx.moveTo(0, h * th.source);
        ctx.bezierCurveTo(sx, h * th.source, tx, h * th.target, w, h * th.target);
        ctx.strokeStyle = `rgba(255, 255, 255, ${th.alpha})`;
        ctx.stroke();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-x-0 bottom-2 w-full h-[56%] pointer-events-none"
      aria-label="Traceability paths converging into an optimized supply chain"
    />
  );
}

export function OperationsTriptych({ kpis = {}, currency = 'USD' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof el.animate !== 'function') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    const cards = Array.from(el.querySelectorAll('[data-triptych-card]'));
    const order = [1, 0, 2]; // Centre-out choreography
    const anims = [];

    order.forEach((cardIdx, step) => {
      const card = cards[cardIdx];
      if (!card) return;
      const delay = step === 0 ? 40 : 140 + step * 70;
      anims.push(
        card.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.985)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: 680, delay, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }
        )
      );
    });

    return () => anims.forEach((a) => a.cancel());
  }, []);

  const inventoryValueLabel = formatCurrency(kpis.totalInventoryValue || 0, currency);
  const totalProducts = kpis.totalProducts ?? 0;

  return (
    <section
      ref={containerRef}
      aria-label="GoodsTrail operations overview"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5"
    >
      {/* CARD 1 — Instant Visibility */}
      <article
        data-triptych-card
        className="bg-white dark:bg-slate-900 rounded-2xl border border-[#ffe4d1] dark:border-slate-800 shadow-[0_10px_28px_rgba(44,35,29,0.08)] overflow-hidden flex flex-col justify-between p-3 hover:-translate-y-0.5 transition-transform duration-200"
      >
        <div
          aria-label="Visibility timeline chart"
          className="relative h-52 rounded-xl overflow-hidden bg-[radial-gradient(circle_at_50%_78%,rgba(255,225,207,0.35),transparent_55%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,248,243,0.94))] dark:bg-slate-800/60 border border-[#ffefe4] dark:border-slate-700/60 px-4 pt-3 pb-6"
        >
          <div className="flex items-center justify-between text-[10px] font-semibold text-[#f27624] px-4">
            <span>06 AM</span>
            <span className="flex-1 mx-2 border-t border-dashed border-[#be8b60]/60" />
            <span>12 PM</span>
            <span className="flex-1 mx-2 border-t border-dashed border-[#be8b60]/60" />
            <span>06 PM</span>
          </div>

          <div className="absolute top-9 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#ff6900] text-white text-[11px] font-semibold border border-white shadow-[0_4px_10px_rgba(255,105,0,0.3)] z-10 whitespace-nowrap">
            {inventoryValueLabel}
          </div>

          <div className="absolute inset-x-4 bottom-6 h-32 flex items-end justify-between gap-[2px]" aria-hidden="true">
            {BAR_HEIGHTS.map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${h}%` }}
                className={`flex-1 rounded-full transition-all duration-300 ${
                  idx === 12
                    ? 'bg-[#ff6900] shadow-[0_0_8px_rgba(255,105,0,0.35)]'
                    : 'bg-[#ffdbc4]/75 dark:bg-teal-500/30'
                }`}
              />
            ))}
          </div>

          <div className="absolute inset-x-4 bottom-1.5 flex items-center justify-between text-[9px] font-medium text-slate-400 tracking-wider">
            <span>START</span>
            <span>ACTIVE</span>
            <span>PEAK</span>
            <span>COMPLETE</span>
          </div>
        </div>

        <div className="px-2 pt-3.5 pb-1 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Instant Visibility
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Real-time stock across {kpis.totalWarehouses ?? 0} warehouses.
            </p>
          </div>
          <Link
            to="/inventory"
            aria-label="Open inventory ledger"
            className="w-8 h-8 rounded-full bg-[#ffdfca] text-[#ff6900] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
          >
            <Sparkles className="w-4 h-4" />
          </Link>
        </div>
      </article>

      {/* CARD 2 — Autonomous Workflows (Centre Anchor) */}
      <article
        data-triptych-card
        className="bg-white dark:bg-slate-900 rounded-2xl border border-[#ffe4d1] dark:border-slate-800 shadow-[0_12px_30px_rgba(44,35,29,0.1)] overflow-hidden flex flex-col justify-between p-3 hover:-translate-y-0.5 transition-transform duration-200"
      >
        <div className="relative h-52 rounded-xl overflow-hidden bg-[radial-gradient(circle_at_50%_75%,rgba(255,225,207,0.32),transparent_55%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,248,243,0.94))] dark:bg-slate-800/60 border border-[#ffefe4] dark:border-slate-700/60 p-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#ffdfca] text-[#ff6900] flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-bold text-[#ff6900]">GoodsTrail Flow</span>
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              How can I streamline your supply chain?
            </p>
            <div className="p-2.5 rounded-xl border border-[#d6ccc6] dark:border-slate-600 bg-white/60 dark:bg-slate-900/40 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              When stock drops below reorder level, alert warehouse managers and prepare a supplier purchase order.
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Link
              to="/purchase-orders"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-[#ff9b5b] via-[#ff8840] to-[#ff6b05] shadow-[0_6px_16px_rgba(255,105,0,0.42)] hover:brightness-105 transition-all"
            >
              <span>Automate</span>
              <SparkleCanvas />
            </Link>
            <span className="text-[11px] font-medium text-slate-400">
              {kpis.pendingPurchaseOrders ?? 0} pending POs
            </span>
          </div>
        </div>

        <div className="px-2 pt-3.5 pb-1 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Autonomous Workflows
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Streamline orders &amp; alerts with GoodsTrail.
            </p>
          </div>
          <Link
            to="/purchase-orders"
            aria-label="Open purchase orders"
            className="w-8 h-8 rounded-full bg-[#ffdfca] text-[#ff6900] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
          >
            <GitBranch className="w-4 h-4" />
          </Link>
        </div>
      </article>

      {/* CARD 3 — Faster Decisions */}
      <article
        data-triptych-card
        className="md:col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 rounded-2xl border border-[#ffe4d1] dark:border-slate-800 shadow-[0_10px_28px_rgba(44,35,29,0.08)] overflow-hidden flex flex-col justify-between p-3 hover:-translate-y-0.5 transition-transform duration-200"
      >
        <div className="relative h-52 rounded-xl overflow-hidden bg-[radial-gradient(circle_at_74%_46%,rgba(255,225,204,0.65),transparent_52%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,242,232,0.97))] dark:bg-slate-800/60 border border-[#ffefe4] dark:border-slate-700/60 p-4">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tracked Catalog</p>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <strong className="text-2xl font-bold text-[#ff6900]">{totalProducts} SKUs</strong>
              <span className="text-xs font-bold text-[#4d8c35]">↑ 100% traceable</span>
            </div>
          </div>

          <DecisionFlowCanvas />

          <span className="absolute top-[36%] right-3 z-10 px-2.5 py-1 rounded-full bg-white/95 text-[#282828] text-[10px] font-semibold shadow-xs">
            FEFO: Active
          </span>
          <span className="absolute top-[64%] left-3 z-10 px-2.5 py-1 rounded-full bg-white/95 text-[#282828] text-[10px] font-semibold shadow-xs">
            Zero Negative Stock
          </span>
          <span className="absolute top-[80%] right-3 z-10 px-2.5 py-1 rounded-full bg-white/95 text-[#282828] text-[10px] font-semibold shadow-xs">
            Tenant Isolated: 100%
          </span>
        </div>

        <div className="px-2 pt-3.5 pb-1 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Faster Decisions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Turn batch insights into action instantly.
            </p>
          </div>
          <Link
            to="/traceability"
            aria-label="Open traceability"
            className="w-8 h-8 rounded-full bg-[#ffdfca] text-[#ff6900] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
          >
            <Zap className="w-4 h-4" />
          </Link>
        </div>
      </article>
    </section>
  );
}
