# DK Mini 4WD

Game simulasi balap mini 4WD "damper style" yang berjalan di browser: garasi untuk menyetel mobil, lobby, time attack, balapan cepat, dan editor lintasan.

Situsnya statis: HTML, CSS, dan JavaScript biasa. Tidak ada backend, tidak ada database, dan tidak ada proses build.

## Isi repo

| Lokasi | Isi |
| --- | --- |
| `public/` | Seluruh game. Folder inilah yang dilayani web server. |
| `public/index.html` | Halaman game. |
| `public/style.css` | Tampilan. |
| `public/js/` | Kode game (lihat urutan di bawah). |
| `public/audio/` | Efek suara. |
| `deploy/nginx.conf` | Contoh konfigurasi nginx. |

Urutan skrip di `index.html` penting, karena semuanya skrip biasa yang berbagi variabel global:

`three.min.js` → `data.js` → `plat.js` → `track.js` → `sim.js` → `world.js` → `grafis.js` → `ui.js`

- `data.js`: data part (dinamo, gir, roller, pemberat, ban) dan setelan bawaan
- `plat.js`: bentuk plat dan sasis
- `track.js`: keping lintasan dan layout bawaan
- `sim.js`: fisika dan cek regulasi
- `world.js`: model 3D mobil dan lintasan
- `grafis.js`: pilihan kualitas grafis
- `ui.js`: garasi, lobby, balapan, suara, simpanan

## Menjalankan di komputer sendiri

```bash
cd public
python3 -m http.server 8080
```

Lalu buka `http://localhost:8080`. Jangan membuka `index.html` langsung dari folder (`file://`): efek suara dimuat lewat `fetch`, jadi perlu web server.

## Memasang di VPS (nginx)

```bash
sudo apt install -y nginx git
sudo git clone https://github.com/madeblanka/DK-MINI-4WD.git /var/www/dk-mini-4wd
sudo cp /var/www/dk-mini-4wd/deploy/nginx.conf /etc/nginx/sites-available/dk-mini-4wd
sudo nano /etc/nginx/sites-available/dk-mini-4wd      # ganti server_name
sudo ln -s /etc/nginx/sites-available/dk-mini-4wd /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Catatan pemasangan:

- Arahkan `root` ke folder `public`, bukan ke akar repo, supaya folder `.git` tidak ikut terbuka ke internet.
- Repo ini publik, jadi `git clone` di VPS tidak perlu login. Kalau suatu saat dijadikan privat, tambahkan akun GitHub pengelola VPS sebagai collaborator atau pasang deploy key.
- HTTPS tidak wajib untuk game ini. Kalau memakai domain, `sudo certbot --nginx` sudah cukup.
- Web server lain (Apache, Caddy) juga bisa: cukup layani folder `public` sebagai situs statis.

Memperbarui game di VPS:

```bash
cd /var/www/dk-mini-4wd && sudo git pull
```

## Yang perlu diketahui

- Browser pemain perlu internet ke dua alamat luar: three.js 0.150.0 dari `cdn.jsdelivr.net` dan font Kanit dari `fonts.googleapis.com`. Kalau ingin tanpa CDN, simpan `three.min.js` versi 0.150.0 di `public/js/` dan ganti satu baris `<script>` di `index.html`.
- Data pemain (garasi, rekor, lintasan buatan, pengaturan) disimpan di `localStorage` browser masing-masing dengan kunci `dkmini4wd`. Tidak ada data yang dikirim ke server. Akibatnya, data tidak ikut pindah kalau alamat situs berubah atau pemain berganti browser.
- Game tidak memakai cookie dan tidak punya akun.

## Cek cepat setelah mengubah kode

```bash
cd public
cat js/data.js js/plat.js js/track.js js/sim.js js/world.js js/grafis.js js/ui.js > /tmp/semua.js && node --check /tmp/semua.js
```

Perintah ini hanya memeriksa sintaks. Setelah itu buka game di browser dan coba satu balapan.

## Sumber dan hak

- Game ini tidak berafiliasi dengan Tamiya. Nama produk dipakai untuk menyebut part aslinya dan adalah merek milik pemiliknya masing-masing. Tidak ada logo Tamiya di dalam game, dan bodi mobil adalah rancangan sendiri.
- Suara dinamo, ban, dan roller disintesis; suara benturan, penonton, dan tepuk tangan berasal dari rekaman bebas pakai.
- Sumber data dan rumus tercantum di dalam game, di bagian keterangan.
- Lisensi belum ditentukan. Sampai ada berkas `LICENSE`, seluruh hak ada pada pemilik repo.
