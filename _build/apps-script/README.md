# Health Check → Google Sheets

Halaman `/cek-kesehatan-keuangan/` mengirim hasil assessment ke sheet **Financ-Health**
di spreadsheet "Funnel Harsha Terbaru" lewat Google Apps Script. Website tetap statis
(GitHub Pages); tidak ada server atau password admin. Spreadsheet itulah dashboard-nya.

## Pemasangan (sekali saja)

1. Buka spreadsheet "Funnel Harsha Terbaru", lalu **Extensions > Apps Script**.
2. Hapus isi `Code.gs`, tempel seluruh isi `financ-health.gs`, lalu simpan.
3. Pilih fungsi `setup` di toolbar, klik **Run**, dan izinkan akses ke spreadsheet.
   Header, format tanggal, dan dropdown Status dibuat di sheet Financ-Health.
4. **Deploy > New deployment** → tipe **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Salin URL Web app (berakhiran `/exec`). Buka URL itu di browser; harus tampil
   `{"ok":true,"service":"harsha-health-check",...}`.
6. Tempel URL tersebut ke atribut `data-endpoint` di
   `_build/pages/cek-kesehatan-keuangan.html`:

   ```html
   <div id="hc" class="hc" data-endpoint="https://script.google.com/macros/s/XXXX/exec">
   ```

7. Jalankan `python _build/build.py`, commit, dan push.

Selama `data-endpoint` kosong, halaman berjalan dalam **mode demo**: skor dihitung di
browser, tidak ada yang disimpan, dan kotak persetujuan/kontak disembunyikan.

## Mengubah script nanti

Setelah mengedit kode di Apps Script, pilih **Deploy > Manage deployments > Edit (ikon pensil)
> Version: New version > Deploy**. Cara ini mempertahankan URL `/exec` yang sama. Membuat
"New deployment" akan menghasilkan URL baru yang harus ditempel ulang ke halaman.

## Isi sheet

Satu baris per assessment: tanggal, ID, Status (dropdown: Baru, Dihubungi, Meeting,
Proposal, Closing, Tidak lanjut), profil bisnis, izin follow-up, nama dan kontak (hanya
jika pengisi bersedia dihubungi), tantangan, skor total dan kategori, skor per aspek,
jumlah jawaban "tidak tahu", area prioritas, opsi layanan, sumber (`?utm_source=`),
versi, serta jawaban Q1 sampai Q10.

- Skor dihitung ulang oleh Apps Script, jadi angka dari browser tidak dipercaya begitu saja.
- Teks yang diawali `=`, `+`, `-`, atau `@` disimpan sebagai teks, bukan rumus.
- Ada honeypot anti-bot sederhana. Apps Script tidak bisa membatasi per alamat IP; jika
  spam mulai masuk, pertimbangkan menambah reCAPTCHA.
- Jangan menghubungi baris dengan "Bersedia dihubungi = Tidak".

## Mengubah pertanyaan

Bank pertanyaan ada di dua tempat: `/health-check.js` (website) dan `financ-health.gs`
(Apps Script). Ubah keduanya bersamaan dan naikkan `version`/`VERSION` agar baris lama
tetap bisa dibedakan.
