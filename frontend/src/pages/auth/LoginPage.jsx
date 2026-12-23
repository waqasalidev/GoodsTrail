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

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoading(false), 650);
    return () => clearTimeout(timer);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const { data } = await api.post('/auth/login', values);
      dispatch(setCredentials(data.data));
      navigate(data.data?.user?.role === 'EMPLOYEE' ? '/employee/dashboard' : '/dashboard');
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  if (initialLoading) {
    return (
      <AuthSubmittingState
        fullPage
        heading="Welcome to GoodsTrail"
        subheading="Supply Chain Intelligence · Preparing sign-in"
      />
    );
  }

  return (
    <AuthShell title={isSubmitting ? '' : 'Sign in to GoodsTrail'}>
      {isSubmitting ? (
        <AuthSubmittingState
          heading="Signing in to your workspace..."
          subheading="Verifying credentials & loading supply chain intelligence"
        />
      ) : (
        <>
          {serverError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm animate-fade-in-up">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                {...register('email')}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                placeholder="you@company.com"
              />
              {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-medium text-teal-600 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  className="w-full px-3.5 py-2 pr-10 border border-slate-200 rounded-xl text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="group relative overflow-hidden w-full py-2.5 px-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white text-sm font-semibold rounded-xl hover:from-teal-700 hover:to-teal-600 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] active:ring-4 active:ring-teal-500/25 shadow-sm hover:shadow-md disabled:opacity-80 transition-all duration-200 inline-flex items-center justify-center gap-2"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <span className="relative">Sign in</span>
              <ArrowRight className="relative w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-500 mt-4">
            New organization?{' '}
            <Link to="/register" className="text-teal-600 font-semibold hover:underline">
              Create workspace
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
