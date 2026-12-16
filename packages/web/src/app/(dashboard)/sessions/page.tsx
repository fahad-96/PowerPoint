'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Clock3, LocateFixed, LogOut, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { PageHeader, QueryError } from '@/components/shared';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import { authService } from '@/lib/services';
import { formatDateTime } from '@/lib/utils';
import { useStore } from '@/lib/store';
import { getErrorMessage } from '@/lib/errors';

export default function SessionsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { notify, logout } = useStore();
  const query = useQuery({ queryKey: ['auth', 'sessions'], queryFn: authService.sessions });
  const revokeOne = useMutation({
    mutationFn: (id: string) => authService.revokeSession(id),
    onSuccess: async (_result, id) => {
      const session = query.data?.find((entry) => entry.id === id);
      if (session?.isCurrent) { logout(); router.replace('/login?session=expired'); return; }
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      notify({ title: 'Device signed out', message: 'That session can no longer access this account.', type: 'success' });
    },
    onError: (error) => notify({ title: 'Could not revoke session', message: getErrorMessage(error), type: 'error' }),
  });
  const revokeAll = useMutation({
    mutationFn: authService.revokeAllSessions,
    onSuccess: () => { logout(); router.replace('/login?session=expired'); },
    onError: (error) => notify({ title: 'Could not sign out devices', message: getErrorMessage(error), type: 'error' }),
  });
  const shareLocation = useMutation({
    mutationFn: (location: { latitude: number; longitude: number; accuracy?: number }) => authService.shareSessionLocation(location),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] }); notify({ title: 'Device location saved', message: 'Your browser location is attached to this active session.', type: 'success' }); },
    onError: (error) => notify({ title: 'Could not save device location', message: getErrorMessage(error), type: 'error' }),
  });
  const requestLocation = () => {
    if (!navigator.geolocation) { notify({ title: 'Location unavailable', message: 'This browser does not provide location access.', type: 'warning' }); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => shareLocation.mutate({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }), (error) => notify({ title: error.code === error.PERMISSION_DENIED ? 'Location permission denied' : 'Could not read device location', message: error.message || 'Allow location access in your browser settings and try again.', type: 'warning' }), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  return <>
    <PageHeader eyebrow="Account security" title="Active devices" description="Review and sign out browser and mobile sessions for this account." actions={<Button variant="danger" onClick={() => revokeAll.mutate()} loading={revokeAll.isPending} leftIcon={<LogOut className="h-4 w-4" />}>Sign out all devices</Button>} />
    <Card className="mb-5 flex gap-3 p-4 text-xs leading-5 text-light-on-surface-variant dark:text-dark-on-surface-variant"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" /><p>Session secrets are stored only as hashes on the server. Browser authentication uses an HttpOnly cookie and CSRF protection. Revoking a device takes effect on its next API request. This browser shares precise location only after you press the button below and approve the browser permission.</p></Card>
    {query.error ? <Card><QueryError error={query.error} onRetry={() => void query.refetch()} /></Card> : query.data?.length ? <div className="space-y-3">{query.data.map((session) => { const zone = session.deviceName?.match(/ · (.+) time zone$/)?.[1]; const hasLocation = typeof session.locationLatitude === 'number' && typeof session.locationLongitude === 'number'; return <Card key={session.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"><span className="rounded-xl bg-light-primary/10 dark:bg-dark-primary/15 p-3 text-light-primary dark:text-dark-primary"><MonitorSmartphone className="h-5 w-5" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{session.deviceName?.replace(/ · .+ time zone$/, '') || 'Unknown device'}</p>{session.isCurrent && <Badge variant="success" dot>Current device</Badge>}</div>{hasLocation ? <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Device location · {session.locationLatitude!.toFixed(5)}, {session.locationLongitude!.toFixed(5)}{session.locationAccuracy ? ` · ±${Math.round(session.locationAccuracy)} m` : ''}{session.locationUpdatedAt ? ` · updated ${formatDateTime(session.locationUpdatedAt)}` : ''}</p> : <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{zone ? `Time zone · ${zone}` : 'Precise location not shared'}</p>}<p className="mt-1 truncate text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{session.userAgent || 'Browser details unavailable'}</p><p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>Signed in {formatDateTime(session.createdAt)}</span><span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />Last active {formatDateTime(session.lastUsedAt || session.createdAt)}</span><span>Expires {formatDateTime(session.expiresAt)}</span></p></div><div className="flex flex-wrap gap-2">{session.isCurrent && <Button size="sm" variant="outline" onClick={requestLocation} loading={shareLocation.isPending} leftIcon={<LocateFixed className="h-3.5 w-3.5" />}>{hasLocation ? 'Refresh location' : 'Share location'}</Button>}<Button size="sm" variant="outline" onClick={() => revokeOne.mutate(session.id)} loading={revokeOne.isPending && revokeOne.variables === session.id} leftIcon={<LogOut className="h-3.5 w-3.5" />}>Sign out</Button></div></Card>; })}</div> : <Card><EmptyState icon={<MonitorSmartphone className="h-6 w-6" />} title="No active devices found" description="Your signed-in browser or mobile app will appear here." /></Card>}
  </>;
}
