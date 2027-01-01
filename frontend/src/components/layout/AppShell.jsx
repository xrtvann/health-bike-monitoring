'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Activity, History, LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { isAuthSessionMissingError } from '../../lib/supabase/authSession';
import { PreferencesProvider } from '../preferences/PreferencesProvider';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger
} from '../ui/sidebar';

const navigationItems = [
  { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/history', label: 'Riwayat', Icon: History },
  { href: '/settings', label: 'Pengaturan', Icon: Settings }
];

export default function AppShell({ children, initialTheme }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeItem = navigationItems.find(({ href }) => pathname === href) || navigationItems[0];
  const authPage = ['/signin', '/signup', '/forgot-password', '/reset-password'].includes(pathname);
  const [authResult, setAuthResult] = useState(null);

  useEffect(() => {
    if (authPage) return undefined;

    let active = true;
    let authEventVersion = 0;
    let initialAuthEventVersion = 0;
    let subscription;
    Promise.resolve().then(() => {
      if (!active) return null;
      const supabase = createClient();
      initialAuthEventVersion = authEventVersion;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active || event === 'INITIAL_SESSION') return;
        authEventVersion += 1;
        if (event === 'SIGNED_OUT') {
          setAuthResult(null);
          router.replace('/signin');
          return;
        }
        if (session?.user) {
          setAuthResult({
            status: 'authenticated',
            user: {
              id: session.user.id,
              name: session.user.user_metadata?.name || '',
              email: session.user.email || ''
            }
          });
        }
      });
      subscription = data.subscription;
      return supabase.auth.getUser();
    })
      .then((result) => {
        if (!active || !result || authEventVersion !== initialAuthEventVersion) return;
        const { data, error } = result;
        if (isAuthSessionMissingError(error) || (!error && !data.user)) {
          router.replace('/signin');
          return;
        }
        if (error) throw error;
        setAuthResult({
          status: 'authenticated',
          user: {
            id: data.user.id,
            name: data.user.user_metadata?.name || '',
            email: data.user.email || ''
          }
        });
      })
      .catch((error) => {
        if (active && authEventVersion === initialAuthEventVersion) {
          setAuthResult({
            status: 'error',
            error: error instanceof Error ? error.message : 'Sesi login gagal diperiksa.'
          });
        }
      });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [authPage, router]);

  const authStatus = authResult?.status || 'checking';
  const authError = authResult?.error || '';
  const user = authResult?.user || null;

  async function handleSignout() {
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      setAuthResult(null);
      router.replace('/signin');
      router.refresh();
    } catch (error) {
      setAuthResult({
        status: 'authenticated',
        user,
        error: error instanceof Error ? error.message : 'Gagal keluar dari akun.'
      });
    }
  }

  if (authPage) return <main className="auth-page">{children}</main>;
  if (authStatus !== 'authenticated') {
    return (
      <main className="auth-guard" role={authStatus === 'error' ? 'alert' : 'status'}>
        {authStatus === 'error' ? (
          <>
            <p>{authError}</p>
            <button type="button" onClick={() => window.location.reload()}>Coba lagi</button>
          </>
        ) : 'Memeriksa sesi login...'}
      </main>
    );
  }

  return (
    <PreferencesProvider key={user.id} userId={user.id} initialTheme={initialTheme}>
      <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Link className="app-brand" href="/dashboard">
            <span className="app-brand-icon"><Activity size={21} aria-hidden="true" /></span>
            <span className="app-brand-copy">
              <strong>Health Bike</strong>
              <span>MONITORING</span>
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <nav aria-label="Menu utama">
            <SidebarGroup>
              <SidebarGroupLabel>Menu utama</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navigationItems.map(({ href, label, Icon }) => {
                    const isActive = pathname === href;
                    return (
                      <SidebarMenuItem key={href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={label}>
                          <Link href={href} aria-current={isActive ? 'page' : undefined}>
                            <Icon aria-hidden="true" />
                            <span>{label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </nav>
        </SidebarContent>
        <SidebarFooter>
          <div className="sidebar-account">
            <button className="sidebar-signout" type="button" onClick={handleSignout}>
              <LogOut size={15} aria-hidden="true" />
              <span>Keluar</span>
            </button>
            {authError && <span className="sidebar-signout-error" role="alert">{authError}</span>}
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <header className="app-topbar">
          <SidebarTrigger aria-label="Buka atau ciutkan sidebar" />
          <span>{activeItem.label}</span>
        </header>
        {children}
      </SidebarInset>
      </SidebarProvider>
    </PreferencesProvider>
  );
}
