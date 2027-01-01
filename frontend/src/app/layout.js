import '@fontsource-variable/inter/wght.css';
import './globals.css';
import { cookies } from 'next/headers';
import AppShell from '../components/layout/AppShell';
import { DEFAULT_THEME, isValidTheme, THEME_COOKIE_NAME } from '../lib/preferences';

export const metadata = {
  title: 'Health Bike Monitoring',
  description: 'Monitoring detak jantung dan lokasi sepeda secara real-time.'
};

export default async function RootLayout({ children }) {
  const cookieStore = await cookies();
  const storedTheme = cookieStore.get(THEME_COOKIE_NAME)?.value;
  const theme = isValidTheme(storedTheme) ? storedTheme : DEFAULT_THEME;

  return (
    <html lang="id" className={theme === 'dark' ? 'dark' : undefined} style={{ colorScheme: theme }}>
      <body>
        <AppShell initialTheme={theme}>{children}</AppShell>
      </body>
    </html>
  );
}
