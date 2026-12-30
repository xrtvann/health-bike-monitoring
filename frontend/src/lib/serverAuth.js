import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import { isAuthSessionMissingError } from './supabase/authSession';

export async function requireAuth() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (isAuthSessionMissingError(error)) redirect('/signin');
  if (error) throw new Error(`Pemeriksaan sesi Supabase gagal: ${error.message}`);
  if (!user) redirect('/signin');

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('name')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw new Error(`Profil akun gagal dimuat: ${profileError.message}`);

  return {
    id: user.id,
    name: profile?.name || user.user_metadata?.name || '',
    email: user.email || ''
  };
}
