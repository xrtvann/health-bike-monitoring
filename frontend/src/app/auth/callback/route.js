import { NextResponse } from 'next/server';
import { getTrustedAppOrigin } from '../../../lib/supabase/recoveryRedirect';
import { createClient } from '../../../lib/supabase/server';

function redirectToResetPassword(origin, failed = false) {
  const destination = new URL('/reset-password', origin);
  if (failed) destination.searchParams.set('recovery', 'failed');
  const response = NextResponse.redirect(destination);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function GET(request) {
  const origin = getTrustedAppOrigin(
    request.url,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NODE_ENV === 'development'
  );
  if (!origin) {
    return new Response(null, {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store' }
    });
  }

  const code = new URL(request.url).searchParams.get('code');
  if (!code) return redirectToResetPassword(origin, true);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return redirectToResetPassword(origin, Boolean(error));
}
