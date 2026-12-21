import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Package,
  Warehouse,
  Layers,
  Barcode,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { formatCurrency, resolveProductImage } from '../../utils/formatters';

const STOCK_PILL = {
  IN_STOCK: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/30',
  LOW_STOCK: 'bg-amber-400/20 text-amber-100 border-amber-300/30',
  OUT_OF_STOCK: 'bg-rose-400/20 text-rose-100 border-rose-300/30',
};

const VIEW_MODES = [
  { id: 'preview', label: 'Studio' },
  { id: 'specs', label: 'Specs' },
  { id: 'stock', label: 'Stock' },
];

export function ProductStockSpotlight({
  products = [],
  currency = 'USD',
  mode = 'products', // 'products' | 'inventory'
  stats = {},
  onQuickAction,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState('preview');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [bump, setBump] = useState(false);
  const stageRef = useRef(null);

  if (!products.length) return null;

  const safeIndex = activeIndex % products.length;
  const activeProduct = products[safeIndex];
  const nextProduct = products[(safeIndex + 1) % products.length];

  const activeImage = resolveProductImage(activeProduct);
  const nextImage = resolveProductImage(nextProduct);
  const stockStatus = activeProduct.stockStatus || 'OUT_OF_STOCK';
  const availableQty = activeProduct.availableQty ?? activeProduct.totalQuantity ?? 0;
  const reservedQty = activeProduct.reservedQty ?? 0;
  const minLevel = activeProduct.reorderLevel ?? activeProduct.minStockLevel ?? 0;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + products.length) % products.length);
    setViewMode('preview');
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % products.length);
    setViewMode('preview');
  };

  const handleMouseMove = (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -ny * 14, y: nx * 18 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const triggerAction = () => {
    setBump(true);
    setTimeout(() => setBump(false), 380);
    if (onQuickAction) {
      onQuickAction(activeProduct);
    }
  };

  return (
    <section
      aria-label="Featured Product and Stock Spotlight"
      className="rounded-[24px] bg-[#1b4361] dark:bg-[#10293d] p-3 sm:p-4 shadow-lg border border-[#2f5a7b]/60"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Left Column: Pale-Ice Brand/Summary Card + 2 Square Feature Cards */}
        <div className="lg:col-span-5 flex flex-col gap-3.5">
          {/* Pale-Ice Summary Card */}
          <div className="rounded-[20px] bg-[#e1eef8] text-[#142736] p-5 sm:p-6 flex flex-col justify-between min-h-[170px]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#355a78]">
                  {mode === 'inventory' ? 'LIVE STOCK TELEMETRY' : 'CURATED CATALOG'}
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f2537]">
                  GoodsTrail
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#1b4361] shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                {products.length} Active SKUs
              </span>
            </div>

            <div className="mt-5 pt-3.5 border-t border-[#c2daec] flex flex-wrap items-center justify-between gap-3 text-xs text-[#2b4d68]">
              <div className="flex items-center gap-4">
                <span>
                  <strong className="text-[#0f2537] font-bold">
                    {Number(stats.totalUnits ?? availableQty).toLocaleString()}
                  </strong>{' '}
                  units tracked
                </span>
                <span>
                  <strong className="text-[#0f2537] font-bold">
                    {stats.lowStockCount ?? 0}
                  </strong>{' '}
                  low stock
                </span>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#355a78]">
                FEFO · REAL-TIME
              </span>
            </div>
          </div>

          {/* Two Bottom Feature Cards */}
          <div className="grid grid-cols-2 gap-3.5 flex-1">
            {/* Card 1: Warehouse Hub */}
            <Link
              to="/warehouses"
              className="group relative rounded-[20px] overflow-hidden bg-[#102c42] min-h-[156px] flex flex-col justify-end p-4 border border-white/10 hover:border-sky-300/40 transition-all"
            >
              <img
                src="/demo-products/warehouse-hub.svg"
                alt="Distribution warehouse hub"
                className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f30]/95 via-[#0b1f30]/35 to-transparent" />
              <div className="relative z-10 flex items-end justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                    <Warehouse className="w-3 h-3" />
                    Network
                  </span>
                  <p className="text-sm font-bold text-white leading-tight mt-0.5">
                    Warehouse Hubs
                  </p>
                </div>
                <span className="w-7 h-7 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white group-hover:bg-teal-500 transition-colors">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>

            {/* Card 2: Next Featured Product Switcher */}
            <button
              type="button"
              onClick={handleNext}
              className="group relative rounded-[20px] overflow-hidden bg-[#d5e7f5] text-left min-h-[156px] flex flex-col justify-end p-4 border border-white/20 hover:border-white/60 transition-all cursor-pointer"
            >
              {nextImage ? (
                <img
                  src={nextImage}
                  alt={nextProduct.name}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-[#355a78]/40">
                  <Package className="w-12 h-12" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f2537]/90 via-[#0f2537]/25 to-transparent" />
              <div className="relative z-10">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                  Up Next · {nextProduct.sku}
                </span>
                <p className="text-sm font-bold text-white leading-tight line-clamp-1 mt-0.5">
                  {nextProduct.name}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Right Column: Hero Interactive Product & Stock Turntable Panel */}
        <div
          ref={stageRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="lg:col-span-7 relative rounded-[20px] p-5 sm:p-6 flex flex-col justify-between min-h-[340px] overflow-hidden border border-white/15"
          style={{
            background:
              'radial-gradient(circle at 48% 45%, #376d96 0%, #1d496a 62%, #133249 100%)',
          }}
        >
          {/* Top Header + Vertical Thumbnail/Mode Strip */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-sky-200">
                  SPOTLIGHT
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    STOCK_PILL[stockStatus] || STOCK_PILL.OUT_OF_STOCK
                  }`}
                >
                  {stockStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <h3 className="mt-1.5 text-xl sm:text-2xl font-bold text-white leading-tight truncate">
                {activeProduct.name}
              </h3>
              <p className="text-xs text-sky-100/80 mt-0.5 font-mono">
                {activeProduct.sku} · {activeProduct.categoryId?.name || activeProduct.category || 'General'}
              </p>

              {/* Quick Spec Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="px-2.5 py-1 rounded-full bg-white/12 text-white text-xs font-semibold backdrop-blur-sm">
                  {formatCurrency(activeProduct.sellingPrice ?? 0, currency)}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/12 text-sky-100 text-xs font-medium backdrop-blur-sm">
                  Avail: {availableQty}
                </span>
                {reservedQty > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-white/12 text-amber-200 text-xs font-medium backdrop-blur-sm">
                    Res: {reservedQty}
                  </span>
                )}
              </div>
            </div>

            {/* Vertical Mode Switcher Strip (N07 thumbnail strip) */}
            <div className="flex flex-col gap-1.5 shrink-0">
              {VIEW_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer border ${
                    viewMode === m.id
                      ? 'bg-white text-[#142736] border-white shadow-sm'
                      : 'bg-white/10 text-sky-100 border-white/15 hover:bg-white/20'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Center 3D Perspective Stage */}
          <div className="relative z-10 my-4 flex items-center justify-center min-h-[168px]">
            <div
              className="w-full max-w-[340px] transition-transform duration-200 ease-out"
              style={{
                transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
              }}
            >
              {viewMode === 'preview' && (
                <div className="rounded-2xl overflow-hidden bg-white/95 shadow-2xl border border-white/40 aspect-[16/10] flex items-center justify-center">
                  {activeImage ? (
                    <img
                      src={activeImage}
                      alt={activeProduct.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <Package className="w-12 h-12" />
                      <span className="text-xs font-medium">No Product Image</span>
                    </div>
                  )}
                </div>
              )}

              {viewMode === 'specs' && (
                <div className="rounded-2xl bg-[#0e2638]/90 backdrop-blur-md border border-sky-300/25 p-4 text-white shadow-2xl space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sky-200 flex items-center gap-1.5">
                      <Barcode className="w-3.5 h-3.5" /> Barcode
                    </span>
                    <span className="font-mono font-semibold">
                      {activeProduct.barcode || 'Not assigned'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sky-200 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> Reorder Level
                    </span>
                    <span className="font-semibold">{minLevel} units</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sky-200">Selling Price</span>
                    <span className="font-bold text-emerald-300">
                      {formatCurrency(activeProduct.sellingPrice ?? 0, currency)}
                    </span>
                  </div>
                </div>
              )}

              {viewMode === 'stock' && (
                <div className="rounded-2xl bg-[#0e2638]/90 backdrop-blur-md border border-sky-300/25 p-4 text-white shadow-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-sky-200">Available Stock</span>
                    <span className="text-lg font-bold text-emerald-300">
                      {availableQty} units
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        availableQty <= 0
                          ? 'bg-rose-400 w-0'
                          : availableQty <= minLevel
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(12, Math.round((availableQty / Math.max(minLevel * 2, 50)) * 100)))}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-sky-100/80">
                    Minimum threshold: {minLevel} units · Status:{' '}
                    <strong className="text-white">{stockStatus.replace(/_/g, ' ')}</strong>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls: Arrows Left + Action "+" Right */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous featured product"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next featured product"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-sky-100/80 font-mono ml-1">
                {safeIndex + 1} / {products.length}
              </span>
            </div>

            {onQuickAction ? (
              <button
                type="button"
                onClick={triggerAction}
                className={`inline-flex items-center gap-1.5 rounded-full bg-[#e1eef8] hover:bg-white text-[#0f2537] px-4 py-2 text-xs font-bold shadow-md transition-all cursor-pointer ${
                  bump ? 'scale-110 ring-4 ring-sky-300/50' : ''
                }`}
              >
                <Plus className="w-4 h-4" />
                {mode === 'inventory' ? 'Receive Stock' : 'Quick Edit'}
              </button>
            ) : (
              <Link
                to={`/products/${activeProduct._id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#e1eef8] hover:bg-white text-[#0f2537] px-4 py-2 text-xs font-bold shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                Inspect SKU
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
