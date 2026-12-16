'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, Button, Input } from '@/components/ui';
import { authService } from '@/lib/services';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

const schema = z
  .object({
    shopName: z.string().trim().min(2, 'Shop name is required'),
    name: z.string().trim().min(2, 'Owner name is required'),
    email: z.string().trim().email('Enter a valid email'),
    phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
    gstin: z
      .string()
      .optional()
      .refine((value) => !value || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value), 'Enter a valid 15-character GSTIN'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useStore((state) => state.setAuth);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { shopName: '', name: '', email: '', phone: '', gstin: '', password: '', confirmPassword: '' },
  });
  const mutation = useMutation({
    mutationFn: ({ shopName, name, email, phone, gstin, password }: FormData) =>
      authService.register({ shopName, name, email, phone, gstin: gstin || undefined, password }),
    onSuccess: (data) => {
      setAuth(data.token, data.user, data.shop);
      router.replace('/dashboard');
    },
  });
  const password = watch('password');
  const checks = [
    { label: '8+ characters', valid: password?.length >= 8 },
    { label: 'Uppercase', valid: /[A-Z]/.test(password || '') },
    { label: 'Number', valid: /\d/.test(password || '') },
  ];

  return (
    <AuthShell mode="register">
      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
        {mutation.error && <Alert variant="danger">{getErrorMessage(mutation.error, 'Could not create your workspace.')}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Shop name"
            placeholder="Power Point Electricals"
            leftIcon={<Building2 className="h-4 w-4" />}
            error={errors.shopName?.message}
            {...register('shopName')}
          />
          <Input
            label="Your name"
            placeholder="Owner name"
            leftIcon={<UserRound className="h-4 w-4" />}
            error={errors.name?.message}
            {...register('name')}
          />
        </div>
        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          placeholder="you@yourshop.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Mobile number"
            inputMode="numeric"
            maxLength={10}
            placeholder="9876543210"
            leftIcon={<Phone className="h-4 w-4" />}
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input
            label="GSTIN (optional)"
            placeholder="27AABCP9921H1Z9"
            maxLength={15}
            error={errors.gstin?.message}
            {...register('gstin')}
          />
        </div>
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Create a strong password"
          leftIcon={<LockKeyhole className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="rounded-full p-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex flex-wrap gap-3">
          {checks.map((check) => (
            <span
              key={check.label}
              className={`font-label text-label-sm ${check.valid ? 'text-success dark:text-emerald-400' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
            >
              ● {check.label}
            </span>
          ))}
        </div>
        <Input
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat your password"
          leftIcon={<LockKeyhole className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          By creating an account, you agree to keep your credentials secure and use this workspace for authorised business activity.
        </p>
        <Button type="submit" size="lg" loading={mutation.isPending} className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
          Create my workspace
        </Button>
      </form>
      <p className="text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Already registered?{' '}
        <Link href="/login" className="font-label font-semibold text-light-primary dark:text-dark-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
