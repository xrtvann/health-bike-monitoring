import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import StatCards from './components/StatCards';
import BpmChart from './components/BpmChart';
import MapView from './components/MapView';

const socket = io('http://localhost:3000', { autoConnect: true });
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

export default function App() {
  const [sensorData, setSensorData] = useState(emptySensorData);
  const [chartData, setChartData] = useState([]);
  const [connectionState, setConnectionState] = useState('connecting');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    const handleConnect = () => setConnectionState('online');
    const handleDisconnect = () => setConnectionState('offline');
    const handleConnectError = () => setConnectionState('offline');
    const handleSensorData = (data) => {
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
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const dataState = useMemo(() => {
    if (connectionState === 'connecting') return 'connecting';
    if (!lastUpdated || clock - lastUpdated > STALE_AFTER_MS) return 'stale';
    return connectionState === 'online' ? 'online' : 'offline';
  }, [clock, connectionState, lastUpdated]);

  const statusText = {
    connecting: 'Menghubungkan',
    online: `Terhubung · diperbarui ${formatRelativeTime(lastUpdated, clock)}`,
    stale: `Data tertunda · ${formatRelativeTime(lastUpdated, clock)}`,
    offline: 'Tidak terhubung'
  }[dataState];

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">MONITORING REAL-TIME</p>
          <h1>Health Bike Monitoring</h1>
          <p className="subtitle">Monitoring detak jantung dan lokasi sepeda</p>
        </div>
        <div className={`connection-badge connection-${dataState}`} role="status" aria-live="polite">
          <span className="status-dot" aria-hidden="true" />
          <span>{statusText}</span>
        </div>
      </header>

      <section aria-label="Ringkasan kondisi alat">
        <StatCards
          bpm={sensorData.bpm}
          battery={sensorData.battery}
          buzzer={sensorData.buzzer}
          loading={dataState === 'connecting' && !lastUpdated}
          lastUpdated={lastUpdated}
        />
      </section>

      <section className="dashboard-panels" aria-label="Data detail">
        <BpmChart chartData={chartData} loading={dataState === 'connecting' && !lastUpdated} />
        <MapView lat={sensorData.lat} lng={sensorData.lng} lastUpdated={lastUpdated} />
      </section>
    </main>
  );
}
