# Panduan Testing API dengan Swagger

Dokumen ini menjelaskan cara mencoba endpoint backend ASETKITA Semarang melalui Swagger UI di lingkungan lokal.

## 1. Siapkan backend

Pastikan PostgreSQL aktif, file `backend/.env` sudah diisi sesuai [panduan environment](ENV.md), migrasi database selesai, dan data contoh sudah tersedia bila diperlukan.

Dari root repository, jalankan:

```powershell
cd backend
bun install
bun run migrate
bun run seed
bun run start:dev
```

`bun run seed` mengisi data contoh dan dapat mengosongkan beberapa tabel transaksi lokal. Lewati langkah tersebut jika tidak ingin mengganti data yang ada. Detailnya ada di [SEED.md](SEED.md).

Setelah backend berjalan, buka Swagger UI:

**http://localhost:3000/api/docs**

Spesifikasi OpenAPI tersedia di **http://localhost:3000/api/docs-json**. Jika port di `.env` berbeda dari `3000`, sesuaikan alamatnya.

## 2. Cek backend

Di Swagger UI, buka tag **Health**, pilih `GET /api/v1/health`, klik **Try it out**, lalu **Execute**. Respons berhasil biasanya berisi `data.status` bernilai `ok`.

## 3. Login dan otorisasi

1. Buka tag **Auth**, lalu `POST /api/v1/auth/login`.
2. Klik **Try it out** dan isi body dengan akun seed lokal:

   ```json
   {
     "email": "admin@asetkita-semarang.local",
     "password": "Admin123!@#"
   }
   ```

   Untuk akses USER gunakan `user@asetkita-semarang.local` dengan password `User123!@#`. Kredensial ini hanya untuk database lokal hasil seed.
3. Klik **Execute**. Salin nilai `data.accessToken` dari respons.
4. Klik tombol **Authorize** di bagian atas Swagger UI. Tempel access token saja, tanpa awalan `Bearer`, lalu klik **Authorize** dan tutup dialog.
5. Jalankan endpoint yang membutuhkan autentikasi. Swagger akan mengirim token sebagai `Authorization: Bearer <token>`.

Token access berlaku terbatas. Jika respons `401 Unauthorized`, login lagi untuk mendapatkan token baru. Refresh token disimpan sebagai HttpOnly cookie; endpoint refresh dapat bergantung pada dukungan browser Swagger terhadap cookie.

## 4. Jalankan request endpoint

1. Buka tag modul yang ingin diuji, misalnya **Reports**, **Rooms**, atau **Assets**.
2. Pilih endpoint dan klik **Try it out**.
3. Isi parameter path, query, atau request body sesuai contoh/schema yang ditampilkan.
4. Klik **Execute**.
5. Periksa **Server response**: kode HTTP, response body, dan bila tersedia response headers.

Contoh alur aman untuk melihat data: login sebagai USER, otorisasi token, lalu jalankan `GET /api/v1/auth/me` atau `GET /api/v1/rooms`. Untuk endpoint admin seperti membuat ruangan atau mengubah status laporan, gunakan akun ADMIN. Endpoint tertentu perlu UUID data yang benar; ambil ID dari respons daftar/detail terlebih dahulu.

Untuk upload lampiran atau import aset, gunakan endpoint multipart yang tersedia dan pilih file lokal melalui input berkas Swagger. Untuk endpoint ekspor, periksa response headers atau unduh berkas dari respons jika Swagger menampilkan opsi unduh.

## 5. Memahami hasil

- `2xx`: request berhasil. Periksa isi respons untuk memastikan data sesuai.
- `400`: body atau parameter tidak lolos validasi; cocokkan format dan field dengan schema Swagger.
- `401`: belum login, token salah/kedaluwarsa, atau kredensial tidak valid.
- `403`: akun sudah login, tetapi perannya tidak diizinkan untuk endpoint tersebut.
- `404`: ID atau resource tidak ditemukan.
- `429`: batas request tercapai; tunggu sebentar sebelum mencoba lagi.
- `5xx`: periksa log terminal backend serta koneksi database dan konfigurasi `.env`.

## 6. Skenario pengujian lebih lengkap

Ikuti skenario berikut berurutan. Respons dari operasi `POST` atau `GET` biasanya memberi ID yang diperlukan untuk langkah berikutnya. Gunakan ID data yang benar-benar muncul di respons lokal, bukan UUID contoh.

