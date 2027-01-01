import Dashboard from '../../components/dashboard/Dashboard';
import { requireAuth } from '../../lib/serverAuth';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  await requireAuth();
  return <Dashboard />;
}
