import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { isAuthSessionMissingError } from '../../../lib/supabase/authSession';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const rawLimit = url.searchParams.get('limit');
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  const cursor = url.searchParams.get('cursor');

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json(
      { error: 'Parameter limit harus berupa bilangan antara 1 dan 100.' },
      { status: 400 }
    );
  }
  const maxCursor = 9223372036854775807n;
  if (cursor !== null
    && (!/^[1-9]\d{0,18}$/.test(cursor) || BigInt(cursor) > maxCursor)) {
    return NextResponse.json({ error: 'Parameter cursor tidak valid.' }, { status: 400 });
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
      .order('id', { ascending: false })
      .limit(limit + 1);
    if (cursor !== null) query = query.lt('id', cursor);

    const { data, error } = await query;
    if (error) throw error;

    const hasMore = data.length > limit;
    const items = data.slice(0, limit).map((row) => ({
      id: String(row.id),
      receivedAt: Date.parse(row.received_at),
      data: row.payload
    }));

    return NextResponse.json({
      items,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1].id : null
    });
  } catch (error) {
    console.error('Gagal membaca riwayat sensor privat:', error.message);
    return NextResponse.json({ error: 'Riwayat sensor gagal dimuat.' }, { status: 500 });
  }
}
