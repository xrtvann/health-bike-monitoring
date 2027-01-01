import { getHeartRateZone } from '../constants/heartRateZones';
import { formatClockTime } from '../lib/preferences';
import { usePreferences } from './preferences/PreferencesProvider';
import { AlertCircle, Check, CircleOff, TriangleAlert } from 'lucide-react';
import { Badge } from './ui/badge';
import { Card } from './ui/card';

const LOW_BATTERY_THRESHOLD = 20;

function hasValue(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function getBuzzerStatus(value) {
  // ASUMSI: firmware/simulator mengirim boolean; true berarti bahaya dan false berarti normal.
  if (value === null || value === undefined) return { label: 'OFFLINE', Icon: CircleOff, className: 'status-offline' };
  const normalizedValue = typeof value === 'string' ? value.trim().toLowerCase() : value;
  if (normalizedValue === true || normalizedValue === 'danger' || normalizedValue === 'bahaya' || normalizedValue === 'active' || normalizedValue === 2) {
    return { label: 'BAHAYA', Icon: AlertCircle, className: 'status-danger' };
  }
  if (normalizedValue === 'warning' || normalizedValue === 'waspada' || normalizedValue === 1) {
    return { label: 'WASPADA', Icon: TriangleAlert, className: 'status-warning' };
  }
  if (normalizedValue === false || normalizedValue === 0 || normalizedValue === 'normal') {
    return { label: 'NORMAL', Icon: Check, className: 'status-normal' };
  }
  return { label: 'TIDAK DIKETAHUI', Icon: AlertCircle, className: 'status-offline' };
}

function BatteryIcon({ level, status }) {
  const fillWidth = Math.min(100, Math.max(0, level));

  return (
    <span className={`battery-icon ${status}`} aria-hidden="true">
      <span style={{ width: `${fillWidth}%` }} />
    </span>
  );
}

function formatMeasurementTime(timestamp, timeFormat) {
  if (!timestamp) return 'belum tersedia';
  return formatClockTime(timestamp, timeFormat);
}

export default function StatCards({ bpm, battery, buzzer, loading, lastUpdated }) {
  const { timeFormat } = usePreferences();
  const bpmHasValue = bpm !== null && bpm !== undefined;
  const bpmKnown = hasValue(bpm);
  const zone = getHeartRateZone(bpm);
  const buzzerStatus = getBuzzerStatus(buzzer);
  const batteryHasValue = battery !== null && battery !== undefined;
  const batteryKnown = hasValue(battery) && battery >= 0 && battery <= 100;
  const batteryClass = !batteryKnown ? 'battery-unknown' : battery < LOW_BATTERY_THRESHOLD ? 'battery-danger' : battery <= 50 ? 'battery-warning' : 'battery-good';
  const batteryLabel = loading
    ? 'Memuat status baterai'
    : batteryKnown
      ? `Baterai ${Math.round(battery)} persen`
      : batteryHasValue
        ? 'Nilai baterai tidak valid'
        : 'Data baterai belum tersedia';

  return (
    <div className="stat-grid">
      <Card className="metric-card metric-card-bpm gap-0" role="article" aria-label="Detak jantung">
        <div className="metric-label">Detak Jantung</div>
        <div
          className="bpm-reading"
          role="status"
          aria-live="polite"
          aria-label={loading
            ? 'Memuat data detak jantung'
            : bpmKnown
              ? `${Math.round(bpm)} BPM, zona ${zone.label}`
              : bpmHasValue
                ? 'Nilai detak jantung tidak valid'
                : 'Belum ada data detak jantung'}
        >
          <span className={`metric-value ${zone ? 'bpm-value' : 'value-muted'} ${loading ? 'skeleton skeleton-bpm' : ''}`} style={zone ? { color: zone.color } : undefined}>
            {bpmKnown ? Math.round(bpm) : '--'}
          </span>
          <span className="metric-unit">BPM</span>
          {zone && <Badge variant="outline" className="zone-label" style={{ color: zone.color }}>{zone.label}</Badge>}
        </div>
        <p className="metric-hint" aria-live="polite">
          {bpmHasValue && !bpmKnown ? 'Nilai BPM tidak valid · ' : 'Terakhir diukur: '}
          {formatMeasurementTime(lastUpdated, timeFormat)}
        </p>
      </Card>

      <Card className="metric-card gap-0" role="article" aria-label="Baterai alat">
        <div className="metric-label">Baterai Alat</div>
        <div
          className="battery-reading"
          role="status"
          aria-live="polite"
          aria-label={batteryLabel}
        >
          <BatteryIcon level={batteryKnown ? battery : 0} status={batteryClass} />
          <span className={`metric-value battery-value ${batteryKnown ? batteryClass : 'value-muted'} ${loading ? 'skeleton skeleton-value' : ''}`}>
            {batteryKnown ? `${Math.round(battery)}%` : '--'}
          </span>
        </div>
        {batteryKnown && battery < LOW_BATTERY_THRESHOLD && (
          <p className="warning-hint">⚠ Di bawah {LOW_BATTERY_THRESHOLD}% · segera isi daya</p>
        )}
        {batteryKnown && battery >= LOW_BATTERY_THRESHOLD && (
          <p className="metric-hint">Peringatan isi daya muncul di bawah {LOW_BATTERY_THRESHOLD}%.</p>
        )}
        {!loading && batteryHasValue && !batteryKnown && <p className="warning-hint">Nilai baterai tidak valid</p>}
      </Card>

      <Card className="metric-card gap-0" role="article" aria-label="Status buzzer">
        <div className="metric-label">Status Buzzer</div>
        <div
          className={`buzzer-status ${buzzerStatus.className} ${loading ? 'skeleton skeleton-status' : ''}`}
          role="status"
          aria-live="polite"
          aria-label={loading ? 'Memuat status buzzer' : `Status buzzer: ${buzzerStatus.label}`}
          aria-describedby="buzzer-context"
        >
          <span className="buzzer-icon" aria-hidden="true"><buzzerStatus.Icon size={16} /></span>
          <span>{buzzerStatus.label}</span>
        </div>
        <p className="metric-hint" id="buzzer-context">
          Zona BPM mengelompokkan nilai detak jantung; status ini adalah keluaran buzzer alat.
        </p>
      </Card>
    </div>
  );
}
