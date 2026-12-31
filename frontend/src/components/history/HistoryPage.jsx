'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, History as HistoryIcon, LoaderCircle } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const PAGE_SIZE = 50;

function localDateStart(dateValue, addDays = 0) {
  const [year, month, day] = dateValue.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error('Tanggal filter tidak valid.');
  }
  date.setDate(date.getDate() + addDays);
  return date.toISOString();
}

async function fetchHistoryPage({ cursor = null, direction = 'older', range = {}, signal } = {}) {
  const url = new URL('/api/history', window.location.origin);
  url.searchParams.set('limit', String(PAGE_SIZE));
  if (cursor !== null && cursor !== undefined) {
    url.searchParams.set('cursor', JSON.stringify(cursor));
    url.searchParams.set('direction', direction);
  }
  if (range.from) url.searchParams.set('start', localDateStart(range.from));
  if (range.to) url.searchParams.set('end', localDateStart(range.to, 1));

  const response = await fetch(url, { credentials: 'include', signal });
  if (!response.ok) {
    throw new Error(`Riwayat gagal dimuat (HTTP ${response.status}).`);
  }

  const result = await response.json();
  if (!Array.isArray(result.items)
    || typeof result.hasOlder !== 'boolean'
    || typeof result.hasNewer !== 'boolean') {
    throw new Error('Format respons riwayat tidak valid.');
  }
  return result;
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function formatMeasurement(value, unit = '') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${value}${unit}`;
}

function formatBuzzer(value) {
  if (value === undefined || value === null) return '—';
  const normalizedValue = typeof value === 'string' ? value.trim().toLowerCase() : value;
  if (normalizedValue === true || normalizedValue === 'danger' || normalizedValue === 'bahaya' || normalizedValue === 'active' || normalizedValue === 2) return 'Bahaya';
  if (normalizedValue === 'warning' || normalizedValue === 'waspada' || normalizedValue === 1) return 'Waspada';
  if (normalizedValue === false || normalizedValue === 0 || normalizedValue === 'normal') return 'Normal';
  return String(value);
}

export default function HistoryPage() {
  const [readings, setReadings] = useState([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [hasNewer, setHasNewer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedRange, setAppliedRange] = useState({ from: '', to: '' });
  const lastRequest = useRef({ cursor: null, direction: 'older', range: { from: '', to: '' } });
  const tableWrap = useRef(null);

  const loadPage = useCallback(async ({ cursor = null, direction = 'older', range = appliedRange, pageDelta = 0 } = {}) => {
    setLoading(true);
    setError('');
    setFilterError('');
    try {
      lastRequest.current = { cursor, direction, range, pageDelta };
      const result = await fetchHistoryPage({ cursor, direction, range });
      setReadings(result.items);
      setHasOlder(result.hasOlder);
      setHasNewer(result.hasNewer);
      setPage((current) => pageDelta === 0 ? 1 : Math.max(1, current + pageDelta));
      tableWrap.current?.scrollTo({ top: 0, left: 0 });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Riwayat gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [appliedRange, lastRequest]);

  useEffect(() => {
    const controller = new AbortController();
    fetchHistoryPage({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setReadings(result.items);
        setHasOlder(result.hasOlder);
        setHasNewer(result.hasNewer);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Riwayat gagal dimuat.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function applyDateFilter(event) {
    event.preventDefault();
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError('');
      setFilterError('Tanggal mulai harus sama dengan atau sebelum tanggal akhir.');
      return;
    }
    const range = { from: dateFrom, to: dateTo };
    setAppliedRange(range);
    loadPage({ range });
  }

  function clearDateFilter() {
    setDateFrom('');
    setDateTo('');
    const range = { from: '', to: '' };
    setAppliedRange(range);
    loadPage({ range });
  }

  function getCursor(reading) {
    return { id: reading.id, receivedAt: reading.receivedAt };
  }

  return (
    <div className="page-shell">
      <header className="page-heading">
        <p className="eyebrow">DATA SENSOR</p>
        <h1>Riwayat Pembacaan</h1>
        <p className="subtitle">Data sensor tersimpan dan ditampilkan dari yang terbaru.</p>
      </header>

      <Card className="history-card gap-0">
        <CardHeader className="history-card-header">
          <div className="history-title-group">
            <span className="history-icon"><HistoryIcon size={20} aria-hidden="true" /></span>
            <div>
              <CardTitle>Riwayat sensor</CardTitle>
              <p className="history-description">Data terbaru ditampilkan lebih dahulu.</p>
            </div>
          </div>
          <Badge variant="outline">{readings.length} baris</Badge>
        </CardHeader>
        <CardContent className="history-card-content">
          {(error || filterError) && (
            <div className="history-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error || filterError}</span>
              {error && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadPage(lastRequest.current)}
                  disabled={loading}
                >
                  Coba lagi
                </Button>
              )}
            </div>
          )}

          <form className="history-filters" onSubmit={applyDateFilter}>
            <label>
              Dari tanggal
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                disabled={loading}
              />
            </label>
            <label>
              Sampai tanggal
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                disabled={loading}
              />
            </label>
            <Button type="submit" variant="outline" disabled={loading}>
              Terapkan filter
            </Button>
            <Button type="button" variant="ghost" onClick={clearDateFilter} disabled={loading}>
              Reset
            </Button>
          </form>

          {!readings.length && loading ? (
            <div className="history-state" role="status" aria-live="polite">
              <LoaderCircle className="animate-spin" size={22} aria-hidden="true" />
              <span>Memuat riwayat...</span>
            </div>
          ) : !readings.length && !error ? (
            <div className="history-state">
              <HistoryIcon size={24} aria-hidden="true" />
              <strong>{appliedRange.from || appliedRange.to ? 'Tidak ada pembacaan pada rentang tanggal ini' : 'Belum ada riwayat sensor'}</strong>
              <span>
                {appliedRange.from || appliedRange.to
                  ? 'Ubah rentang tanggal untuk melihat pembacaan lain.'
                  : 'Data akan muncul setelah backend menerima pembacaan sensor.'}
              </span>
            </div>
          ) : readings.length > 0 ? (
            <>
              <div
                className="history-table-wrap"
                role="region"
                aria-label="Tabel riwayat sensor"
                tabIndex={0}
                ref={tableWrap}
              >
                <table className="history-table">
                  <caption className="sr-only">Riwayat pembacaan sensor</caption>
                  <thead>
                    <tr>
                      <th scope="col">Waktu</th>
                      <th scope="col">Detak jantung</th>
                      <th scope="col">Baterai</th>
                      <th scope="col">Buzzer</th>
                      <th scope="col">Latitude</th>
                      <th scope="col">Longitude</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readings.map((reading) => (
                      <tr key={reading.id}>
                        <td>{formatTime(reading.receivedAt)}</td>
                        <td>{formatMeasurement(reading.data.bpm, ' BPM')}</td>
                        <td>{formatMeasurement(reading.data.battery, '%')}</td>
                        <td>{formatBuzzer(reading.data.buzzer)}</td>
                        <td>{formatMeasurement(reading.data.lat)}</td>
                        <td>{formatMeasurement(reading.data.lng)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="history-pagination">
                <span>{loading ? 'Memuat...' : `Halaman ${page} · ${readings.length} pembacaan`}</span>
                <div className="history-pagination-actions">
                  <Button
                    variant="outline"
                    onClick={() => loadPage({
                      cursor: getCursor(readings[0]),
                      direction: 'newer',
                      pageDelta: -1
                    })}
                    disabled={loading || !hasNewer}
                  >
                    Lebih baru
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => loadPage({
                      cursor: getCursor(readings[readings.length - 1]),
                      direction: 'older',
                      pageDelta: 1
                    })}
                    disabled={loading || !hasOlder}
                  >
                    Lebih lama
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
