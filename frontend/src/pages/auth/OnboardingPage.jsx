import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Building2,
  Warehouse as WarehouseIcon,
  Package,
  Boxes,
  Users,
  Store,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  SkipForward,
  Info,
} from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';

const STEPS = [
  { id: 1, title: 'Business Profile', icon: Building2, optional: false },
  { id: 2, title: 'Warehouse Setup', icon: WarehouseIcon, optional: false },
  { id: 3, title: 'First Product', icon: Package, optional: true },
  { id: 4, title: 'Opening Stock', icon: Boxes, optional: true },
  { id: 5, title: 'Team Invites', icon: Users, optional: true },
  { id: 6, title: 'Storefront', icon: Store, optional: false },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const [step, setStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState([]);
  const [orgId, setOrgId] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [invitedList, setInvitedList] = useState([]);

  // Step 1
  const [biz, setBiz] = useState({
    name: '',
    industry: '',
    email: '',
    phone: '',
    line1: '',
    city: '',
    country: '',
    logoUrl: '',
  });

  // Step 2
  const [wh, setWh] = useState({
    name: 'Main Distribution Hub',
    code: 'WH-MAIN',
    line1: '',
    city: '',
    contactPerson: '',
    phone: '',
    setAsDefault: true,
  });

  // Step 3
  const [prod, setProd] = useState({
    name: '',
    sku: '',
    barcode: '',
    brand: '',
    category: 'General',
    unitOfMeasure: 'UNIT',
    unitCost: 0,
    sellingPrice: 0,
    reorderLevel: 10,
    maxStockLevel: '',
    description: '',
    imageUrl: '',
  });

  // Step 4
  const [stock, setStock] = useState({
    productId: '',
    warehouseId: '',
    quantity: 10,
    unitCost: 0,
    batchNumber: '',
    expiryDate: '',
  });

  // Step 5
  const [invite, setInvite] = useState({
    name: '',
    email: '',
    role: 'EMPLOYEE',
  });

  // Step 6
  const [storefront, setStorefront] = useState({
    enabled: false,
    headline: '',
    description: '',
    showExactQuantity: false,
    defaultProductVisibility: false,
  });

  useEffect(() => {
    if (user && user.role !== 'OWNER') {
      navigate('/dashboard', { replace: true });
      return;
    }

    const loadState = async () => {
      try {
        const [onbRes, whRes, prodRes] = await Promise.all([
          api.get('/organizations/current/onboarding'),
          api.get('/warehouses?limit=50'),
          api.get('/products?limit=50'),
        ]);
        const { organization, onboarding, storefront: sf } = onbRes.data.data;
        setOrgId(organization._id);
        setOrgSlug(organization.slug || '');
        setStep(onboarding.currentStep || 1);
        setCompletedSteps(onboarding.completedSteps || []);
        setBiz({
          name: organization.name || '',
          industry: organization.industry || '',
          email: organization.email || '',
          phone: organization.phone || '',
          line1: organization.address?.line1 || '',
          city: organization.address?.city || '',
          country: organization.address?.country || '',
          logoUrl: organization.logoUrl || '',
        });
        setStorefront({
          enabled: Boolean(sf?.enabled),
          headline: sf?.headline || '',
          description: sf?.description || '',
          showExactQuantity: Boolean(sf?.showExactQuantity),
          defaultProductVisibility: Boolean(sf?.defaultProductVisibility),
        });

        const whList = whRes.data.data || [];
        const prodList = prodRes.data.data || [];
        setWarehouses(whList);
        setProducts(prodList);
        if (whList.length) setStock((s) => ({ ...s, warehouseId: whList[0]._id }));
        if (prodList.length) setStock((s) => ({ ...s, productId: prodList[0]._id }));
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoadingInit(false);
      }
    };
    loadState();
  }, [user, navigate]);

  const saveStepProgress = async (nextStep, { completedStep, skippedStep, extra = {} } = {}) => {
    const res = await api.patch('/organizations/current/onboarding', {
      currentStep: nextStep,
      ...(completedStep ? { completedStep } : {}),
      ...(skippedStep ? { skippedStep } : {}),
      ...extra,
    });
    setCompletedSteps(res.data.data.onboarding.completedSteps || []);
    setStep(nextStep);
  };

  const handleStep1 = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.patch('/organizations/current', {
        name: biz.name,
        industry: biz.industry,
        email: biz.email,
        phone: biz.phone,
        logoUrl: biz.logoUrl,
        address: { line1: biz.line1, city: biz.city, country: biz.country },
      });
      await saveStepProgress(2, { completedStep: 1 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStep2 = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      let defaultWarehouseId = warehouses[0]?._id;
      if (!warehouses.length || wh.name.trim()) {
        const res = await api.post('/warehouses', {
          name: wh.name,
          code: wh.code,
          address: { line1: wh.line1, city: wh.city },
          contactPerson: wh.contactPerson,
          phone: wh.phone,
          type: 'MAIN',
        });
        const created = res.data.data;
        setWarehouses((prev) => [created, ...prev]);
        setStock((s) => ({ ...s, warehouseId: created._id }));
        if (wh.setAsDefault) defaultWarehouseId = created._id;
      }
      await saveStepProgress(3, {
        completedStep: 2,
        extra: defaultWarehouseId ? { defaultWarehouseId } : {},
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStep3 = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        name: prod.name,
        ...(prod.sku.trim() ? { sku: prod.sku.trim() } : {}),
        ...(prod.barcode.trim() ? { barcode: prod.barcode.trim() } : {}),
        brand: prod.brand,
        category: prod.category || 'General',
        unitOfMeasure: prod.unitOfMeasure || 'UNIT',
        unitCost: Number(prod.unitCost || 0),
        sellingPrice: Number(prod.sellingPrice || 0),
        reorderLevel: Number(prod.reorderLevel || 10),
        minStockLevel: Number(prod.reorderLevel || 10),
        ...(prod.maxStockLevel ? { maxStockLevel: Number(prod.maxStockLevel) } : {}),
        description: prod.description,
        imageUrl: prod.imageUrl,
      };
      const res = await api.post('/products', payload);
      const created = res.data.data;
      setProducts((prev) => [created, ...prev]);
      setStock((s) => ({ ...s, productId: created._id, unitCost: created.unitCost || 0 }));
      await saveStepProgress(4, { completedStep: 3 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStep4 = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.post('/inventory/receive', {
        productId: stock.productId,
        warehouseId: stock.warehouseId,
        quantity: Number(stock.quantity),
        unitCost: Number(stock.unitCost || 0),
        ...(stock.batchNumber.trim() ? { batchNumber: stock.batchNumber.trim() } : {}),
        ...(stock.expiryDate ? { expiryDate: stock.expiryDate } : {}),
        reason: 'Opening stock',
      });
      await saveStepProgress(5, { completedStep: 4 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/organizations/${orgId}/invitations`, {
        email: invite.email,
        role: invite.role,
      });
      setInvitedList((prev) => [...prev, { ...invite }]);
      setInvite({ name: '', email: '', role: 'EMPLOYEE' });
      setNotice('Invitation recorded. If SMTP/Resend is not configured, share the invite link manually.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStep5Next = async () => {
    setSaving(true);
    setError('');
    try {
      await saveStepProgress(6, invitedList.length ? { completedStep: 5 } : { skippedStep: 5 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStep6Finish = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.patch('/organizations/current', {
        logoUrl: biz.logoUrl,
      });
      await saveStepProgress(6, {
        completedStep: 6,
        extra: { isCompleted: true, storefront },
      });
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async (stepNum) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await saveStepProgress(Math.min(6, stepNum + 1), { skippedStep: stepNum });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl h-80 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-teal-600 uppercase tracking-wider">
              GoodsTrail Workspace Onboarding
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Set up {biz.name || user?.organization?.name || 'your business'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 self-start sm:self-auto"
          >
            Exit to Dashboard
          </button>
        </div>

        {/* 6-Step Progress Indicator */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isActive = step === s.id;
            const isDone = completedSteps.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  isActive
                    ? 'bg-navy-900 text-white border-navy-900'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Icon className="w-4 h-4" />
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </div>
                <p className="text-[11px] font-semibold truncate">{s.id}. {s.title}</p>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm">
            {notice}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          {/* STEP 1: Business Profile */}
          {step === 1 && (
            <form onSubmit={handleStep1} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 1: Business Profile</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
                  <input required value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Type</label>
                  <input value={biz.industry} onChange={(e) => setBiz({ ...biz, industry: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Email</label>
                  <input type="email" value={biz.email} onChange={(e) => setBiz({ ...biz, email: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Phone</label>
                  <input value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Address</label>
                  <input value={biz.line1} onChange={(e) => setBiz({ ...biz, line1: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="Street address" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input value={biz.city} onChange={(e) => setBiz({ ...biz, city: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <input value={biz.country} onChange={(e) => setBiz({ ...biz, country: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Logo URL (Optional)</label>
                  <input value={biz.logoUrl} onChange={(e) => setBiz({ ...biz, logoUrl: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="https://..." />
                </div>
              </div>
              <div className="flex justify-end pt-3">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save & Continue'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Warehouse Setup */}
          {step === 2 && (
            <form onSubmit={handleStep2} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 2: First Warehouse Setup</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse Name</label>
                  <input required value={wh.name} onChange={(e) => setWh({ ...wh, name: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse Code</label>
                  <input required value={wh.code} onChange={(e) => setWh({ ...wh, code: e.target.value.toUpperCase() })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono uppercase" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                  <input value={wh.line1} onChange={(e) => setWh({ ...wh, line1: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input value={wh.city} onChange={(e) => setWh({ ...wh, city: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                  <input value={wh.contactPerson} onChange={(e) => setWh({ ...wh, contactPerson: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
                  <input value={wh.phone} onChange={(e) => setWh({ ...wh, phone: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={wh.setAsDefault} onChange={(e) => setWh({ ...wh, setAsDefault: e.target.checked })} />
                Set as default organization warehouse
              </label>
              <div className="flex justify-between pt-3">
                <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50">
                  {saving ? 'Creating...' : 'Save Warehouse & Continue'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Product Setup */}
          {step === 3 && (
            <form onSubmit={handleStep3} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 3: Add Your First Product (Optional)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                  <input required value={prod.name} onChange={(e) => setProd({ ...prod, name: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="e.g. Surgical Mask Box" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU (Auto-generated if blank)</label>
                  <input value={prod.sku} onChange={(e) => setProd({ ...prod, sku: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Barcode</label>
                  <input value={prod.barcode} onChange={(e) => setProd({ ...prod, barcode: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                  <input value={prod.brand} onChange={(e) => setProd({ ...prod, brand: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <input value={prod.category} onChange={(e) => setProd({ ...prod, category: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit of Measure</label>
                  <input value={prod.unitOfMeasure} onChange={(e) => setProd({ ...prod, unitOfMeasure: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="UNIT, BOX, KG" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price</label>
                  <input type="number" min={0} step="0.01" value={prod.unitCost} onChange={(e) => setProd({ ...prod, unitCost: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price</label>
                  <input type="number" min={0} step="0.01" value={prod.sellingPrice} onChange={(e) => setProd({ ...prod, sellingPrice: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Reorder Level</label>
                  <input type="number" min={0} value={prod.reorderLevel} onChange={(e) => setProd({ ...prod, reorderLevel: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Maximum Stock</label>
                  <input type="number" min={0} value={prod.maxStockLevel} onChange={(e) => setProd({ ...prod, maxStockLevel: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product Image URL</label>
                  <input value={prod.imageUrl} onChange={(e) => setProd({ ...prod, imageUrl: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="https://..." />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                  <textarea rows={2} value={prod.description} onChange={(e) => setProd({ ...prod, description: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => handleSkip(3)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    <SkipForward className="w-4 h-4" /> Skip
                  </button>
                  <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50">
                    {saving ? 'Adding...' : 'Add Product & Continue'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* STEP 4: Opening Stock */}
          {step === 4 && (
            <form onSubmit={handleStep4} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 4: Opening Stock (Optional)</h2>
              {products.length === 0 ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-600">
                  No products added yet. You can skip this step and add opening stock later.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
                    <select required value={stock.productId} onChange={(e) => setStock({ ...stock, productId: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
                    <select required value={stock.warehouseId} onChange={(e) => setStock({ ...stock, warehouseId: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opening Quantity</label>
                    <input type="number" required min={1} value={stock.quantity} onChange={(e) => setStock({ ...stock, quantity: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Cost</label>
                    <input type="number" min={0} step="0.01" value={stock.unitCost} onChange={(e) => setStock({ ...stock, unitCost: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Number (Optional)</label>
                    <input value={stock.batchNumber} onChange={(e) => setStock({ ...stock, batchNumber: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono" placeholder="Auto if blank" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry Date (Optional)</label>
                    <input type="date" value={stock.expiryDate} onChange={(e) => setStock({ ...stock, expiryDate: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => handleSkip(4)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    <SkipForward className="w-4 h-4" /> Skip
                  </button>
                  {products.length > 0 && warehouses.length > 0 && (
                    <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50">
                      {saving ? 'Recording...' : 'Record Opening Stock'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}

          {/* STEP 5: Employee Setup */}
          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 5: Invite Team Members (Optional)</h2>
              <form onSubmit={handleSendInvite} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  placeholder="Employee Name"
                  value={invite.name}
                  onChange={(e) => setInvite({ ...invite, name: e.target.value })}
                  className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="employee@company.com"
                  value={invite.email}
                  onChange={(e) => setInvite({ ...invite, email: e.target.value })}
                  className="px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                />
                <div className="flex gap-2">
                  <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })} className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                    <option value="ADMIN">Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="WAREHOUSE_MANAGER">Warehouse Manager</option>
                    <option value="EMPLOYEE">Employee</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <button type="submit" disabled={saving} className="px-4 py-2 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-500">
                    Invite
                  </button>
                </div>
              </form>
              {invitedList.length > 0 && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-sm">
                  {invitedList.map((inv, idx) => (
                    <div key={idx} className="px-3.5 py-2 flex justify-between">
                      <span>{inv.email}</span>
                      <span className="text-xs font-semibold text-slate-500">{inv.role}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between pt-3">
                <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => handleSkip(5)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    <SkipForward className="w-4 h-4" /> Skip
                  </button>
                  <button type="button" onClick={handleStep5Next} disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50">
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Storefront Setup */}
          {step === 6 && (
            <form onSubmit={handleStep6Finish} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Step 6: Public Storefront Preferences</h2>
              <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Public storefront activation (`/store/{orgSlug}`) will become available once the public catalog API and security controls are enabled in a later phase. Your preferences are saved safely now.
                </span>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={storefront.enabled} onChange={(e) => setStorefront({ ...storefront, enabled: e.target.checked })} />
                Enable Public Storefront Catalog (when released)
              </label>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Storefront Headline</label>
                <input value={storefront.headline} onChange={(e) => setStorefront({ ...storefront, headline: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="Quality Wholesale Supplies" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Storefront Description</label>
                <textarea rows={2} value={storefront.description} onChange={(e) => setStorefront({ ...storefront, description: e.target.value })} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={storefront.defaultProductVisibility} onChange={(e) => setStorefront({ ...storefront, defaultProductVisibility: e.target.checked })} />
                Default new products to published
              </label>
              <div className="flex justify-between pt-3">
                <button type="button" onClick={() => setStep(5)} className="inline-flex items-center gap-1 px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-500 disabled:opacity-50">
                  {saving ? 'Completing...' : 'Complete Onboarding'}
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
