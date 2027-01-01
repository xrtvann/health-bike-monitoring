'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, AlertCircle, LoaderCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { createClient } from '../../lib/supabase/client';
import { normalizeEmail } from '../../lib/supabase/normalizeEmail';
import { validateNewPassword } from '../../lib/supabase/passwordValidation';

function getRecoveryRequestErrorMessage(error) {
  const details = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  if (/over_email_send_rate_limit|over_request_rate_limit|rate_limit|too many requests/.test(details)) {
    return 'Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.';
  }
  if (/email_address_invalid|unable to validate email address|invalid email/.test(details)) {
    return 'Format email belum benar. Periksa kembali alamat email Anda.';
  }
  if (/failed to fetch|fetch failed|network|connection|timed? ?out|load failed/.test(details)) {
    return 'Tidak dapat terhubung. Periksa koneksi internet Anda, lalu coba lagi.';
  }
  return 'Email pemulihan belum dapat dikirim. Silakan coba lagi nanti.';
}

function getRecoveryUpdateErrorMessage(error) {
  const details = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
  if (/weak_password|password should|password is too short/.test(details)) {
    return 'Kata sandi belum cukup kuat. Gunakan kata sandi yang lebih panjang dan coba lagi.';
  }
  if (/failed to fetch|fetch failed|network|connection|timed? ?out|load failed/.test(details)) {
    return 'Tidak dapat terhubung. Periksa koneksi internet Anda, lalu coba lagi.';
  }
  return 'Kata sandi belum berhasil diperbarui. Tautan mungkin sudah kedaluwarsa; minta tautan pemulihan baru dan coba lagi.';
}

function RecoveryCard({ title, description, children }) {
  return (
    <section className="auth-card" aria-labelledby="recovery-title">
      <Link className="auth-brand" href="/" aria-label="Health Bike Monitoring">
        <span className="auth-brand-icon"><Activity size={21} aria-hidden="true" /></span>
        <span><strong>Health Bike</strong><small>MONITORING</small></span>
      </Link>
      <div className="auth-heading">
        <p className="eyebrow">PEMULIHAN AKUN</p>
        <h1 id="recovery-title">{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </section>
  );
}

export function PasswordRecoveryRequestForm() {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const email = normalizeEmail(new FormData(event.currentTarget).get('email'));
    if (!email) {
      setError('Alamat email wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: new URL('/auth/callback', window.location.origin).toString()
      });
      if (resetError) {
        setError(getRecoveryRequestErrorMessage(resetError));
        return;
      }
      setNotice('Jika akun dengan alamat email tersebut tersedia, instruksi pemulihan akan dikirim. Periksa kotak masuk dan folder spam Anda.');
    } catch (requestError) {
      setError(getRecoveryRequestErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RecoveryCard
      title="Lupa kata sandi?"
      description="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field" htmlFor="recovery-email">
          Email
          <Input id="recovery-email" name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {notice && <p className="auth-success" role="status">{notice}</p>}
        <Button className="auth-submit" type="submit" disabled={submitting}>
          {submitting && <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />}
          {submitting ? 'Memproses...' : 'Kirim tautan pemulihan'}
        </Button>
      </form>
      <p className="auth-switch">
        Ingat kata sandi? <Link href="/signin">Kembali ke masuk</Link>
      </p>
    </RecoveryCard>
  );
}

export function PasswordRecoveryUpdateForm() {
  const [recoveryStatus, setRecoveryStatus] = useState('checking');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      if (new URLSearchParams(window.location.search).get('recovery') === 'failed') {
        setRecoveryStatus('invalid');
        return;
      }
      try {
        const { data: { user }, error: sessionError } = await createClient().auth.getUser();
        if (!active) return;
        setRecoveryStatus(!sessionError && user ? 'ready' : 'invalid');
      } catch {
        if (active) setRecoveryStatus('unavailable');
      }
    }

    verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = formData.get('password');
    const confirmation = formData.get('confirmPassword');
    const validationError = validateNewPassword(password, confirmation);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) {
        setError(getRecoveryUpdateErrorMessage(updateError));
        return;
      }
      setNotice('Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.');
      form.reset();
    } catch (updateError) {
      setError(getRecoveryUpdateErrorMessage(updateError));
    } finally {
      setSubmitting(false);
    }
  }

  if (recoveryStatus !== 'ready') {
    const message = recoveryStatus === 'checking'
      ? 'Memeriksa tautan pemulihan...'
      : recoveryStatus === 'unavailable'
        ? 'Tautan belum dapat diperiksa. Periksa koneksi Anda, lalu buka kembali tautan dari email.'
        : 'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru untuk melanjutkan.';

    return (
      <RecoveryCard title="Atur kata sandi baru" description={message}>
        {recoveryStatus === 'checking' && <LoaderCircle className="animate-spin" size={20} aria-label="Memeriksa tautan" />}
        {recoveryStatus !== 'checking' && (
          <p className="auth-switch">
            <Link href="/forgot-password">Minta tautan pemulihan baru</Link>
          </p>
        )}
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard
      title="Atur kata sandi baru"
      description="Buat kata sandi baru untuk melindungi akun Health Bike Anda."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field" htmlFor="new-password">
          Kata sandi baru
          <Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <span className="auth-field-hint">Gunakan setidaknya 8 karakter.</span>
        </label>
        <label className="auth-field" htmlFor="confirm-new-password">
          Konfirmasi kata sandi
          <Input id="confirm-new-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
        {error && (
          <p className="auth-error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {notice && <p className="auth-success" role="status">{notice}</p>}
        {!notice && (
          <Button className="auth-submit" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />}
            {submitting ? 'Memproses...' : 'Simpan kata sandi baru'}
          </Button>
        )}
      </form>
      {notice && <p className="auth-switch"><Link href="/signin">Kembali ke masuk</Link></p>}
    </RecoveryCard>
  );
}
