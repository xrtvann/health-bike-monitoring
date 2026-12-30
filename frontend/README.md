# Health Bike Monitoring

Dashboard real-time Health Bike menggunakan Next.js App Router, Tailwind CSS v4, Chart.js, Leaflet, Supabase Auth/Postgres, dan MQTT.

## Persyaratan

- Node.js 24 LTS (versi proyek dicatat di `.nvmrc`)
- npm
- Project Supabase
- Broker MQTT privat yang memerlukan autentikasi

## Menjalankan lokal

1. Isi root `.env` memakai `.env.example` sebagai template: masukkan URL Supabase, satu server-only secret/service-role key, dan kredensial broker MQTT privat.
2. Isi `frontend/.env.local` memakai `frontend/.env.example` sebagai template: masukkan URL Supabase dan publishable key. Publishable key memang dapat dikirim ke browser; secret/service-role key tidak boleh diletakkan di file frontend atau variabel `NEXT_PUBLIC_*`.
3. Jalankan migrasi `supabase/migrations/20261229000000_private_user_sensor_data.sql` melalui Supabase SQL Editor.
4. Dari root repository, jalankan `npm install`; dari folder ini, jalankan `npm install`.
5. Jalankan backend dari root repository dengan `node server.js`.
6. Dari folder ini, jalankan `npm run dev` dan buka `http://localhost:3001`.
7. Untuk simulator, salin `.env.device.example` menjadi `.env.device`, isi hanya kredensial MQTT device dan ID perangkat, lalu jalankan `node --env-file=.env.device simulator.js` dari root repository.

Registrasi dan login memakai Supabase Auth. Email confirmation dan URL redirect perlu diatur pada pengaturan Auth project Supabase. Dashboard realtime dan riwayat membaca tabel Postgres dengan RLS; setiap perangkat harus didaftarkan ke satu pemilik sebelum datanya diterima. Ambil UUID user dari Supabase Auth lalu jalankan, sebagai admin, perintah seperti:

```sql
insert into public.devices (device_id, owner_id, name)
values ('bike-001', '<UUID_USER_SUPABASE>', 'Sepeda saya');
```

Publisher mengirim ke topik `healthbike/sensor/bike-001`. Backend mengabaikan perangkat yang belum terdaftar. Jangan gunakan broker MQTT publik untuk data kesehatan/lokasi.

## Build produksi

Jalankan `npm run lint` dan `npm run build`, kemudian `npm start`. Server Next.js berjalan pada port `3001`; worker MQTT/Supabase dijalankan terpisah dengan `node server.js`.

Data lama di SQLite tidak dimigrasikan atau ditampilkan karena belum memiliki informasi pemilik. Akun lama harus mendaftar ke Supabase Auth lagi; jangan menyalin hash password lokal ke Supabase tanpa prosedur migrasi hash yang telah diverifikasi. Pastikan `.env` dan `.env.device` tidak masuk Git serta gunakan HTTPS dan broker MQTT privat pada deployment.
