Kamu adalah senior frontend engineer. Tugasmu: meningkatkan kualitas UI/UX 
dashboard "Health Bike Monitoring" di workspace ini agar lebih mudah dibaca dan 
digunakan. JANGAN mengubah logika backend, endpoint API, atau format data yang 
sudah ada.

## Konteks aplikasi
Dashboard monitoring detak jantung dan lokasi sepeda secara real-time. Tema gelap 
dengan aksen hijau toska. Komponen saat ini:
- 3 kartu ringkasan: Detak Jantung (BPM), Baterai Alat (progress bar), Status Buzzer
- Panel "Grafik Detak Jantung" (line chart)
- Panel "Peta Lokasi Sepeda" (Leaflet + tile OpenStreetMap default)

## Langkah 0: Analisis dulu (jangan langsung edit)
1. Baca struktur proyek, package.json, dan file komponen utama. Identifikasi 
   framework, library grafik, library peta, dan cara styling (Tailwind/CSS biasa).
2. Pahami bagaimana data masuk (polling/WebSocket/MQTT/API) dan bentuk datanya.
3. Ringkas temuanmu dalam 5-8 baris dan daftar file yang akan kamu ubah. 
   Lanjutkan setelah itu, ikuti stack yang sudah ada. Jangan menambah library 
   baru kecuali benar-benar perlu, dan sebutkan alasannya.

## Masalah yang harus diperbaiki

### Prioritas 1: Akurasi status data (kritis)
1. Tambahkan state koneksi/data: `connecting`, `online`, `stale` (tidak ada data 
   baru > 10 detik), `offline`. Tampilkan badge status di header kanan atas 
   (titik warna + teks, mis. "Terhubung · diperbarui 2 dtk lalu").
2. Bedakan "belum ada data" dari nilai 0. Jika belum ada data, tampilkan `--` 
   berwarna abu-abu, bukan `0`. Berlaku untuk BPM dan baterai.
3. Status Buzzer dinamis dengan 4 keadaan, masing-masing dengan warna, ikon, dan 
   teks (jangan hanya warna):
   - Tidak ada data -> abu-abu, "OFFLINE"
   - Normal -> hijau, "NORMAL"
   - Peringatan -> kuning, "WASPADA"
   - Bahaya/buzzer aktif -> merah dengan animasi pulse, "BAHAYA"
   Gabungkan lingkaran dan teks menjadi satu indikator (ikon + teks berwarna) 
   karena sekarang redundan. Sesuaikan pemetaan state dengan data buzzer yang 
   sebenarnya dikirim alat.
4. Tambahkan timestamp "Terakhir diperbarui" yang update otomatis.

### Prioritas 2: Keterbacaan data
5. Warna angka BPM berdasarkan zona, jangan merah permanen:
   <60 biru/abu (rendah), 60-100 hijau (normal), 100-150 kuning (tinggi), 
   >150 merah (berisiko). Tampilkan label zona di samping angka. Letakkan 
   ambang di satu file konstanta (mis. `constants/heartRateZones`) agar mudah diubah.
6. Grafik detak jantung:
   - Empty state saat belum ada data ("Menunggu data detak jantung dari alat...") 
     dengan ikon.
   - Label sumbu Y ("BPM") dan sumbu X berisi waktu (HH:mm:ss).
   - Shaded band zona normal (60-100).
   - Tooltip saat hover menampilkan nilai BPM dan waktu.
   - Tampilkan ringkasan Min / Rata-rata / Maks dari data yang ditampilkan.
7. Baterai: warna dinamis (hijau >50%, kuning 20-50%, merah <20%), tambahkan 
   ikon baterai, dan teks peringatan "Segera isi daya" saat <20%. Tampilkan `--` 
   jika data belum ada.

### Prioritas 3: Peta
8. Marker lokasi sepeda yang jelas (ikon sepeda/pin berwarna dengan efek pulse), 
   bukan marker default yang tenggelam.
9. Ganti tile ke versi gelap (mis. CartoDB Dark Matter) agar serasi dengan tema, 
   dengan atribusi yang tetap tercantum.
10. Tambahkan tombol "Pusatkan ke sepeda", label "Lokasi diperbarui: <waktu>", 
    dan tampilan koordinat/alamat singkat di bawah peta.
11. Peta tidak boleh auto-recenter paksa saat pengguna sedang menggeser peta 
    secara manual.

### Prioritas 4: Layout, kontras, aksesibilitas
12. Naikkan kontras teks sekunder (label, subjudul, angka sumbu) hingga minimal 
    4.5:1 terhadap latar (WCAG AA).
13. Hierarki visual: kartu BPM dibuat paling dominan (lebih lebar atau angka lebih 
    besar); kartu baterai dan buzzer lebih ringkas.
14. Responsif: kartu ringkasan pakai grid `auto-fit, minmax(~260px, 1fr)`; grafik 
    dan peta jadi satu kolom di bawah ~900px. Samakan tinggi panel grafik dan peta 
    agar dashboard tidak terpotong. Uji di lebar 360px, 768px, 1280px.
15. Aksesibilitas: status tidak boleh bergantung pada warna saja (tambahkan ikon 
    + teks), beri `aria-label`/`role="status"` pada indikator, dan `aria-live="polite"` 
    pada nilai yang berubah.
16. Tambahkan loading skeleton untuk muatan pertama.

## Aturan pelaksanaan
- Kerjakan bertahap sesuai urutan prioritas. Setelah tiap prioritas selesai, 
  pastikan aplikasi tetap build dan jalan (`npm run build` / lint), lalu ringkas 
  perubahan sebelum lanjut.
- Pecah UI jadi komponen kecil yang reusable (mis. `StatusBadge`, `MetricCard`, 
  `HeartRateChart`, `BikeMap`) jika file saat ini terlalu besar, tanpa mengubah 
  perilaku yang sudah benar.
- Pertahankan palet dan gaya gelap yang sudah ada; definisikan warna status 
  sebagai design token (CSS variables atau konfigurasi Tailwind).
- Gunakan teks UI berbahasa Indonesia, konsisten dengan yang sudah ada.
- Tangani kasus tepi: data null/undefined, nilai di luar rentang, koneksi putus 
  lalu tersambung lagi, dan lokasi belum tersedia.
- Jangan hapus fitur yang sudah berfungsi. Jika ada keputusan yang ambigu 
  (mis. nilai ambang atau format data buzzer), buat asumsi yang masuk akal, 
  tandai dengan komentar `// ASUMSI:` dan sebutkan di ringkasan akhir.

## Output akhir
1. Daftar file yang diubah/ditambah beserta alasan singkat.
2. Ringkasan perbaikan per nomor di atas (selesai / sebagian / dilewati + alasan).
3. Daftar asumsi dan hal yang perlu saya verifikasi dengan alat asli.
4. Cara menjalankan dan menguji (termasuk cara mensimulasikan state offline, 
   BPM tinggi, dan baterai rendah).