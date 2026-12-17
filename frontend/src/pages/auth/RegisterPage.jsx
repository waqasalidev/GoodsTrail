import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '../../services/api';
import { setCredentials } from '../../store/authSlice';

const schema = z
  .object({
    organizationName: z.string().min(2, 'Organization name is required'),
    industry: z.string().optional(),
    name: z.string().min(2, 'Your name is required'),
    email: z.string().email('Valid email required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
            <input
              {...register('industry')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="Pharmaceuticals, Food & Beverage, Electronics..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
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
            <input
              type="password"
              {...register('password')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="Minimum 8 characters"
            />
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              {...register('confirmPassword')}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
              placeholder="Repeat your password"
            />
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
