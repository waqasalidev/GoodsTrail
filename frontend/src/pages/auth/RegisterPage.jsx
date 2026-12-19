import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { setCredentials } from '../../store/authSlice';

const BUSINESS_TYPES = [
  'Retail & Wholesale Distribution',
  'Manufacturing & Industrial',
  'Pharmaceuticals & Healthcare',
  'Food & Beverage Cold Chain',
  'Electronics & Hardware',
  'Logistics & 3PL',
  'Other',
];

const schema = z
  .object({
    organizationName: z.string().trim().min(2, 'Business / organization name is required'),
    businessType: z.string().min(1, 'Please select a business type'),
    name: z.string().trim().min(2, 'Owner full name is required'),
    email: z.string().trim().email('Valid work email is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { businessType: BUSINESS_TYPES[0] },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const { data } = await api.post('/auth/register', values);
      dispatch(setCredentials(data.data));
      navigate('/onboarding');
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-lg bg-teal-500 flex items-center justify-center text-navy-950 font-bold">
            TF
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Create your TraceFlow workspace</h1>
            <p className="text-xs text-slate-500">Launch your multi-tenant supply chain hub</p>
          </div>
        </div>

        {serverError && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business / Organization Name
            </label>
            <input
              {...register('organizationName')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="Acme BioPharma Inc."
            />
            {errors.organizationName && (
              <p className="text-xs text-rose-600 mt-1">{errors.organizationName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business Type</label>
            <select
              {...register('businessType')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              {BUSINESS_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
            {errors.businessType && (
              <p className="text-xs text-rose-600 mt-1">{errors.businessType.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Owner Full Name
            </label>
            <input
              {...register('name')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="Jane Doe"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
            <input
              type="email"
              {...register('email')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="jane@acme.com"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                className="w-full px-3.5 py-2 pr-10 border border-slate-200 rounded-lg text-sm"
                placeholder="Min 8 chars, upper, lower & number"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                {...register('confirmPassword')}
                className="w-full px-3.5 py-2 pr-10 border border-slate-200 rounded-lg text-sm"
                placeholder="Repeat your password"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-500 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? 'Creating workspace...' : 'Create Organization'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-500 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-teal-600 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
