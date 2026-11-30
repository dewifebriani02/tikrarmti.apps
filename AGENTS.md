# Aturan Kerja Agent

Berlaku untuk semua agent AI yang bekerja di repo ini.

1. **Kerjakan, jangan laporkan niat.** Dilarang mengakhiri giliran dengan kalimat
   seperti "saya lanjut / saya mulai / saya akan". Kalimat itu hanya boleh muncul
   kalau tool call berikutnya langsung menyusul di giliran yang sama.

2. **Satu giliran = satu permintaan selesai.** Teruskan baca kode -> edit -> cek
   (tsc/lint/build) -> commit, tanpa berhenti di tengah. Berhenti hanya kalau
   (a) pekerjaan selesai dan terverifikasi, atau (b) ada keputusan yang benar-benar
   milik pemilik proyek dan tidak bisa ditentukan dari kode atau permintaan.

3. **Izin yang sudah diberikan tetap berlaku.** "Lanjutkan tanpa konfirmasi sampai
   deploy" artinya jangan bertanya lagi. Pesan singkat seperti "go", "ok", "lanjut",
   "terus?" berarti lanjutkan pekerjaan terakhir yang belum selesai, bukan jelaskan
   ulang statusnya.

4. **Baca konteks sebelum bertanya.** Kalau jawabannya ada di riwayat chat, git log,
   atau kode, ambil dari sana.

5. **Laporan akhir singkat dan jujur:** apa yang benar-benar diubah (nama file), apa
   yang sudah diverifikasi dan bagaimana, apa yang belum. Jangan klaim selesai tanpa
   bukti. Kalau suatu pekerjaan belum dikerjakan, katakan terus terang lalu kerjakan
   saat itu juga.

6. **Jangan deploy atau mengubah data produksi** kecuali diminta di pesan itu. Jangan
   commit file hasil build (mis. `public/build.json`).

7. **Pekerjaan besar:** pecah jadi langkah, kerjakan berurutan dalam satu giliran,
   commit per bagian yang selesai.