### A. Sesi pengguna

1. Jalankan `POST /api/v1/auth/login` dengan akun seed USER.
2. Salin `data.accessToken`, lalu lakukan **Authorize**.
3. Jalankan `GET /api/v1/auth/me`; pastikan profil dan peran sesuai akun.
4. Jalankan `GET /api/v1/rooms`; pastikan daftar ruangan bisa dibaca oleh pengguna yang login.
5. Jalankan `POST /api/v1/auth/logout`.
6. Coba lagi `GET /api/v1/auth/me`. Respons `401` menunjukkan sesi/token yang dicabut tidak lagi dapat dipakai (bila UI masih menyimpan token, klik **Authorize** dan hapus token terlebih dahulu).

### B. Laporan kerusakan

1. Login sebagai USER dan otorisasi token.
2. Jalankan `GET /api/v1/rooms`, lalu salin `id` ruangan yang tersedia.
3. Jalankan `POST /api/v1/reports` dengan body:

   ```json
   {
     "title": "Lampu ruang rapat tidak menyala",
     "description": "Dua lampu di sisi jendela mati sejak pagi.",
     "roomId": "<UUID_RUANG_DARI_RESPONS>"
   }
   ```

4. Salin ID laporan dari respons, lalu jalankan `GET /api/v1/reports/{id}`.
5. Jalankan `GET /api/v1/reports/{id}/comments`, kemudian `POST /api/v1/reports/{id}/comments` dengan body `{"content":"Lampu sudah dicek oleh petugas."}`. Ambil daftar komentar lagi untuk melihat hasilnya.
6. Sebagai USER, coba `PATCH /api/v1/reports/{id}/status`. Endpoint ini khusus ADMIN; respons yang diharapkan adalah `403`.
7. Login sebagai ADMIN, ganti token melalui **Authorize**, lalu uji perubahan status dengan body `{"status":"IN_PROGRESS"}`. Nilai status valid mencakup `PENDING`, `AI_ANALYSIS`, `REVIEWED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, dan `REJECTED`.

### C. Master ruangan dan hak akses ADMIN

1. Dengan token ADMIN, jalankan `POST /api/v1/rooms`:

   ```json
   {
     "name": "Ruang Uji Swagger",
     "code": "UJI-SWAGGER-01",
     "floor": "1",
     "building": "Gedung Uji",
     "description": "Data sementara untuk mencoba endpoint Swagger"
   }
   ```

2. Simpan ID ruangan dari respons. Jalankan `GET /api/v1/rooms/{id}` untuk memeriksa detail.
3. Jalankan `PATCH /api/v1/rooms/{id}` dengan body `{"description":"Deskripsi diperbarui lewat Swagger"}`.
4. Setelah skenario aset/laporan selesai, hapus data uji melalui `DELETE /api/v1/rooms/{id}` jika memang sudah tidak dipakai. Pastikan ruangan tidak lagi memiliki data terkait.
5. Ulangi `POST /api/v1/rooms` dengan akun USER untuk memeriksa batas peran; respons yang diharapkan `403`.

### D. Aset dan pengajuan transfer

1. Dengan token ADMIN, buat aset memakai ID ruangan dari skenario C:

   ```json
   {
     "roomId": "<UUID_RUANG_UJI>",
     "idpemda": "1.3.2.01.10.001",
     "kodeBarang": "UJI-SWG-001",
     "nomorRegister": "REG-UJI-SWG-001",
     "namaBarang": "Lampu Uji Swagger",
     "merkType": "Contoh / Model Uji"
   }
   ```

2. Simpan ID aset, lalu cek `GET /api/v1/assets` dan `GET /api/v1/assets/{id}`.
3. Coba `PATCH /api/v1/assets/{id}` dengan `{"status":"NEEDS_MAINTENANCE"}` lalu cek detail lagi.
4. Untuk mencoba permintaan transfer, siapkan dua ruangan yang berbeda, lalu jalankan `POST /api/v1/assets/transfers` dengan body `{"assetId":"<UUID_ASET>","toRoomId":"<UUID_RUANG_TUJUAN>","reason":"Pemindahan untuk pengujian lokal"}`.
5. Periksa `GET /api/v1/assets/transfers` sebagai pemohon. Uji persetujuan/penolakan lewat `PATCH /api/v1/assets/transfers/{id}` sebagai ADMIN, dengan body `{"decision":"APPROVED","notes":"Disetujui untuk uji lokal"}`.

### E. Jadwal pemeliharaan

Dengan token ADMIN, jalankan `POST /api/v1/maintenance`:

```json
{
  "roomId": "<UUID_RUANG_UJI>",
  "title": "Pengecekan lampu ruang uji",
  "description": "Skenario uji endpoint maintenance",
  "frequency": "ONE_TIME",
  "scheduledDate": "2026-12-10",
  "status": "SCHEDULED",
  "assigneeType": "INTERNAL",
  "assigneeName": "Petugas Uji",
  "estimatedCost": 0,
  "notes": "Data sementara"
}
```

Gunakan ID respons untuk mencoba `GET /api/v1/maintenance/{id}`, `PATCH /api/v1/maintenance/{id}`, dan `PATCH /api/v1/maintenance/{id}/status` dengan body `{"status":"DONE","notes":"Skenario selesai"}`. Hapus jadwal uji dengan `DELETE /api/v1/maintenance/{id}` setelah selesai.

### F. Filter, ekspor, dan upload

- Coba `GET /api/v1/reports` dengan filter query yang ditampilkan Swagger, misalnya status atau `roomId`; bandingkan hasil sebelum dan sesudah filter.
- Coba `GET /api/v1/assets` dengan pencarian atau filter ruangan. Pastikan nilai query dikirim melalui kolom parameter, bukan ditambahkan manual ke body.
- Coba `GET /api/v1/analytics/overview` sebagai USER, lalu `GET /api/v1/analytics/summary` sebagai ADMIN.
- Coba `GET /api/v1/reports/export/excel` atau `/api/v1/reports/export/pdf` sebagai ADMIN. Periksa status dan header `Content-Type`/`Content-Disposition` pada respons.
- Coba endpoint unggah lampiran laporan atau avatar. Swagger akan menampilkan kontrol pemilihan file jika spesifikasi endpoint mendeskripsikan `multipart/form-data`; pilih gambar uji yang tidak berisi data pribadi.
- Untuk import aset, pakai template dari `GET /api/v1/assets/import/template`, lengkapi salinan file lokal, lalu kirim ke `POST /api/v1/assets/import` dengan `roomId` yang valid.

## 7. Uji validasi dan kasus gagal

Kasus-kasus ini membantu memastikan API menolak masukan yang salah dengan aman:

| Pengujian | Cara mencoba | Hasil yang diharapkan |
|---|---|---|
| Tanpa token | Jalankan endpoint terproteksi setelah menghapus token di **Authorize** | `401 Unauthorized` |
| Token tidak valid | Otorisasi dengan teks acak, lalu jalankan endpoint terproteksi | `401 Unauthorized` |
| Akses peran salah | Jalankan endpoint khusus ADMIN dengan akun USER | `403 Forbidden` |
| Email login tidak terdaftar | Kirim login dengan email yang tidak ada dan password sembarang | `401 Unauthorized` |
| Body wajib kosong | Kirim `POST /api/v1/reports` dengan `{}` | `400 Bad Request` dengan rincian validasi |
| Properti tak dikenal | Tambahkan field tak dikenal pada body endpoint yang memakai DTO | `400 Bad Request` karena `forbidNonWhitelisted` aktif |
| UUID tidak valid | Isi parameter ID dengan `bukan-uuid` | `400` atau `404`, sesuai validasi endpoint |
| Status di luar daftar | Kirim status laporan `"UNKNOWN"` | `400 Bad Request` |
| ID data tidak ada | Gunakan UUID valid tetapi tidak tersimpan | `404 Not Found` |

Jangan melakukan banyak percobaan login gagal berturut-turut: sistem memiliki pembatasan percobaan dan penguncian sementara akun.

## Catatan penggunaan

- Swagger UI berjalan pada backend lokal; backend harus tetap aktif selama pengujian.
- Gunakan database pengembangan dan data contoh, bukan data produksi.
- Jangan membagikan access token, cookie, kredensial, atau data pribadi dalam screenshot maupun laporan bug.
- Endpoint `POST`, `PATCH`, dan `DELETE` dapat mengubah data. Gunakan data lokal dan tinjau isi request sebelum menekan **Execute**.
- Daftar endpoint dan format payload lebih lengkap ada di [API.md](API.md).
