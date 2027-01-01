'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CalendarDays,
  CircleHelp,
  Info,
  KeyRound,
  Languages,
  LoaderCircle,
  Mail,
  Palette,
  Pencil,
  Radio,
  Save,
  ShieldCheck,
  UserRound
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { usePreferences } from '../preferences/PreferencesProvider';
import { createClient } from '../../lib/supabase/client';
import { isValidBirthDate } from '../../lib/supabase/birthDateValidation';
import { isAuthSessionMissingError } from '../../lib/supabase/authSession';
import { getAuthErrorMessage } from '../../lib/supabase/authErrorMessage';
import { normalizeEmail } from '../../lib/supabase/normalizeEmail';
import { isValidProfileName, normalizeProfileName } from '../../lib/supabase/profileValidation';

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

function formatBirthDate(value) {
  if (!value) return 'Belum diatur';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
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

async function getCurrentUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (isAuthSessionMissingError(error) || (!error && !user)) {
    throw new Error('Sesi login tidak valid. Silakan masuk kembali.');
  }
  if (error) throw error;
  return user;
}

async function reauthenticateUser(supabase, password) {
  const user = await getCurrentUser(supabase);
  if (!user.email) throw new Error('Akun ini tidak memiliki email untuk verifikasi ulang.');

  const { error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password
  });
  if (error) throw error;
}

async function fetchAccountProfile() {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  const { data: account, error } = await supabase
    .from('profiles')
    .select('name, birth_date')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw error;

  return {
    name: account?.name || user.user_metadata?.name || '',
    birthDate: account?.birth_date || '',
    email: user.email || ''
  };
}

function getProfileUpdateError(error) {
  if (isAuthSessionMissingError(error) || error?.message === 'Sesi login tidak valid. Silakan masuk kembali.') {
    return 'Sesi login tidak valid. Silakan masuk kembali.';
  }
  const message = typeof error?.message === 'string' ? error.message.toLowerCase() : '';
  if (message.includes('tanggal lahir') || message.includes('usia')) {
    return 'Tanggal lahir harus valid dan usia minimal 1 tahun.';
  }
  if (message.includes('nama')) {
    return 'Nama wajib diisi dan maksimal 100 karakter.';
  }
  return 'Profil gagal diperbarui. Periksa data Anda dan coba lagi.';
}

function getSensitiveChangeError(error, fallback) {
  if (isAuthSessionMissingError(error) || error?.message === 'Sesi login tidak valid. Silakan masuk kembali.') {
    return 'Sesi login tidak valid. Silakan masuk kembali.';
  }
  const message = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  if (/invalid_credentials|invalid login credentials/.test(message)) {
    return 'Kata sandi saat ini belum benar.';
  }
  const mappedMessage = getAuthErrorMessage(error, true);
  if (mappedMessage !== 'Akun belum berhasil dibuat. Silakan coba lagi.') {
    return mappedMessage;
  }
  return fallback;
}

const settingsTabs = [
  { id: 'account', label: 'Akun' },
  { id: 'preferences', label: 'Preferensi' },
  { id: 'devices', label: 'Perangkat' }
];

