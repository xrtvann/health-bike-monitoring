import SettingsPage from '../../components/settings/SettingsPage';
import { requireAuth } from '../../lib/serverAuth';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireAuth();
  return <SettingsPage />;
}
