# Kue BiNur

Website usaha kue tradisional rumahan di Belilas. Pengunjung memilih kue, mengisi keranjang, lalu mengirim pesanan lewat WhatsApp.

**[Buka situs](https://ramdanskuy.github.io/nurbakery/)**

![Halaman beranda Kue BiNur](docs/cover.webp)

## Fitur

- **Keranjang belanja** yang tersimpan di browser, jadi isinya tidak hilang saat halaman dimuat ulang.
- **Pesan lewat WhatsApp:** daftar produk, total, nama, tanggal, jam, dan cara terima (ambil sendiri atau diantar) sudah tersusun di dalam pesan.
- **Paket acara:** pembeli mengisi jumlah tamu dan memilih kue, lalu jumlah biji dan totalnya terhitung otomatis dan masuk ke keranjang.
- **Pencarian produk** dengan kata kunci, misalnya "ketan" untuk menemukan jajanan pasar.
- **Status buka atau tutup** yang mengikuti jam toko dalam WIB.
- **Aksesibilitas:** perubahan keranjang dibacakan oleh pembaca layar, dan animasi dimatikan jika pengunjung memilih "kurangi gerakan" di perangkatnya.

## Teknologi

HTML, CSS, dan JavaScript tanpa framework atau proses build. Setiap push ke `main` otomatis diterbitkan ke GitHub Pages lewat GitHub Actions.

## Menjalankan di komputer sendiri

```bash
git clone https://github.com/Ramdanskuy/nurbakery.git
```

Buka `index.html` di browser. Tidak ada yang perlu dipasang.

## Mengubah isi toko

| Yang diubah | Tempatnya |
| :-- | :-- |
| Nomor WhatsApp dan jam buka | Bagian `PENGATURAN` di awal `js/script.js` |
| Produk dan harga | Kartu produk di `index.html` |

Untuk mengganti harga, ubah `data-price` dan teks harga di kartu yang sama. Jika `data-price` dikosongkan, produk ditandai sebagai harga yang perlu ditanyakan.

## Pembuat

[Muhammad Ramdan](https://github.com/Ramdanskuy)
