'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, Button, Input } from '@/components/ui';
import { authService } from '@/lib/services';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type FormData = z.infer<typeof schema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useStore((state) => state.setAuth);
  const token = useStore((state) => state.token);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const expired = searchParams.get('session') === 'expired';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (token && !expired) router.replace('/dashboard');
  }, [token, expired, router]);

  const mutation = useMutation({
    mutationFn: authService.login,
    onSuccess: (data) => {
      setAuth(data.token, data.user, data.shop);
      const requested = searchParams.get('redirect');
      const destination = requested?.startsWith('/') && !requested.startsWith('//') ? requested : '/dashboard';
      router.replace(destination);
    },
  });

  const submit = (values: FormData) => mutation.mutate({ ...values, rememberMe });

  return (
    <>
      <div className="space-y-4">
        {expired && (
          <Alert variant="warning" title="Session expired">
            Please sign in again. We’ll return you to the page you were viewing.
          </Alert>
        )}
        {mutation.error && <Alert variant="danger">{getErrorMessage(mutation.error, 'Invalid email or password.')}</Alert>}

        <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-gutter-md" noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="owner@powerpoint.local"
            className="rounded-full"
            leftIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            className="rounded-full"
            leftIcon={<LockKeyhole className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                className="rounded-full p-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Keep me signed in
              </span>
            </label>
            <Link
              href="/forgot-password"
              className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            size="lg"
            loading={mutation.isPending}
            className="mt-1 w-full"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign in to dashboard
          </Button>
        </form>
      </div>

      <p className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        New to Power Point Electricals?{' '}
        <Link href="/register" className="font-label font-semibold text-light-primary dark:text-dark-primary hover:underline">
          Create your shop
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthShell mode="login">
      <Suspense
        fallback={
          <div className="py-12 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-light-primary dark:text-dark-primary" />
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
