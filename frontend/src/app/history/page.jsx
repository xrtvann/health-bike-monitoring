import HistoryPage from '../../components/history/HistoryPage';
import { requireAuth } from '../../lib/serverAuth';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireAuth();
  return <HistoryPage />;
}
