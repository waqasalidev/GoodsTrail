import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { ArrowLeft, Package } from 'lucide-react';

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

export function StorefrontProductPage() {
  const { organizationSlug, productId } = useParams();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-store-product', organizationSlug, productId],
    queryFn: async () => {
      const res = await axios.get(`${apiBase}/public/store/${organizationSlug}/products/${productId}`);
      return res.data.data;
    },
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-4xl mx-auto h-80 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Product Not Available</h1>
          <p className="text-sm text-slate-500">
            {error?.response?.data?.message || 'This product is no longer published.'}
          </p>
          <Link to={`/store/${organizationSlug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const { store, product } = data;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link to={`/store/${organizationSlug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-navy-900">
          <ArrowLeft className="w-4 h-4" /> Back to {store?.name}
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="bg-slate-100 flex items-center justify-center min-h-72">
            {product.imageUrl ? (
              <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
            ) : (
              <Package className="w-16 h-16 text-slate-300" />
            )}
          </div>
          <div className="p-6 sm:p-8 space-y-4">
            <span className="text-xs font-semibold text-teal-700 uppercase">{product.category}</span>
            <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
            <p className="text-xs text-slate-500 font-mono">
              SKU: {product.sku} {product.brand ? `• Brand: ${product.brand}` : ''}
            </p>
            <p className="text-2xl font-bold text-slate-900">
              ${Number(product.sellingPrice || 0).toFixed(2)}{' '}
              <span className="text-xs font-normal text-slate-500">/ {product.unitOfMeasure}</span>
            </p>
            <div className="text-sm font-medium text-slate-700">
              Availability: <span className="font-semibold">{product.availabilityStatus.replace(/_/g, ' ')}</span>
              {product.availableQty !== undefined ? ` (${product.availableQty} available)` : ''}
            </div>
            {product.description && <p className="text-sm text-slate-600 pt-2 border-t border-slate-100">{product.description}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
