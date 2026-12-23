# Digital Report Sayyida — Dashboard modular

## Struktur
- `dashboard.html` — markup dashboard sahaja (tidak mengubah halaman login).
- `css/dashboard.css` — seluruh gaya dashboard responsif.
- `js/dashboard.js` — pemeriksaan sesi Supabase, profil, grafik, dan interaksi dashboard.

## Cara memasang di GitHub
Upload ketiga file/folder ini ke root repository dengan struktur yang sama:
- `dashboard.html`
- `css/dashboard.css`
- `js/dashboard.js`

Jangan overwrite `index.html` dengan `dashboard.html`.

## Sambungkan login lama ke dashboard baru
Di `index.html`, cari fungsi `openDashboard(user)` yang saat ini mengisi `accountEmail` dan `accountId`, lalu menampilkan `appScreen`.

Ganti isi fungsi itu saja dengan:

```js
function openDashboard(user) {
  if (!user) return;
  window.location.href = "dashboard.html";
}
```

Jangan menghapus fungsi login, register, lupa password, konfigurasi Supabase, maupun pemeriksaan sesi lainnya di `index.html`.

## Catatan integrasi data
Dashboard ini menggunakan Supabase Auth yang sama dengan `index.html`. Pemeriksaan sesi, nama akun, ganti nama, ganti password, logout, dan layout sudah disiapkan.

Angka Cash, Saldo, jumlah transaksi, perbandingan kemarin, dan grafik belum di-query dari database karena nama tabel serta kolom laporan Supabase belum diberikan/diperiksa. Dashboard sengaja tidak memakai angka contoh. Fungsi `loadDashboardData()` di `js/dashboard.js` adalah titik integrasi setelah skema tabel dikonfirmasi.

Foto profil untuk sementara disimpan lokal per akun/perangkat. Agar foto sama di semua perangkat, tahap berikutnya perlu Supabase Storage dan aturan aksesnya.

Menu Database, Tambah Transaksi, Report, dan Loan diarahkan ke file halaman terpisah yang akan dibuat pada tahap masing-masing.
