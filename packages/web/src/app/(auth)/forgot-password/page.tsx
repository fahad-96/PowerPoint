'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, Mail } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { Alert, Button, Input } from '@/components/ui';
import { authService } from '@/lib/services';
import { getErrorMessage } from '@/lib/errors';

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: authService.requestPasswordReset });
  return (
    <>
      {mutation.data && (
        <Alert variant="success" title="Request processed">
          {mutation.data.message} Check your inbox and spam folder; delivery can take a few minutes. If no message arrives, contact your administrator.
        </Alert>
      )}
      {mutation.error && <Alert variant="danger">{getErrorMessage(mutation.error, 'Could not start password recovery.')}</Alert>}
      {!mutation.data && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(email);
          }}
        >
          <p className="font-body text-body-sm leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Enter the email address on your account. If recovery email is configured, we’ll send a one-time link that expires in 15 minutes.
          </p>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            required
            maxLength={200}
            className="rounded-full"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="owner@powerpoint.local"
            leftIcon={<Mail className="h-4 w-4" />}
          />
          <Button type="submit" size="lg" loading={mutation.isPending} className="w-full">
            Send recovery link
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

export default function ForgotPasswordPage() {
  return (
    <AuthShell mode="recovery">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
