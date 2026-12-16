'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, Button, Input } from '@/components/ui';
import { authService } from '@/lib/services';
import { getErrorMessage } from '@/lib/errors';

function ResetPasswordForm() {
  const token = useSearchParams().get('token') || '';
  useEffect(() => {
    if (token) window.history.replaceState(null, '', '/reset-password');
  }, [token]);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [validationError, setValidationError] = useState('');
  const mutation = useMutation({ mutationFn: authService.resetPassword });
  return (
    <>
      {mutation.data && (
        <Alert variant="success" title="Password updated">
          {mutation.data.message}
        </Alert>
      )}
      {!mutation.data && mutation.error && (
        <Alert variant="danger">{getErrorMessage(mutation.error, 'This recovery link is invalid or expired.')}</Alert>
      )}
      {!token && (
        <Alert variant="warning" title="Recovery link missing">
          Open the full link from your email, or request a new one.
        </Alert>
      )}
      {!mutation.data && token && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (password !== confirmation) {
              setValidationError('The passwords do not match.');
              return;
            }
            if (
              !/[a-z]/.test(password) ||
              !/[A-Z]/.test(password) ||
              !/[0-9]/.test(password) ||
              password.length < 8 ||
              password.length > 128
            ) {
              setValidationError('Use 8–128 characters with a lowercase letter, uppercase letter, and number.');
              return;
            }
            setValidationError('');
            mutation.mutate({ token, newPassword: password });
          }}
        >
          <p className="font-body text-body-sm leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Choose a new password. It must be at least 8 characters and include uppercase, lowercase, and a number.
          </p>
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            required
            maxLength={128}
            className="rounded-full"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            leftIcon={<LockKeyhole className="h-4 w-4" />}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            required
            maxLength={128}
            className="rounded-full"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            leftIcon={<LockKeyhole className="h-4 w-4" />}
          />
          {validationError && <Alert variant="warning">{validationError}</Alert>}
          <Button type="submit" size="lg" loading={mutation.isPending} className="w-full">
            Set new password
          </Button>
        </form>
      )}
      <Link
        href="/login"
        className="mt-2 flex items-center justify-center gap-2 font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to sign in
      </Link>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell mode="recovery">
      <Suspense
        fallback={
          <div className="py-12 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Loading recovery link…
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
