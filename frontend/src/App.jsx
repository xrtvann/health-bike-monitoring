'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { io } from 'socket.io-client';
import { Badge } from './components/ui/badge';
import StatCards from './components/StatCards';
import { AlertCircle, Check, LoaderCircle, WifiOff } from 'lucide-react';

const BpmChart = dynamic(() => import('./components/BpmChart'), { ssr: false });
const MapView = dynamic(() => import('./components/MapView'), { ssr: false });
const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : '');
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

function formatUpdatedTime(timestamp) {
  if (!timestamp) return 'belum tersedia';
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export default function App() {
  const [sensorData, setSensorData] = useState(emptySensorData);
  const [chartData, setChartData] = useState([]);
  const [connectionState, setConnectionState] = useState(socketUrl ? 'connecting' : 'offline');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  const connectionErrorReportedRef = useRef(false);

  useEffect(() => {
    if (!socketUrl) {
      return undefined;
    }

    const socket = io(socketUrl, { autoConnect: true });
    const handleConnect = () => {
      connectionErrorReportedRef.current = false;
      setConnectionState('online');
    };
    const handleDisconnect = () => setConnectionState('offline');
    const handleConnectError = (error) => {
      if (!connectionErrorReportedRef.current) {
        console.warn('Koneksi Socket.IO gagal:', error.message);
        connectionErrorReportedRef.current = true;
      }
      setConnectionState('offline');
    };
    const handleSensorData = (data) => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        console.warn('Payload sensor-data diabaikan: format tidak valid.');
        return;
      }
      const receivedAt = Date.now();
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

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('sensor-data', handleSensorData);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('sensor-data', handleSensorData);
      socket.disconnect();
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
    offline: socketUrl ? 'Tidak terhubung' : 'URL backend belum diatur'
  }[dataState];
  const StatusIcon = {
    connecting: LoaderCircle,
    online: Check,
    stale: AlertCircle,
    offline: WifiOff
  }[dataState];
  const isInitialLoad = !lastUpdated && connectionState === 'connecting';

  return (
    <main className="dashboard-shell">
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
        Terakhir diperbarui: {formatUpdatedTime(lastUpdated)}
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
        <MapView lat={sensorData.lat} lng={sensorData.lng} lastUpdated={lastUpdated} />
      </section>
      <aside className="health-disclaimer" role="note">
        <strong>Informasi kesehatan:</strong> Health Bike membantu memantau data dan bukan alat diagnosis medis.
        Jika Anda mengalami gejala darurat, segera cari pertolongan medis.
      </aside>
    </main>
  );
}
