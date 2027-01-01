'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, AlertCircle, LoaderCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { isValidBirthDate } from '../../lib/supabase/birthDateValidation';
import { getAuthErrorMessage } from '../../lib/supabase/authErrorMessage';
import { createClient } from '../../lib/supabase/client';
import { normalizeEmail } from '../../lib/supabase/normalizeEmail';
import { isValidProfileName, normalizeProfileName } from '../../lib/supabase/profileValidation';

export default function AuthForm({ mode }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const formData = new FormData(event.currentTarget);
    const password = formData.get('password');
    const email = normalizeEmail(formData.get('email'));
    const birthDate = formData.get('birthDate');
    const name = normalizeProfileName(formData.get('name'));
    if (isSignup && !isValidProfileName(name)) {
      setError('Nama wajib diisi dan maksimal 100 karakter.');
      return;
    }
    if (isSignup && !isValidBirthDate(birthDate)) {
      setError('Masukkan tanggal lahir yang valid dan pastikan usia minimal 1 tahun.');
      return;
    }
    if (isSignup && password !== formData.get('confirmPassword')) {
      setError('Kata sandi dan konfirmasinya belum sama. Periksa kembali keduanya.');
      return;
    }
    if (!email) {
      setError('Alamat email wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const result = isSignup
        ? await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name, birth_date: birthDate },
            emailRedirectTo: new URL('/dashboard', window.location.origin).toString()
          }
        })
        : await supabase.auth.signInWithPassword({
          email,
          password
        });
      if (result.error) {
        setError(getAuthErrorMessage(result.error, isSignup));
        return;
      }
      if (isSignup && !result.data.session) {
        setNotice('Akun dibuat. Periksa email Anda untuk menyelesaikan verifikasi sebelum masuk.');
        return;
      }
      router.replace('/dashboard');
      router.refresh();
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError, isSignup));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <Link className="auth-brand" href="/" aria-label="Health Bike Monitoring">
        <span className="auth-brand-icon"><Activity size={21} aria-hidden="true" /></span>
        <span><strong>Health Bike</strong><small>MONITORING</small></span>
      </Link>
      <div className="auth-heading">
        <p className="eyebrow">{isSignup ? 'BUAT AKUN' : 'SELAMAT DATANG KEMBALI'}</p>
        <h1 id="auth-title">{isSignup ? 'Daftar akun' : 'Masuk ke akun'}</h1>
        <p>{isSignup ? 'Buat akun untuk memantau kesehatan dan lokasi sepeda.' : 'Masuk untuk melanjutkan ke dashboard Health Bike.'}</p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        {isSignup && (
          <label className="auth-field" htmlFor="name">
            Nama
            <Input id="name" name="name" autoComplete="name" maxLength={100} required />
          </label>
        )}
        {isSignup && (
          <label className="auth-field" htmlFor="birthDate">
            Tanggal lahir
            <Input id="birthDate" name="birthDate" type="date" autoComplete="bday" required />
          </label>
        )}
        <label className="auth-field" htmlFor="email">
          Email
          <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <label className="auth-field" htmlFor="password">
          Kata sandi
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            minLength={8}
            maxLength={128}
            required
          />
          {isSignup && <span className="auth-field-hint">Gunakan setidaknya 8 karakter.</span>}
        </label>
        {!isSignup && (
          <p className="auth-forgot">
            <Link href="/forgot-password">Lupa kata sandi?</Link>
          </p>
        )}
        {isSignup && (
          <label className="auth-field" htmlFor="confirmPassword">
            Konfirmasi kata sandi
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
        )}
        {error && (
          <p className="auth-error" role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {notice && <p className="auth-success" role="status">{notice}</p>}
        <Button className="auth-submit" type="submit" disabled={submitting}>
          {submitting && <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />}
          {submitting ? 'Memproses...' : isSignup ? 'Buat akun' : 'Masuk'}
        </Button>
      </form>

      <p className="auth-switch">
        {isSignup ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
        <Link href={isSignup ? '/signin' : '/signup'}>{isSignup ? 'Masuk' : 'Daftar'}</Link>
      </p>
    </section>
  );
}
