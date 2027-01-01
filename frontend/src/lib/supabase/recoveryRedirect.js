export function getTrustedAppOrigin(requestUrl, configuredAppUrl, isDevelopment) {
  if (!configuredAppUrl) {
    if (isDevelopment) return new URL(requestUrl).origin;
    throw new Error('NEXT_PUBLIC_APP_URL wajib diatur untuk callback autentikasi produksi.');
  }

  const appUrl = new URL(configuredAppUrl);
  const isLocalDevelopmentUrl = isDevelopment
    && appUrl.protocol === 'http:'
    && ['localhost', '127.0.0.1'].includes(appUrl.hostname);
  if (appUrl.protocol !== 'https:' && !isLocalDevelopmentUrl) {
    throw new Error('NEXT_PUBLIC_APP_URL harus menggunakan HTTPS di luar pengembangan lokal.');
  }
  if (appUrl.username || appUrl.password || appUrl.pathname !== '/' || appUrl.search || appUrl.hash) {
    throw new Error('NEXT_PUBLIC_APP_URL harus berupa origin tanpa kredensial, path, query, atau fragment.');
  }

  return new URL(requestUrl).origin === appUrl.origin ? appUrl.origin : null;
}
