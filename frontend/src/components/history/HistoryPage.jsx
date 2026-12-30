'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, History as HistoryIcon, LoaderCircle } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const PAGE_SIZE = 50;

async function fetchHistoryPage(cursor, signal) {
  const url = new URL('/api/history', window.location.origin);
  url.searchParams.set('limit', String(PAGE_SIZE));
  if (cursor !== null && cursor !== undefined) {
    url.searchParams.set('cursor', String(cursor));
  }

  const response = await fetch(url, { credentials: 'include', signal });
  if (!response.ok) {
    throw new Error(`Riwayat gagal dimuat (HTTP ${response.status}).`);
  }

  const result = await response.json();
  if (!Array.isArray(result.items) || typeof result.hasMore !== 'boolean') {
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
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPage = useCallback(async (cursor) => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchHistoryPage(cursor);
      setReadings((previous) => (
        cursor === null || cursor === undefined
          ? result.items
          : [...previous, ...result.items]
      ));
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Riwayat gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHistoryPage(null, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setReadings(result.items);
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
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

  return (
    <div className="page-shell">
      <header className="page-heading">
        <p className="eyebrow">DATA SENSOR</p>
        <h1>Riwayat Pembacaan</h1>
        <p className="subtitle">Data sensor tersimpan di backend dan ditampilkan dari yang terbaru.</p>
      </header>

      <Card className="history-card gap-0">
        <CardHeader className="history-card-header">
          <div className="history-title-group">
            <span className="history-icon"><HistoryIcon size={20} aria-hidden="true" /></span>
            <div>
              <CardTitle>Riwayat sensor</CardTitle>
              <p className="history-description">Data disimpan tanpa batas retensi.</p>
            </div>
          </div>
          <Badge variant="outline">{readings.length} dimuat</Badge>
        </CardHeader>
        <CardContent className="history-card-content">
          {error && (
            <div className="history-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadPage(readings.length ? nextCursor : null)}
                disabled={loading}
              >
                Coba lagi
              </Button>
            </div>
          )}

          {!readings.length && loading ? (
            <div className="history-state" role="status" aria-live="polite">
              <LoaderCircle className="animate-spin" size={22} aria-hidden="true" />
              <span>Memuat riwayat...</span>
            </div>
          ) : !readings.length && !error ? (
            <div className="history-state">
              <HistoryIcon size={24} aria-hidden="true" />
              <strong>Belum ada riwayat sensor</strong>
              <span>Data akan muncul setelah backend menerima pembacaan sensor.</span>
            </div>
          ) : readings.length > 0 ? (
            <>
              <div className="history-table-wrap">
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
                <span>Menampilkan {readings.length} pembacaan</span>
                {hasMore && (
                  <Button
                    variant="outline"
                    onClick={() => loadPage(nextCursor)}
                    disabled={loading}
                  >
                    {loading ? 'Memuat...' : 'Muat lebih banyak'}
                  </Button>
                )}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
