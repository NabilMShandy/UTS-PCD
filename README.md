# Eksperimen Pengolahan Citra Tanaman

Praktikum Pengolahan Citra Digital (PCD) · Kelompok 2A

Aplikasi ini digunakan untuk mengolah foto tanaman, mengamati nilai warna piksel, dan membandingkan hasil pengolahan serta ukuran berkas gambar. Pengolahan berjalan secara lokal di browser menggunakan JavaScript dan HTML Canvas.

## Mulai di browser

1. Buka [`index.html`](index.html) di Chrome atau Edge. Mode ini tidak memerlukan server, Python, atau instalasi pustaka.
2. Pilih satu atau beberapa foto JPEG atau PNG. Untuk eksperimen kelompok, gunakan minimal 15 foto.
3. Pilih foto dari daftar, isi metadata seperti objek, kamera, dan kondisi pencahayaan, lalu klik **Simpan metadata**.
4. Pilih operasi dan parameternya, lalu klik **Terapkan pada foto asli**. Bandingkan citra dan histogram sebelum dan sesudah pengolahan.
5. Ekspor CSV, gambar, dan grafik yang diperlukan sebelum menutup atau memuat ulang halaman. Data sesi disimpan di memori tab.

## Alur eksperimen

| Pengamatan | Cara menjalankan |
| --- | --- |
| Sampling dan kuantisasi | Uji skala 100%, 50%, 25%, dan 10%. Untuk kuantisasi grayscale, tersedia 256, 128, 64, 16, 4, dan 2 tingkat. |
| Operasi dasar | Jalankan grayscale, negatif RGB, brightening dengan nilai 30, 60, dan 90, serta histogram equalization. Unduh hasil PNG, histogram, dan CSV eksperimen jika diperlukan. |
| Kanal warna | Tampilkan kanal R, G, B, H, S, dan I satu per satu. Kanal H, S, dan I ditampilkan dalam grayscale. |
| Pengamatan piksel | Ubah label dari `T1` sampai `T5` sebelum memilih masing-masing titik pada citra asli. Pilih bagian daun yang sebanding pada tiap foto, lalu ekspor tabel RGB/HSI dan grafik. Klik ulang dengan label yang sama untuk mengganti titik pada foto tersebut. |
| Perbandingan format | Klik **Buat JPEG, PNG, TIFF**, lalu bandingkan gambar dan ukuran berkas yang tercatat. JPEG memakai kualitas 0,9, PNG menggunakan kompresi lossless, dan TIFF menyimpan RGB 8-bit tanpa kompresi. |
| Konversi CMY/CMYK | Klik piksel pada citra asli untuk melihat konversi ideal CMY/CMYK dan matriks grayscale 5 × 5 di sekitar titik tersebut. |

Setiap operasi dimulai dari citra asli. Hue pada piksel akromatik tidak terdefinisi dan ditampilkan hitam pada visualisasi kanal H. Jika foto diambil dengan kondisi pencahayaan dan kamera yang tidak dikontrol, gunakan hasilnya untuk perbandingan deskriptif.

## Menjalankan batch

Mode batch menggunakan Python dan Playwright untuk menjalankan 20 operasi per foto di Chromium melalui handler JavaScript yang sama dengan aplikasi browser. Pengaturan batch menguji kuantisasi 256, 64, 16, dan 4 tingkat.

Siapkan salinan berkas program dan dataset dalam struktur berikut. `run_batch.py` mencari dataset satu tingkat di atas folder `program`. Dataset dan koordinat titik perlu disiapkan terpisah.

```text
folder-eksperimen/
├── program/
│   ├── index.html
│   ├── script.js
│   ├── batch.js
│   ├── style.css
│   └── run_batch.py
├── dataset/
│   ├── metadata.json
│   ├── points.json
│   └── foto sesuai nama dalam metadata.json
└── hasil/  (dibuat saat batch berjalan)
```

- `metadata.json` berisi daftar objek foto. Skrip membaca setidaknya kunci `id`, `input`, `exif_model`, dan `original_format`. Kunci `input` berisi nama berkas foto JPEG atau PNG dalam folder `dataset/`.
- `points.json` memetakan setiap ID foto ke daftar pasangan koordinat `[x, y]` dalam rentang 0–1. Urutan pasangan menentukan label `T1`, `T2`, dan seterusnya. Contohnya, `{"P01": [[0.5, 0.5]]}` memilih satu titik di tengah foto `P01`.
- Gunakan salinan metadata bila ingin menyimpan data sumber. Skrip menulis ulang `metadata.json` setelah menormalkan beberapa nilai EXIF dan format berkas.

Jalankan perintah berikut dari `folder-eksperimen/`.

```powershell
python -m pip install playwright
python -m playwright install chromium
python -X utf8 program/run_batch.py
```

Hasil tiap foto disimpan sebagai `hasil/<ID>.json` dan pratinjau PNG ditulis ke `hasil/<ID>/`. Skrip melewati foto yang sudah memiliki berkas JSON hasil.

## Berkas utama

| Berkas | Peran |
| --- | --- |
| [`index.html`](index.html) | Antarmuka untuk memilih foto, mengolah citra, dan mengunduh hasil. |
| [`style.css`](style.css) | Tata letak dan tampilan aplikasi. |
| [`script.js`](script.js) | Operasi citra, histogram, pengamatan piksel, dan ekspor. |
| [`batch.js`](batch.js) | Menjalankan rangkaian operasi dan mengumpulkan hasil tiap foto. |
| [`run_batch.py`](run_batch.py) | Membaca dataset, menjalankan Chromium, dan menyimpan hasil batch. |

## Penyusun

**Disusun oleh: Kelompok 2A Pengolahan Citra Digital**

- **Kineta Adria Candra Kinanti - 2517051015**
- **Talitha Reva Nabila - 2517051020**
- **Chalilaika Novikri - 2517051026**
- **Nabil Muhammad Shandy - 2517051032**
- **Jilan Khafi Dalal - 2517051048**