export default function SettingsPage() {
  const {
    theme,
    themeError,
    timeFormat,
    timeFormatLoading,
    timeFormatLoadError,
    timeFormatSaveError,
    timeFormatSaveNotice,
    timeFormatSaving,
    updateTheme,
    updateTimeFormat,
    reloadTimeFormat
  } = usePreferences();
  const [activeSettingsTab, setActiveSettingsTab] = useState('account');
  const [themeNotice, setThemeNotice] = useState('');
  const settingsTabRefs = useRef({});
  const [profile, setProfile] = useState(null);
  const [profileDraft, setProfileDraft] = useState(null);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPairingGuide, setShowPairingGuide] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveNotice, setProfileSaveNotice] = useState('');
  const [birthDateConfirmationPending, setBirthDateConfirmationPending] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailNotice, setEmailNotice] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');

  function handleSettingsTabKeyDown(event, currentIndex) {
    let nextIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % settingsTabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + settingsTabs.length) % settingsTabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = settingsTabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextTab = settingsTabs[nextIndex];
    setActiveSettingsTab(nextTab.id);
    settingsTabRefs.current[nextTab.id]?.focus();
  }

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

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileSaveError('');
    setProfileSaveNotice('');

    if (!profile || !profileDraft) return;

    const name = normalizeProfileName(profileDraft.name);
    const birthDate = profileDraft.birthDate;
    if (!isValidProfileName(name)) {
      setProfileSaveError('Nama wajib diisi dan maksimal 100 karakter.');
      return;
    }
    if (!isValidBirthDate(birthDate)) {
      setProfileSaveError('Tanggal lahir harus valid dan usia minimal 1 tahun.');
      return;
    }
    if (birthDate !== profile.birthDate && !birthDateConfirmationPending) {
      setBirthDateConfirmationPending(true);
      return;
    }

    setBirthDateConfirmationPending(false);
    setProfileSaving(true);
    try {
      const supabase = createClient();
      const user = await getCurrentUser(supabase);
      const { data, error: updateError } = await supabase
        .from('profiles')
        .update({ name, birth_date: birthDate })
        .eq('id', user.id)
        .select('name, birth_date')
        .single();
      if (updateError) throw updateError;

      const updatedProfile = {
        ...profile,
        name: data.name,
        birthDate: data.birth_date
      };
      setProfile(updatedProfile);
      setProfileDraft(null);
      setProfileEditing(false);
      setProfileSaveNotice('Informasi profil berhasil diperbarui.');
    } catch (saveError) {
      setProfileSaveError(getProfileUpdateError(saveError));
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleEmailSubmit(event) {
    event.preventDefault();
    setEmailError('');
    setEmailNotice('');
    const form = event.currentTarget;
    const formData = new FormData(form);
    const email = normalizeEmail(formData.get('newEmail'));
    const currentPassword = formData.get('currentPassword');
    if (!email || email.length > 254) {
      setEmailError('Masukkan alamat email yang valid (maksimal 254 karakter).');
      return;
    }
    if (email === normalizeEmail(profile?.email)) {
      setEmailError('Alamat email baru harus berbeda dari email saat ini.');
      return;
    }
    if (typeof currentPassword !== 'string' || !currentPassword) {
      setEmailError('Masukkan kata sandi saat ini untuk memverifikasi perubahan.');
      return;
    }

    setEmailSaving(true);
    try {
      const supabase = createClient();
      await reauthenticateUser(supabase, currentPassword);
      const { error: updateError } = await supabase.auth.updateUser(
        { email },
        { emailRedirectTo: new URL('/dashboard', window.location.origin).toString() }
      );
      if (updateError) throw updateError;

      form.reset();
      setEmailNotice('Permintaan perubahan email diterima. Ikuti instruksi konfirmasi dari Supabase untuk menyelesaikan perubahan.');
    } catch (updateError) {
      setEmailError(getSensitiveChangeError(updateError, 'Email gagal diperbarui. Coba lagi.'));
    } finally {
      setEmailSaving(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');
    setPasswordNotice('');
    const form = event.currentTarget;
    const formData = new FormData(form);
    const currentPassword = formData.get('currentPassword');
    const newPassword = formData.get('newPassword');
    const confirmPassword = formData.get('confirmPassword');
    if (typeof currentPassword !== 'string' || !currentPassword) {
      setPasswordError('Masukkan kata sandi saat ini untuk memverifikasi perubahan.');
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError('Kata sandi baru harus terdiri dari 8 hingga 128 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi baru belum sama.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      return;
    }

    setPasswordSaving(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
        current_password: currentPassword
      });
      if (updateError) throw updateError;

      form.reset();
      setPasswordNotice('Kata sandi berhasil diperbarui.');
    } catch (updateError) {
      setPasswordError(getSensitiveChangeError(updateError, 'Kata sandi gagal diperbarui. Coba lagi.'));
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="page-shell">
      <header className="page-heading">
        <p className="eyebrow">PREFERENSI APLIKASI</p>
        <h1>Pengaturan</h1>
        <p className="subtitle">Temukan dan kelola pengaturan akun, tampilan, dan perangkat Anda.</p>
      </header>

      <div className="settings-tabs" role="tablist" aria-label="Kategori pengaturan">
        {settingsTabs.map((tab, index) => (
          <button
            className="settings-tab"
            id={`settings-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeSettingsTab === tab.id}
            aria-controls={`settings-${tab.id}`}
            tabIndex={activeSettingsTab === tab.id ? 0 : -1}
            key={tab.id}
            ref={(element) => {
              settingsTabRefs.current[tab.id] = element;
            }}
            onClick={() => setActiveSettingsTab(tab.id)}
            onKeyDown={(event) => handleSettingsTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section
        className="settings-section"
        id="settings-account"
        role="tabpanel"
        aria-labelledby="settings-tab-account"
        tabIndex={0}
        hidden={activeSettingsTab !== 'account'}
      >
        <div className="settings-section-heading">
          <h2 id="settings-account-title">Akun</h2>
          <p>Kelola informasi profil dan cara Anda mengakses akun.</p>
        </div>
        <div className="settings-account-groups">
          <Card className="settings-card settings-account-card gap-0">
          <CardHeader className="settings-card-header">
            <span className="settings-icon"><UserRound size={21} aria-hidden="true" /></span>
            <div>
              <CardTitle>Informasi profil</CardTitle>
              <p className="history-description">Nama dan tanggal lahir yang terhubung ke akun Anda.</p>
            </div>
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
            ) : !profileEditing ? (
              <>
                <dl className="settings-profile-summary">
                  <div className="settings-profile-summary-row">
                    <dt>Nama</dt>
                    <dd>{profile.name || 'Belum diatur'}</dd>
                  </div>
                  <div className="settings-profile-summary-row">
                    <dt>Tanggal lahir</dt>
                    <dd>{formatBirthDate(profile.birthDate)}</dd>
                  </div>
                </dl>
                {profileSaveError && (
                  <p className="settings-form-error" role="alert">{profileSaveError}</p>
                )}
                {profileSaveNotice && (
                  <p className="settings-form-notice" role="status">{profileSaveNotice}</p>
                )}
                <Button
                  type="button"
                  onClick={() => {
                    setProfileDraft({ name: profile.name, birthDate: profile.birthDate });
                    setProfileSaveError('');
                    setProfileSaveNotice('');
                    setProfileEditing(true);
                  }}
                >
                  <Pencil size={16} aria-hidden="true" />
                  Edit informasi
                </Button>
              </>
            ) : (
              <form className="settings-profile-fields" onSubmit={handleProfileSubmit}>
                <label htmlFor="settings-profile-name">
                  Nama
                  <span className="settings-input-wrap">
                    <UserRound size={16} aria-hidden="true" />
                    <input
                      id="settings-profile-name"
                      name="name"
                      type="text"
                      maxLength={100}
                      autoComplete="name"
                      required
                      disabled={profileSaving}
                      value={profileDraft.name}
                      onChange={(event) => setProfileDraft((currentDraft) => ({
                        ...currentDraft,
                        name: event.target.value
                      }))}
                    />
                  </span>
                </label>
                <label htmlFor="settings-profile-birth-date">
                  Tanggal lahir
                  <span className="settings-input-wrap">
                    <CalendarDays size={16} aria-hidden="true" />
                    <input
                      id="settings-profile-birth-date"
                      name="birthDate"
                      type="date"
                      value={profileDraft.birthDate}
                      autoComplete="bday"
                      required
                      disabled={profileSaving}
                      onChange={(event) => {
                        setBirthDateConfirmationPending(false);
                        setProfileDraft((currentDraft) => ({
                          ...currentDraft,
                          birthDate: event.target.value
                        }));
                      }}
                    />
                  </span>
                </label>
                <p className="settings-field-note">
                  Tanggal lahir digunakan untuk menghitung ambang BPM perangkat.
                </p>
                {profileSaveError && (
                  <p className="settings-form-error" role="alert">{profileSaveError}</p>
                )}
                {profileSaveNotice && (
                  <p className="settings-form-notice" role="status">{profileSaveNotice}</p>
                )}
                {birthDateConfirmationPending && (
                  <div className="settings-profile-confirmation" role="alert">
                    <p>
                      Tanggal lahir baru akan mengubah perhitungan ambang BPM perangkat. Pastikan tanggal tersebut benar sebelum menyimpan.
                    </p>
                  </div>
                )}
                <div className="settings-profile-actions">
                  <Button type="submit" disabled={profileSaving}>
                    {profileSaving
                      ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" />
                      : <Save size={16} aria-hidden="true" />}
                    {profileSaving
                      ? 'Menyimpan...'
                      : birthDateConfirmationPending ? 'Konfirmasi dan simpan' : 'Simpan profil'}
                  </Button>
                  {birthDateConfirmationPending ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={profileSaving}
                      onClick={() => setBirthDateConfirmationPending(false)}
                    >
                      Kembali mengedit
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={profileSaving}
                      onClick={() => {
                        setProfileDraft(null);
                        setProfileEditing(false);
                        setProfileSaveError('');
                        setBirthDateConfirmationPending(false);
                      }}
                    >
                      Batal
                    </Button>
                  )}
                </div>
              </form>
            )}
          </CardContent>
          </Card>

          <div className="settings-account-access">
            <div className="settings-account-group-heading">
              <h3>Akses &amp; keamanan</h3>
              <p>Kelola email masuk dan kata sandi secara terpisah.</p>
            </div>
            <div className="settings-credential-grid">
              <Card className="settings-card settings-account-card gap-0">
                <CardHeader className="settings-card-header">
                  <span className="settings-icon"><Mail size={21} aria-hidden="true" /></span>
                  <div>
                    <CardTitle>Alamat email</CardTitle>
                    <p className="history-description">Perubahan email perlu dikonfirmasi.</p>
                  </div>
                </CardHeader>
                <CardContent className="settings-account-content">
                  <div className="settings-account-current-email">
                    <span>Email saat ini</span>
                    <strong>
                      {profile?.email || (profileLoading ? 'Memuat email...' : 'Tidak tersedia')}
                    </strong>
                  </div>
            <form className="settings-profile-fields" onSubmit={handleEmailSubmit}>
              <label htmlFor="settings-new-email">
                Email baru
                <span className="settings-input-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input
                    id="settings-new-email"
                    name="newEmail"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                  />
                </span>
              </label>
              <label htmlFor="settings-email-current-password">
                Kata sandi saat ini
                <span className="settings-input-wrap">
                  <KeyRound size={16} aria-hidden="true" />
                  <input
                    id="settings-email-current-password"
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                </span>
              </label>
              {emailError && <p className="settings-form-error" role="alert">{emailError}</p>}
              {emailNotice && <p className="settings-form-notice" role="status">{emailNotice}</p>}
              <Button type="submit" disabled={emailSaving}>
                {emailSaving
                  ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" />
                  : <Mail size={16} aria-hidden="true" />}
                {emailSaving ? 'Memproses...' : 'Minta perubahan email'}
              </Button>
            </form>
                </CardContent>
              </Card>

              <Card className="settings-card settings-account-card gap-0">
                <CardHeader className="settings-card-header">
                  <span className="settings-icon"><ShieldCheck size={21} aria-hidden="true" /></span>
                  <div>
                    <CardTitle>Kata sandi</CardTitle>
                    <p className="history-description">Perbarui kata sandi untuk menjaga keamanan akun.</p>
                  </div>
                </CardHeader>
                <CardContent className="settings-account-content">
            <form className="settings-profile-fields" onSubmit={handlePasswordSubmit}>
              <label htmlFor="settings-password-current">
                Kata sandi saat ini
                <span className="settings-input-wrap">
                  <KeyRound size={16} aria-hidden="true" />
                  <input
                    id="settings-password-current"
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                </span>
              </label>
              <label htmlFor="settings-password-new">
                Kata sandi baru
                <span className="settings-input-wrap">
                  <KeyRound size={16} aria-hidden="true" />
                  <input
                    id="settings-password-new"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </span>
              </label>
              <label htmlFor="settings-password-confirm">
                Konfirmasi kata sandi baru
                <span className="settings-input-wrap">
                  <KeyRound size={16} aria-hidden="true" />
                  <input
                    id="settings-password-confirm"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </span>
              </label>
              {passwordError && <p className="settings-form-error" role="alert">{passwordError}</p>}
              {passwordNotice && <p className="settings-form-notice" role="status">{passwordNotice}</p>}
              <p className="settings-field-note">
                Gunakan kata sandi minimal 8 karakter dan jangan gunakan kembali kata sandi lama.
              </p>
              <Button type="submit" disabled={passwordSaving}>
                {passwordSaving
                  ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" />
                  : <ShieldCheck size={16} aria-hidden="true" />}
                {passwordSaving ? 'Memproses...' : 'Ubah kata sandi'}
              </Button>
            </form>
                </CardContent>
              </Card>
            </div>

            <div className="settings-security-note">
              <ShieldCheck size={16} aria-hidden="true" />
              <p>
                Profil hanya dapat diperbarui oleh akun Anda. Perubahan email dan kata sandi memerlukan verifikasi.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        className="settings-section"
        id="settings-preferences"
        role="tabpanel"
        aria-labelledby="settings-tab-preferences"
        tabIndex={0}
        hidden={activeSettingsTab !== 'preferences'}
      >
        <div className="settings-section-heading">
          <h2 id="settings-preferences-title">Preferensi</h2>
          <p>Atur tampilan dan format waktu yang digunakan aplikasi.</p>
        </div>
        <Card className="settings-card gap-0">
          <CardHeader className="settings-card-header">
            <span className="settings-icon"><Palette size={21} aria-hidden="true" /></span>
            <div>
              <CardTitle>Preferensi tampilan</CardTitle>
              <p className="history-description">Perubahan diterapkan langsung.</p>
            </div>
            <Badge variant="outline">Tersimpan otomatis</Badge>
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
                <small>Tersimpan di browser ini</small>
              </span>
              <select
                className="settings-preference-control"
                aria-label="Tema aplikasi"
                value={theme}
                onChange={(event) => {
                  const saved = updateTheme(event.target.value);
                  setThemeNotice(saved ? 'Tema diterapkan dan disimpan di browser ini.' : '');
                }}
              >
                <option value="light">Terang</option>
                <option value="dark">Gelap</option>
              </select>
            </div>
            <div className="settings-preference-row">
              <span>
                <strong>Format waktu</strong>
                <small>Tersimpan di akun dan tersinkron di perangkat lain</small>
              </span>
              <select
                className="settings-preference-control"
                aria-label="Format waktu"
                value={timeFormat}
                disabled={timeFormatLoading || timeFormatSaving || Boolean(timeFormatLoadError)}
                onChange={(event) => { updateTimeFormat(event.target.value); }}
              >
                <option value="24h">24 jam</option>
                <option value="12h">12 jam</option>
              </select>
            </div>
            {themeNotice && <p className="settings-form-notice" role="status">{themeNotice}</p>}
            {themeError && <p className="settings-form-error" role="alert">{themeError}</p>}
            {timeFormatLoading && <p className="settings-field-note" role="status">Memuat format waktu akun...</p>}
            {timeFormatLoadError && (
              <div className="settings-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{timeFormatLoadError}</span>
                <Button type="button" variant="outline" size="sm" onClick={reloadTimeFormat}>
                  Coba lagi
                </Button>
              </div>
            )}
            {timeFormatSaving && <p className="settings-field-note" role="status">Menyimpan format waktu...</p>}
            {timeFormatSaveError && <p className="settings-form-error" role="alert">{timeFormatSaveError}</p>}
            {timeFormatSaveNotice && <p className="settings-form-notice" role="status">{timeFormatSaveNotice}</p>}
            <p className="settings-field-note">
              Bahasa antarmuka tetap menggunakan Bahasa Indonesia.
            </p>
          </CardContent>
        </Card>
      </section>

      <section
        className="settings-section"
        id="settings-devices"
        role="tabpanel"
        aria-labelledby="settings-tab-devices"
        tabIndex={0}
        hidden={activeSettingsTab !== 'devices'}
      >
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
                aria-controls="settings-pairing-guide"
                onClick={() => setShowPairingGuide((visible) => !visible)}
              >
                <CircleHelp size={16} aria-hidden="true" />
                {showPairingGuide ? 'Tutup panduan' : 'Lihat panduan'}
              </Button>
            </CardContent>
          </Card>
        </div>

        {showPairingGuide && (
          <Card className="settings-card settings-pairing-guide gap-0" id="settings-pairing-guide">
            <CardHeader className="settings-card-header">
              <span className="settings-icon"><CircleHelp size={21} aria-hidden="true" /></span>
              <div>
                <CardTitle>Panduan menghubungkan Health Bike</CardTitle>
                <p className="history-description">
                  SIM memberi perangkat internet seluler; pendaftaran mengaitkannya dengan akun Anda.
                </p>
              </div>
            </CardHeader>
            <CardContent className="settings-pairing-guide-content">
              <ol className="settings-pairing-steps">
                <li>
                  <strong>Siapkan kartu SIM</strong>
                  <span>Aktifkan paket data dan pastikan perangkat mendapat sinyal seluler di lokasi penggunaan.</span>
                </li>
                <li>
                  <strong>Nyalakan perangkat</strong>
                  <span>Perangkat harus dikonfigurasi untuk memakai jaringan seluler dan mengirim data ke layanan Health Bike.</span>
                </li>
                <li>
                  <strong>Tautkan perangkat ke akun</strong>
                  <span>
                    Siapkan ID perangkat yang tertera pada perangkat, lalu hubungi pengelola sistem untuk
                    mendaftarkannya ke akun Anda. Pendaftaran langsung dari website belum tersedia.
                  </span>
                </li>
              </ol>
              <div className="settings-pairing-recommendation">
                <strong>Pendekatan koneksi</strong>
                <p>
                  SIM menangani akses internet, sedangkan data sensor dikirim perangkat ke layanan melalui
                  broker MQTT privat. Ke depannya, perangkat bisa ditautkan dengan memindai QR berisi ID
                  dan kode aktivasi sekali pakai yang diverifikasi server sebelum perangkat ditambahkan
                  ke akun.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="settings-security-note">
          <Info size={16} aria-hidden="true" />
          <p>
            Daftar di atas menampilkan perangkat yang sudah terdaftar untuk akun Anda. Status online
            akan ditampilkan setelah sistem menyediakan informasi koneksi perangkat.
          </p>
        </div>
      </section>
    </div>
  );
}
