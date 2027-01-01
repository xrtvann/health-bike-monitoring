'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import {
  DEFAULT_TIME_FORMAT,
  isValidTheme,
  isValidTimeFormat,
  THEME_COOKIE_NAME
} from '../../lib/preferences';

const PreferencesContext = createContext(null);
const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function setThemeCookie(theme) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}

function readCookieValue(name) {
  const prefix = `${name}=`;
  const cookie = document.cookie.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : '';
}

export function PreferencesProvider({ children, initialTheme, userId }) {
  const [theme, setTheme] = useState(isValidTheme(initialTheme) ? initialTheme : 'light');
  const [themeError, setThemeError] = useState('');
  const [timeFormat, setTimeFormat] = useState(DEFAULT_TIME_FORMAT);
  const [timeFormatLoading, setTimeFormatLoading] = useState(Boolean(userId));
  const [timeFormatLoadError, setTimeFormatLoadError] = useState('');
  const [timeFormatSaveError, setTimeFormatSaveError] = useState('');
  const [timeFormatSaveNotice, setTimeFormatSaveNotice] = useState('');
  const [timeFormatSaving, setTimeFormatSaving] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    if (!userId) return () => { active = false; };
    (async () => {
      try {
        const { data, error } = await createClient()
          .from('user_preferences')
          .select('time_format')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        if (data && !isValidTimeFormat(data.time_format)) {
          throw new Error('Nilai format waktu dari akun tidak valid.');
        }
        if (active && data) setTimeFormat(data.time_format);
      } catch (error) {
        if (active) {
          setTimeFormatLoadError(error instanceof Error
            ? `Format waktu gagal dimuat: ${error.message}`
            : 'Format waktu gagal dimuat.');
        }
      } finally {
        if (active) setTimeFormatLoading(false);
      }
    })();

    return () => { active = false; };
  }, [userId, loadVersion]);

  const updateTheme = useCallback((nextTheme) => {
    if (!isValidTheme(nextTheme)) {
      setThemeError('Pilihan tema tidak valid.');
      return false;
    }

    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    document.documentElement.style.colorScheme = nextTheme;
    setTheme(nextTheme);
    setThemeError('');
    try {
      setThemeCookie(nextTheme);
      if (readCookieValue(THEME_COOKIE_NAME) !== nextTheme) {
        setThemeError('Tema diterapkan, tetapi browser tidak menyimpan cookie preferensi.');
        return false;
      }
    } catch (error) {
      setThemeError(error instanceof Error
        ? `Tema diterapkan, tetapi cookie gagal disimpan: ${error.message}`
        : 'Tema diterapkan, tetapi cookie gagal disimpan.');
      return false;
    }
    return true;
  }, []);

  const updateTimeFormat = useCallback(async (nextFormat) => {
    if (!isValidTimeFormat(nextFormat) || !userId || timeFormatSaving) return false;

    const previousFormat = timeFormat;
    setTimeFormat(nextFormat);
    setTimeFormatSaving(true);
    setTimeFormatSaveError('');
    setTimeFormatSaveNotice('');
    try {
      const { error } = await createClient()
        .from('user_preferences')
        .upsert({ user_id: userId, time_format: nextFormat }, { onConflict: 'user_id' });
      if (error) throw error;
      setTimeFormatSaveNotice('Format waktu tersimpan di akun.');
      return true;
    } catch (error) {
      setTimeFormat(previousFormat);
      setTimeFormatSaveError(error instanceof Error
        ? `Format waktu gagal disimpan: ${error.message}`
        : 'Format waktu gagal disimpan. Coba lagi.');
      return false;
    } finally {
      setTimeFormatSaving(false);
    }
  }, [timeFormat, timeFormatSaving, userId]);

  const reloadTimeFormat = useCallback(() => {
    setTimeFormatLoading(true);
    setTimeFormatLoadError('');
    setLoadVersion((version) => version + 1);
  }, []);

  const value = useMemo(() => ({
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
  }), [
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
  ]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext);
  if (!preferences) {
    throw new Error('usePreferences harus digunakan di dalam PreferencesProvider.');
  }
  return preferences;
}
