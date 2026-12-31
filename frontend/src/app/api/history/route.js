import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { isAuthSessionMissingError } from '../../../lib/supabase/authSession';
import {
  buildHistoryCursorFilter,
  isValidHistoryTimestamp,
  parseHistoryCursor
} from '../../../lib/historyPagination';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const rawLimit = url.searchParams.get('limit');
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  const rawCursor = url.searchParams.get('cursor');
  const cursor = rawCursor === null ? null : parseHistoryCursor(rawCursor);
  const direction = url.searchParams.get('direction') || 'older';
  const start = url.searchParams.get('start');
  const end = url.searchParams.get('end');

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json(
      { error: 'Parameter limit harus berupa bilangan antara 1 dan 100.' },
      { status: 400 }
    );
  }
  if ((rawCursor !== null && !cursor)
    || !['older', 'newer'].includes(direction)
    || (direction === 'newer' && !cursor)) {
    return NextResponse.json({ error: 'Parameter cursor tidak valid.' }, { status: 400 });
  }
  if ((start !== null && !isValidHistoryTimestamp(start))
    || (end !== null && !isValidHistoryTimestamp(end))
    || (start !== null && end !== null && Date.parse(start) >= Date.parse(end))) {
    return NextResponse.json({ error: 'Rentang tanggal riwayat tidak valid.' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (isAuthSessionMissingError(authError)) {
      return NextResponse.json({ error: 'Sesi login tidak valid.' }, { status: 401 });
    }
    if (authError) throw authError;
    if (!user) {
      return NextResponse.json({ error: 'Sesi login tidak valid.' }, { status: 401 });
    }

    let query = supabase
      .from('sensor_readings')
      .select('id, received_at, payload')
      .eq('owner_id', user.id)
      .order('received_at', { ascending: direction === 'newer' })
      .order('id', { ascending: direction === 'newer' })
      .limit(limit + 1);
    if (start !== null) query = query.gte('received_at', start);
    if (end !== null) query = query.lt('received_at', end);
    if (cursor) {
      query = query.or(buildHistoryCursorFilter(cursor, direction));
    }

    const { data, error } = await query;
    if (error) throw error;

    const hasMoreInDirection = data.length > limit;
    const pageRows = direction === 'newer'
      ? data.slice(0, limit).reverse()
      : data.slice(0, limit);
    const items = pageRows.map((row) => ({
      id: String(row.id),
      receivedAt: row.received_at,
      data: row.payload
    }));

    return NextResponse.json({
      items,
      hasOlder: direction === 'newer' ? Boolean(cursor && items.length) : hasMoreInDirection,
      hasNewer: direction === 'older' ? Boolean(cursor && items.length) : hasMoreInDirection
    });
  } catch (error) {
    console.error('Gagal membaca riwayat sensor privat:', error.message);
    return NextResponse.json({ error: 'Riwayat sensor gagal dimuat.' }, { status: 500 });
  }
}
