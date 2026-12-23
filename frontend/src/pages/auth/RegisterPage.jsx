import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { setCredentials } from '../../store/authSlice';
import { AuthShell } from '../../components/auth/AuthShell';
import { AuthSubmittingState } from '../../components/auth/AuthSubmittingState';
import { Select } from '../../components/ui/Select';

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
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoading(false), 750);
    return () => clearTimeout(timer);
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { businessType: BUSINESS_TYPES[0] },
  });

  const businessType = watch('businessType');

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

  if (initialLoading) {
    return (
      <AuthSubmittingState
        fullPage
        heading="Welcome to GoodsTrail"
        subheading="Supply Chain Intelligence · Preparing workspace registration"
      />
    );
  }

  return (
    <AuthShell
      title={isSubmitting ? '' : 'Create your GoodsTrail workspace'}
    >
      {isSubmitting ? (
        <AuthSubmittingState
          heading="Creating your GoodsTrail workspace..."
          subheading="Setting up your organization, roles & supply chain engine"
        />
      ) : (
        <>
          {serverError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm animate-fade-in-up">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business / Organization Name
            </label>
            <input
              {...register('organizationName')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              placeholder="Acme BioPharma Inc."
            />
            {errors.organizationName && (
              <p className="text-xs text-rose-600 mt-1">{errors.organizationName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business Type</label>
            <Select
              aria-label="Business Type"
              value={businessType}
              onChange={(e) => setValue('businessType', e.target.value, { shouldValidate: true })}
              className="!rounded-xl !bg-slate-50/60 !text-slate-900 !border-slate-200"
            >
              {BUSINESS_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </Select>
            {errors.businessType && (
              <p className="text-xs text-rose-600 mt-1">{errors.businessType.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Owner Full Name
            </label>
            <input
              {...register('name')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              placeholder="Jane Doe"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
            <input
              type="email"
              autoComplete="off"
              {...register('email')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              placeholder="owner@yourcompany.com"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
              className="w-full px-3.5 py-2 pr-10 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              placeholder="Min 8 chars, upper, lower & number"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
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
              autoComplete="new-password"
              {...register('confirmPassword')}
              className="w-full px-3.5 py-2 pr-10 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              placeholder="Repeat your password"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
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
          className="group relative overflow-hidden w-full py-2.5 px-4 bg-gradient-to-r from-teal-600 to-teal-500 text-white text-sm font-semibold rounded-xl hover:from-teal-500 hover:to-teal-400 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] active:ring-4 active:ring-teal-500/25 shadow-sm hover:shadow-md disabled:opacity-80 transition-all duration-200 inline-flex items-center justify-center gap-2"
        >
          <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          <span className="relative">Create Organization</span>
          <ArrowRight className="relative w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
      </form>

      <p className="text-xs text-center text-slate-500 mt-5">
        Already have an account?{' '}
        <Link to="/login" className="text-teal-600 font-semibold hover:underline">
          Sign in
        </Link>
      </p>
        </>
      )}
    </AuthShell>
  );
}
