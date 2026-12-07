# Health Bike Monitoring

Dashboard real-time Health Bike menggunakan Next.js App Router, shadcn/ui, Tailwind CSS v4, Chart.js, Leaflet, dan Socket.IO.

## Persyaratan

- Node.js 24 LTS (versi proyek dicatat di `.nvmrc`)
- npm
- Backend Express/Socket.IO tersedia di `http://localhost:3000`

## Menjalankan lokal

1. Salin `.env.example` menjadi `.env.local` bila backend tidak berjalan pada alamat default. Isi `NEXT_PUBLIC_SOCKET_URL` dengan URL backend Socket.IO yang dapat dijangkau browser.
2. Dari folder ini, jalankan `npm install`.
3. Jalankan backend dari root repository dengan `node server.js`.
4. Jalankan dashboard dengan `npm run dev`, lalu buka `http://localhost:3001`.
5. Untuk data simulasi, jalankan `node simulator.js` dari root repository.

## Build produksi

Jalankan `npm run lint` dan `npm run build`, kemudian `npm start`. Server Next.js berjalan pada port `3001`; service Express/Socket.IO tetap berjalan terpisah pada port `3000`.

Jangan gunakan `localhost` pada `NEXT_PUBLIC_SOCKET_URL` untuk deployment apabila browser pengguna tidak berjalan pada mesin yang sama dengan backend. Gunakan URL backend publik yang benar dan HTTPS/WSS.
