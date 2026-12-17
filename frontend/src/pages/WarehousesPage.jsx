import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Plus, ExternalLink } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function WarehousesPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', type: 'MAIN', city: '', country: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/warehouses', { params: { search } });
      setItems(data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [search, dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/warehouses', {
        name: form.name,
        code: form.code || undefined,
        type: form.type,
        address: { city: form.city, country: form.country },
      });
      dispatch(addToast({ type: 'success', message: 'Warehouse created' }));
      setModalOpen(false);
      setForm({ name: '', code: '', type: 'MAIN', city: '', country: '' });
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.code}</span>,
    },
    {
      key: 'name',
      label: 'Warehouse Name',
      render: (r) => (
        <Link to={`/warehouses/${r._id}`} className="font-medium hover:text-teal-600">
          {r.name}
        </Link>
      ),
    },
    { key: 'type', label: 'Type' },
    {
      key: 'location',
      label: 'City / Country',
      render: (r) => [r.address?.city, r.address?.country].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <Badge status={r.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: 'Details',
      render: (r) => (
        <Link
          to={`/warehouses/${r._id}`}
          className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 inline-flex"
        >
          <ExternalLink className="w-4 h-4" />
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Warehouses</h1>
          <p className="text-sm text-slate-500">Manage storage facilities, zones, and capacity.</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Add Warehouse
        </button>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search warehouses..."
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Warehouse">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="WH-WEST"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="MAIN">MAIN</option>
                <option value="REGIONAL">REGIONAL</option>
                <option value="COLD_STORAGE">COLD_STORAGE</option>
                <option value="FULFILLMENT">FULFILLMENT</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg">
              Create Warehouse
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
