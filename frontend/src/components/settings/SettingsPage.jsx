'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CircleHelp,
  Clock3,
  Info,
  Languages,
  LoaderCircle,
  Mail,
  Palette,
  Radio,
  UserRound
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { createClient } from '../../lib/supabase/client';
import { isAuthSessionMissingError } from '../../lib/supabase/authSession';

function formatAddedDate(timestamp) {
  if (!timestamp) return 'Tanggal pendaftaran tidak tersedia';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Tanggal pendaftaran tidak tersedia';
  return `Terdaftar ${date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })}`;
}

async function fetchRegisteredDevices(signal) {
  const supabase = createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (isAuthSessionMissingError(authError) || (!authError && !user)) {
    throw new Error('Sesi login tidak valid. Silakan masuk kembali.');
  }
  if (authError) throw authError;

  let query = supabase
    .from('devices')
    .select('device_id, name, created_at')
    .order('created_at', { ascending: false });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function fetchAccountProfile() {
  const { data: { user }, error } = await createClient().auth.getUser();
  if (isAuthSessionMissingError(error) || (!error && !user)) {
    throw new Error('Sesi login tidak valid. Silakan masuk kembali.');
  }
  if (error) throw error;

  return {
    name: user.user_metadata?.name || '',
    email: user.email || ''
  };
}

export default function SettingsPage() {
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPairingGuide, setShowPairingGuide] = useState(false);

  const loadDevices = useCallback(async (signal) => {
    setLoading(true);
    setError('');

    try {
      const data = await fetchRegisteredDevices(signal);
      if (!signal?.aborted) setDevices(data);
    } catch (loadError) {
      if (!signal?.aborted) {
        setError(loadError instanceof Error ? loadError.message : 'Daftar perangkat gagal dimuat.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchRegisteredDevices(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setDevices(data);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Daftar perangkat gagal dimuat.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    fetchAccountProfile()
      .then((accountProfile) => {
        if (active) setProfile(accountProfile);
      })
      .catch((loadError) => {
        if (active) {
          setProfileError(loadError instanceof Error ? loadError.message : 'Profil akun gagal dimuat.');
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-shell">
      <header className="page-heading">
        <p className="eyebrow">PREFERENSI APLIKASI</p>
        <h1>Pengaturan</h1>
        <p className="subtitle">Temukan dan kelola pengaturan akun, tampilan, dan perangkat Anda.</p>
      </header>

      <section className="settings-section" id="settings-account" aria-labelledby="settings-account-title">
        <div className="settings-section-heading">
          <h2 id="settings-account-title">Akun</h2>
          <p>Informasi profil dan alamat email untuk akun yang sedang digunakan.</p>
        </div>
        <Card className="settings-card gap-0">
          <CardHeader className="settings-card-header">
            <span className="settings-icon"><UserRound size={21} aria-hidden="true" /></span>
            <div>
              <CardTitle>Profil akun</CardTitle>
              <p className="history-description">Informasi akun yang sedang digunakan.</p>
            </div>
            <Badge variant="outline">Akun</Badge>
          </CardHeader>
          <CardContent className="settings-account-content">
            {profileError ? (
              <div className="settings-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{profileError}</span>
              </div>
            ) : profileLoading ? (
              <div className="settings-state" role="status" aria-live="polite">
                <LoaderCircle className="animate-spin" size={22} aria-hidden="true" />
                <span>Memuat profil...</span>
              </div>
            ) : (
              <div className="settings-profile-fields">
                <label>
                  Nama
                  <span className="settings-input-wrap">
                    <UserRound size={16} aria-hidden="true" />
                    <input
                      type="text"
                      value={profile.name || 'Nama belum diatur'}
                      readOnly
                      aria-label="Nama akun"
                    />
                  </span>
                </label>
                <label>
                  Email
                  <span className="settings-input-wrap">
                    <Mail size={16} aria-hidden="true" />
                    <input
                      type="email"
                      value={profile.email}
                      readOnly
                      aria-label="Email akun"
                    />
                  </span>
                </label>
                <p className="settings-field-note">
                  Informasi ini berasal dari akun autentikasi Anda. Perubahan profil belum tersedia di sini.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="settings-section" id="settings-preferences" aria-labelledby="settings-preferences-title">
        <div className="settings-section-heading">
          <h2 id="settings-preferences-title">Preferensi</h2>
          <p>Pengaturan bahasa, tema, dan format waktu yang digunakan aplikasi.</p>
        </div>
        <Card className="settings-card gap-0">
          <CardHeader className="settings-card-header">
            <span className="settings-icon"><Palette size={21} aria-hidden="true" /></span>
            <div>
              <CardTitle>Preferensi tampilan</CardTitle>
              <p className="history-description">Nilai berikut adalah pengaturan bawaan aplikasi.</p>
            </div>
            <Badge variant="outline">Default</Badge>
          </CardHeader>
          <CardContent className="settings-preferences-content">
            <div className="settings-preference-row">
              <span>
                <strong>Bahasa</strong>
                <small>Bahasa antarmuka aplikasi</small>
              </span>
              <span className="settings-preference-value"><Languages size={15} aria-hidden="true" /> Indonesia</span>
            </div>
            <div className="settings-preference-row">
              <span>
                <strong>Tema</strong>
                <small>Warna antarmuka</small>
              </span>
              <span className="settings-preference-value">Terang</span>
            </div>
            <div className="settings-preference-row">
              <span>
                <strong>Format waktu</strong>
                <small>Waktu ditampilkan dalam format 24 jam</small>
              </span>
              <span className="settings-preference-value"><Clock3 size={15} aria-hidden="true" /> 24 jam</span>
            </div>
            <p className="settings-field-note">
              Preferensi tampilan saat ini menggunakan pengaturan bawaan aplikasi dan belum dapat diubah.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="settings-section" id="settings-devices" aria-labelledby="settings-devices-title">
        <div className="settings-section-heading">
          <h2 id="settings-devices-title">Perangkat</h2>
          <p>Periksa perangkat yang terdaftar atau lihat panduan untuk menghubungkan perangkat baru.</p>
        </div>
        <div className="settings-layout">
          <Card className="settings-card gap-0">
            <CardHeader className="settings-card-header">
              <span className="settings-icon"><Bike size={21} aria-hidden="true" /></span>
              <div>
                <CardTitle>Perangkat terdaftar</CardTitle>
                <p className="history-description">Perangkat yang datanya dapat diterima oleh akun ini.</p>
              </div>
              {!loading && !error && (
                <Badge variant="outline">{devices.length} perangkat</Badge>
              )}
            </CardHeader>
            <CardContent className="settings-device-content">
              {error && (
                <div className="settings-error" role="alert">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{error}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => loadDevices()}
                    disabled={loading}
                  >
                    Coba lagi
                  </Button>
                </div>
              )}

              {loading ? (
                <div className="settings-state" role="status" aria-live="polite">
                  <LoaderCircle className="animate-spin" size={22} aria-hidden="true" />
                  <span>Memuat perangkat...</span>
                </div>
              ) : !error && devices.length === 0 ? (
                <div className="settings-state">
                  <span className="settings-empty-icon"><Radio size={24} aria-hidden="true" /></span>
                  <strong>Belum ada perangkat terdaftar</strong>
                  <span>Perangkat yang didaftarkan ke akun Anda akan muncul di sini.</span>
                </div>
              ) : !error ? (
                <ul className="settings-device-list" aria-label="Daftar perangkat terdaftar">
                  {devices.map((device) => (
                    <li className="settings-device-item" key={device.device_id}>
                      <span className="settings-device-avatar">
                        <Bike size={19} aria-hidden="true" />
                      </span>
                      <span className="settings-device-details">
                        <strong>{device.name?.trim() || 'Perangkat Health Bike'}</strong>
                        <span>ID perangkat: <code>{device.device_id}</code></span>
                        <span>{formatAddedDate(device.created_at)}</span>
                      </span>
                      <Badge variant="outline">Terdaftar</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
          </Card>

          <Card className="settings-card settings-pairing-card gap-0">
            <CardHeader className="settings-card-header">
              <span className="settings-icon"><Radio size={21} aria-hidden="true" /></span>
              <div>
                <CardTitle>Hubungkan perangkat</CardTitle>
                <p className="history-description">Pairing perangkat baru ke akun Anda.</p>
              </div>
              <Badge variant="outline">Segera tersedia</Badge>
            </CardHeader>
            <CardContent className="settings-pairing-content">
              <p className="settings-message">
                Hubungkan perangkat agar pembacaan sensor tersimpan dan tampil di dashboard serta riwayat.
              </p>
              <Button
                type="button"
                variant="outline"
                aria-expanded={showPairingGuide}
                onClick={() => setShowPairingGuide((visible) => !visible)}
              >
                <CircleHelp size={16} aria-hidden="true" />
                {showPairingGuide ? 'Tutup panduan' : 'Lihat panduan'}
              </Button>
              {showPairingGuide && (
                <div className="settings-pairing-guide">
                  <strong>Yang diperlukan untuk pairing</strong>
                  <ol>
                    <li>Pastikan perangkat sensor sudah dikonfigurasi untuk mengirim data ke layanan Health Bike.</li>
                    <li>Siapkan ID perangkat yang tertera pada perangkat atau konfigurasi firmware.</li>
                    <li>Perangkat harus didaftarkan ke akun sebelum data sensor dapat diterima.</li>
                  </ol>
                  <p>
                    Pendaftaran langsung dari website belum tersedia. Belum ada perangkat yang dihubungkan
                    hanya dengan membuka atau melihat panduan ini.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="settings-security-note">
        <Info size={16} aria-hidden="true" />
        <p>
          Daftar di atas menampilkan perangkat yang sudah terdaftar untuk akun Anda. Status online
          akan ditampilkan setelah sistem menyediakan informasi koneksi perangkat.
        </p>
      </div>
    </div>
  );
}
