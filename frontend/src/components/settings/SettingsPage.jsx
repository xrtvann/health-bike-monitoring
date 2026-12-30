import { Settings } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

export default function SettingsPage() {
  return (
    <div className="page-shell">
      <header className="page-heading">
        <p className="eyebrow">PREFERENSI APLIKASI</p>
        <h1>Pengaturan</h1>
        <p className="subtitle">Informasi konfigurasi Health Bike Monitoring.</p>
      </header>

      <Card className="settings-card gap-0">
        <CardHeader className="settings-card-header">
          <span className="settings-icon"><Settings size={21} aria-hidden="true" /></span>
          <div>
            <CardTitle>Pengaturan aplikasi</CardTitle>
            <p className="history-description">Pengelolaan preferensi melalui aplikasi belum tersedia.</p>
          </div>
          <Badge variant="outline">Informasi</Badge>
        </CardHeader>
        <CardContent>
          <p className="settings-message">
            Autentikasi dan data akun dikelola Supabase. Kunci rahasia hanya disimpan di lingkungan
            server dan tidak ditampilkan di aplikasi.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
