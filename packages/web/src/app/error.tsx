'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { reportError } from '@/lib/errors';
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error, 'Route boundary'), [error]);
  return <main className="flex min-h-screen items-center justify-center p-6"><div className="surface w-full max-w-md rounded-2xl p-8 text-center"><AlertTriangle className="mx-auto h-9 w-9 text-amber-500" /><h1 className="display-title mt-5 text-3xl">Circuit interrupted</h1><p className="mt-3 text-sm leading-6 text-[var(--muted)]">This screen hit an unexpected error. Your saved business data is safe.</p><Button className="mt-6" onClick={reset} leftIcon={<RefreshCw className="h-4 w-4" />}>Reload screen</Button></div></main>;
}
