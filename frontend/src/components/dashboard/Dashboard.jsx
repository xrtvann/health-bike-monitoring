'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '../../lib/supabase/client';
import { isAuthSessionMissingError } from '../../lib/supabase/authSession';
import { formatClockTime } from '../../lib/preferences';
import { usePreferences } from '../preferences/PreferencesProvider';
import { Badge } from '../ui/badge';
import StatCards from '../StatCards';
import { AlertCircle, Check, LoaderCircle, WifiOff } from 'lucide-react';

const BpmChart = dynamic(() => import('../BpmChart'), { ssr: false });
const MapView = dynamic(() => import('../MapView'), { ssr: false });
const STALE_AFTER_MS = 10000;

const emptySensorData = {
  bpm: null,
  battery: null,
  buzzer: null,
  lat: null,
  lng: null
};

function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function formatRelativeTime(timestamp, now) {
  if (!timestamp) return 'belum pernah';
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 1) return 'baru saja';
  return `${seconds} dtk lalu`;
}

function formatUpdatedTime(timestamp, timeFormat) {
  if (!timestamp) return 'belum tersedia';
  return formatClockTime(timestamp, timeFormat);
}

export default function App() {
  const { timeFormat } = usePreferences();
  const [sensorData, setSensorData] = useState(emptySensorData);
  const [chartData, setChartData] = useState([]);
  const [connectionState, setConnectionState] = useState('connecting');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  const connectionErrorReportedRef = useRef(false);

  useEffect(() => {
    let active = true;
    let channel;
    const supabase = createClient();
    const handleSensorData = (row) => {
      const data = row?.payload;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        console.warn('Payload riwayat realtime diabaikan: format tidak valid.');
        return;
      }
      const receivedAt = Date.parse(row.received_at);
      if (!Number.isFinite(receivedAt)) return;
      const nextData = { ...emptySensorData, ...data };
      setSensorData(nextData);
      setLastUpdated(receivedAt);
      setConnectionState('online');
      if (isValidNumber(nextData.bpm)) {
        setChartData((previous) => [
          ...previous,
          { time: receivedAt, bpm: nextData.bpm }
        ].slice(-15));
      }
    };

    supabase.auth.getUser()
      .then(({ data, error }) => {
        if (isAuthSessionMissingError(error)) {
          if (active) setConnectionState('offline');
          return;
        }
        if (error) throw error;
        if (!active || !data.user) {
          setConnectionState('offline');
          return;
        }

        channel = supabase
          .channel(`sensor-readings:${data.user.id}`)
          .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'sensor_readings',
            filter: `owner_id=eq.${data.user.id}`
          }, ({ new: row }) => handleSensorData(row))
          .subscribe((status, error) => {
            if (!active) return;
            if (status === 'SUBSCRIBED') {
              connectionErrorReportedRef.current = false;
              setConnectionState('online');
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              if (!connectionErrorReportedRef.current) {
                console.warn('Langganan data sensor realtime gagal:', error?.message || status);
                connectionErrorReportedRef.current = true;
              }
              setConnectionState('offline');
            }
          });
      })
      .catch((error) => {
        if (!active) return;
        console.error('Sesi Supabase untuk data realtime gagal diperiksa:', error.message);
        setConnectionState('offline');
      });

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const dataState = useMemo(() => {
    if (connectionState === 'connecting') return 'connecting';
    if (connectionState === 'offline') return 'offline';
    if (!lastUpdated || clock - lastUpdated > STALE_AFTER_MS) return 'stale';
    return 'online';
  }, [clock, connectionState, lastUpdated]);

  const statusText = {
    connecting: 'Menghubungkan',
    online: `Terhubung · diperbarui ${formatRelativeTime(lastUpdated, clock)}`,
    stale: lastUpdated
      ? `Data tertunda · ${formatRelativeTime(lastUpdated, clock)}`
      : 'Menunggu data alat',
    offline: 'Tidak terhubung'
  }[dataState];
  const StatusIcon = {
    connecting: LoaderCircle,
    online: Check,
    stale: AlertCircle,
    offline: WifiOff
  }[dataState];
  const isInitialLoad = !lastUpdated && connectionState === 'connecting';

  return (
    <div className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">MONITORING REAL-TIME</p>
          <h1>Health Bike Monitoring</h1>
          <p className="subtitle">Monitoring detak jantung dan lokasi sepeda</p>
        </div>
        <Badge
          className={`connection-badge connection-${dataState}`}
          role="status"
          aria-live="polite"
          aria-label={`Status koneksi: ${statusText}`}
        >
          <span className="status-dot" aria-hidden="true" />
          <StatusIcon className={`connection-icon ${dataState === 'connecting' ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{statusText}</span>
        </Badge>
      </header>
      <p className="last-updated" aria-live="polite">
        Terakhir diperbarui: {formatUpdatedTime(lastUpdated, timeFormat)}
      </p>

      <section aria-label="Ringkasan kondisi alat">
        <StatCards
          bpm={sensorData.bpm}
          battery={sensorData.battery}
          buzzer={sensorData.buzzer}
          loading={isInitialLoad}
          lastUpdated={lastUpdated}
        />
      </section>

      <section className="dashboard-panels" aria-label="Data detail">
        <BpmChart chartData={chartData} loading={isInitialLoad} />
        <MapView lat={sensorData.lat} lng={sensorData.lng} lastUpdated={lastUpdated} now={clock} />
      </section>
      <aside className="health-disclaimer" role="note">
        <strong>Informasi kesehatan:</strong> Health Bike membantu memantau data dan bukan alat diagnosis medis.
        Jika Anda mengalami gejala darurat, segera cari pertolongan medis.
      </aside>
    </div>
  );
}
