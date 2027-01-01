'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  History as HistoryIcon,
  LoaderCircle
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { formatDateTime } from '../../lib/preferences';
import { usePreferences } from '../preferences/PreferencesProvider';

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

async function fetchHistoryPage({ page = 1, range = {}, signal } = {}) {
  const url = new URL('/api/history', window.location.origin);
  url.searchParams.set('limit', String(PAGE_SIZE));
  url.searchParams.set('page', String(page));
  if (range.from) url.searchParams.set('start', localDateStart(range.from));
  if (range.to) url.searchParams.set('end', localDateStart(range.to, 1));

  const response = await fetch(url, { credentials: 'include', signal });
  if (!response.ok) {
    throw new Error(`Riwayat gagal dimuat (HTTP ${response.status}).`);
  }

  const result = await response.json();
  if (!Array.isArray(result.items)
    || !Number.isInteger(result.totalCount)
    || result.totalCount < 0
    || !Number.isInteger(result.page)
    || result.page < 1
    || !Number.isInteger(result.pageSize)
    || result.pageSize !== PAGE_SIZE
    || !Number.isInteger(result.totalPages)
    || result.totalPages < 0
    || result.totalPages !== Math.ceil(result.totalCount / result.pageSize)
    || result.items.length > result.pageSize) {
    throw new Error('Format respons riwayat tidak valid.');
  }
  return result;
}

function getPageItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'end-ellipsis', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, 'start-ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'start-ellipsis', currentPage - 1, currentPage, currentPage + 1, 'end-ellipsis', totalPages];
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
  const { timeFormat } = usePreferences();
  const [readings, setReadings] = useState([]);
  const [totalCount, setTotalCount] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedRange, setAppliedRange] = useState({ from: '', to: '' });
  const lastRequest = useRef({ pageNumber: 1, range: { from: '', to: '' } });
  const tableWrap = useRef(null);

  const loadPage = useCallback(async ({ pageNumber = 1, range = appliedRange } = {}) => {
    setLoading(true);
    setError('');
    setFilterError('');
    try {
      lastRequest.current = { pageNumber, range };
      let result = await fetchHistoryPage({ page: pageNumber, range });
      const lastAvailablePage = Math.max(1, result.totalPages);
      if (pageNumber > lastAvailablePage) {
        lastRequest.current = { pageNumber: lastAvailablePage, range };
        result = await fetchHistoryPage({ page: lastAvailablePage, range });
      }

      setReadings(result.items);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
      setPage(result.page);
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
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages);
        setPage(result.page);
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

  const firstVisibleRow = totalCount ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastVisibleRow = totalCount ? Math.min(page * PAGE_SIZE, totalCount) : 0;
  const pageItems = getPageItems(page, totalPages);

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
          <Badge variant="outline">
            {totalCount === null ? 'Memuat...' : `${totalCount.toLocaleString('id-ID')} data`}
          </Badge>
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
                        <td>{formatDateTime(reading.receivedAt, timeFormat)}</td>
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
                <p className="history-pagination-summary" role="status" aria-live="polite">
                  {loading
                    ? 'Memuat halaman...'
                    : `Menampilkan ${firstVisibleRow.toLocaleString('id-ID')}–${lastVisibleRow.toLocaleString('id-ID')} dari ${totalCount.toLocaleString('id-ID')} data · Halaman ${page} dari ${totalPages}`}
                </p>
                <nav className="history-pagination-actions" aria-label="Pagination riwayat">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Halaman pertama"
                    title="Halaman pertama"
                    onClick={() => loadPage({ pageNumber: 1 })}
                    disabled={loading || page <= 1}
                  >
                    <ChevronsLeft aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Halaman sebelumnya"
                    title="Halaman sebelumnya"
                    onClick={() => loadPage({ pageNumber: page - 1 })}
                    disabled={loading || page <= 1}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  {pageItems.map((item) => Number.isInteger(item) ? (
                    <Button
                      key={item}
                      type="button"
                      variant={item === page ? 'default' : 'outline'}
                      size="icon-sm"
                      aria-label={`Halaman ${item}`}
                      aria-current={item === page ? 'page' : undefined}
                      onClick={() => loadPage({ pageNumber: item })}
                      disabled={loading || item === page}
                    >
                      {item}
                    </Button>
                  ) : (
                    <span key={item} className="history-pagination-ellipsis" aria-hidden="true">
                      …
                    </span>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Halaman berikutnya"
                    title="Halaman berikutnya"
                    onClick={() => loadPage({ pageNumber: page + 1 })}
                    disabled={loading || page >= totalPages}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Halaman terakhir"
                    title="Halaman terakhir"
                    onClick={() => loadPage({ pageNumber: totalPages })}
                    disabled={loading || page >= totalPages}
                  >
                    <ChevronsRight aria-hidden="true" />
                  </Button>
                </nav>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
