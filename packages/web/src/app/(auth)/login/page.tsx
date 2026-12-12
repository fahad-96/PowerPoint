'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound, Zap } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, Button, Input } from '@/components/ui';
import { authService } from '@/lib/services';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address'), password: z.string().min(6, 'Password must be at least 6 characters') });
type FormData = z.infer<typeof schema>;
const demos = [
  { role: 'Owner', email: 'owner@powerpoint.local', password: 'Demo@123', icon: ShieldCheck },
  { role: 'Manager', email: 'manager@powerpoint.local', password: 'Demo@123', icon: Zap },
  { role: 'Sales staff', email: 'staff@powerpoint.local', password: 'Demo@123', icon: UserRound },
  { role: 'Accountant', email: 'accountant@powerpoint.local', password: 'Demo@123', icon: LockKeyhole },
];
function LoginForm() {
  const router = useRouter(), searchParams = useSearchParams(); const setAuth = useStore((state) => state.setAuth); const token = useStore((state) => state.token);
  const [showPassword, setShowPassword] = useState(false); const [rememberMe, setRememberMe] = useState(true); const expired = searchParams.get('session') === 'expired';
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  useEffect(() => { if (token && !expired) router.replace('/dashboard'); }, [token, expired, router]);
  const mutation = useMutation({ mutationFn: authService.login, onSuccess: (data) => { setAuth(data.token, data.user, data.shop); const requested = searchParams.get('redirect'); const destination = requested?.startsWith('/') && !requested.startsWith('//') ? requested : '/dashboard'; router.replace(destination); } });
  const submit = (values: FormData) => mutation.mutate({ ...values, rememberMe });
  return <><div className="space-y-4">{expired && <Alert variant="warning" title="Session expired">Please sign in again. We’ll return you to the page you were viewing.</Alert>}{mutation.error && <Alert variant="danger">{getErrorMessage(mutation.error, 'Invalid email or password.')}</Alert>}<form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate><Input label="Email address" type="email" autoComplete="email" placeholder="you@yourshop.com" leftIcon={<Mail className="h-4 w-4" />} error={errors.email?.message} {...register('email')} /><Input label="Password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" leftIcon={<LockKeyhole className="h-4 w-4" />} rightElement={<button type="button" className="p-1.5 text-[#aaa28f] hover:text-gold" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>} error={errors.password?.message} {...register('password')} /><div className="flex items-center justify-between text-xs"><label className="flex items-center gap-2 text-[#aaa28f]"><input type="checkbox" className="accent-[#e8c34d]" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />Keep me signed in</label><Link href="/forgot-password" className="font-semibold text-gold hover:underline">Forgot password?</Link></div><Button type="submit" size="lg" loading={mutation.isPending} className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>Sign in to dashboard</Button></form></div>
    <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-gold/10" /><span className="text-[9px] font-bold uppercase tracking-widest text-[#746f63]">Demo access</span><span className="h-px flex-1 bg-gold/10" /></div><div className="grid grid-cols-2 gap-2">{demos.map(({ role, email, password, icon: Icon }) => <button key={email} type="button" onClick={() => { setValue('email', email); setValue('password', password); }} className="group rounded-xl border border-gold/10 bg-[#1b1812] p-3 text-left transition hover:border-gold/35 hover:bg-gold/5"><Icon className="h-4 w-4 text-gold" /><p className="mt-2 text-[11px] font-semibold">{role}</p><p className="mt-1 text-[9px] text-[#746f63] group-hover:text-[#aaa28f]">Click to autofill</p></button>)}</div><p className="mt-6 text-center text-xs text-[#aaa28f]">New to Power Point Electricals? <Link href="/register" className="font-semibold text-gold hover:underline">Create your shop</Link></p></>;
}
export default function LoginPage() { return <AuthShell mode="login"><Suspense fallback={<div className="py-20 text-center text-xs text-[#aaa28f]"><Zap className="mx-auto animate-pulse text-gold" /></div>}><LoginForm /></Suspense></AuthShell>; }
