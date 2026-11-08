import { UserRole } from '@poozari/shared';
import { Redirect } from 'expo-router';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (user?.role === UserRole.PANDIT) return <Redirect href="/pandit" />;
  return <Redirect href="/(tabs)" />;
}
