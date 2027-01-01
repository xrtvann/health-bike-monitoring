import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { isAuthSessionMissingError } from '../../../lib/supabase/authSession';
import { isValidHistoryTimestamp } from '../../../lib/historyPagination';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const rawLimit = url.searchParams.get('limit');
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  const rawPage = url.searchParams.get('page');
  const page = rawPage === null ? 1 : Number(rawPage);
  const start = url.searchParams.get('start');
  const end = url.searchParams.get('end');

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json(
      { error: 'Parameter limit harus berupa bilangan antara 1 dan 100.' },
      { status: 400 }
    );
  }
  if (!Number.isSafeInteger(page) || page < 1
    || !Number.isSafeInteger((page - 1) * limit)
    || !Number.isSafeInteger(page * limit - 1)) {
    return NextResponse.json({ error: 'Parameter halaman tidak valid.' }, { status: 400 });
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
      .select('id, received_at, payload', { count: 'exact' })
      .eq('owner_id', user.id)
      .order('received_at', { ascending: false })
      .order('id', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);
    if (start !== null) query = query.gte('received_at', start);
    if (end !== null) query = query.lt('received_at', end);

    const { data, count, error } = await query;
    if (error) throw error;
    if (!Array.isArray(data) || !Number.isInteger(count) || count < 0) {
      throw new Error('Jumlah total riwayat tidak valid.');
    }

    const items = data.map((row) => ({
      id: String(row.id),
      receivedAt: row.received_at,
      data: row.payload
    }));

    return NextResponse.json({
      items,
      totalCount: count,
      page,
      pageSize: limit,
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Gagal membaca riwayat sensor privat:', error.message);
    return NextResponse.json({ error: 'Riwayat sensor gagal dimuat.' }, { status: 500 });
  }
}
