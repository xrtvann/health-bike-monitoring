import '@fontsource-variable/inter/wght.css';
import './globals.css';

export const metadata = {
  title: 'Health Bike Monitoring',
  description: 'Monitoring detak jantung dan lokasi sepeda secara real-time.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
