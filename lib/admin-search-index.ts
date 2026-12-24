// Index of admin pages/features used by the admin feature search (Ctrl/Cmd + K).
// `keywords` lets admins find a page by what they want to do (e.g. "nilai ujian"),
// not only by the page name.

export interface AdminSearchItem {
  label: string;
  href: string;
  group: string;
  description?: string;
  keywords: string[];
}

export const ADMIN_SEARCH_ITEMS: AdminSearchItem[] = [
  // Ringkasan
  { label: 'Dasbor Admin', href: '/dashboard', group: 'Ringkasan', keywords: ['dashboard', 'beranda', 'home'] },
  { label: 'Ringkasan Statistik', href: '/statistik', group: 'Ringkasan', keywords: ['statistik', 'grafik', 'jumlah peserta', 'rekap'] },

  // Alur Pendaftaran
  { label: 'Daftar Muallimah', href: '/admin/muallimah', group: 'Alur Pendaftaran', description: 'Pendaftaran & akad muallimah', keywords: ['muallimah', 'pengajar', 'akad muallimah', 'kelas gratis', 'pra tikrar', 'metode'] },
  { label: "Grup Kader Mu'allimah & Override Juz 30", href: '/admin/muallimah?tab=kader', group: 'Alur Pendaftaran', description: "Kelola checklist kader mu'allimah dan pengecualian syarat Juz 30", keywords: ['kader', 'kader muallimah', 'grup kader', 'override', 'juz 30', 'pra tikrar', 'akses muallimah'] },
  { label: 'Kelas Berbayar MTI', href: '/admin/muallimah?tab=paid_classes', group: 'Alur Pendaftaran', keywords: ['kelas berbayar', 'paid class', 'nuroniyah', 'tajwid', 'tibyan'] },
  { label: 'Pendaftaran & Seleksi', href: '/admin/tikrar', group: 'Alur Pendaftaran', description: 'Data pendaftar tikrar, seleksi, wawancara lisan', keywords: ['pendaftaran', 'seleksi', 'tikrar', 'calon thalibah', 'rekam suara', 'oral', 'approve', 'terima'] },
  { label: 'Daftar Ulang', href: '/admin/daftar-ulang', group: 'Alur Pendaftaran', description: 'Konfirmasi juz, akad, pilih halaqah', keywords: ['daftar ulang', 're-enrollment', 'akad', 'konfirmasi juz', 'ubah juz', 'pilih halaqah', 'pasangan'] },

  // Alur Pembelajaran
  { label: 'Kalender Kurikulum MTI (Admin)', href: '/admin/kalender', group: 'Alur Pembelajaran', description: 'Generate 13 pekan kurikulum, hari libur, dan agenda MTI', keywords: ['kalender', 'kurikulum', '13 pekan', 'libur', 'agenda', 'jadwal akademik'] },
  { label: 'Kalender MTI (Tampilan Peserta)', href: '/kalender', group: 'Alur Pembelajaran', description: 'Pratinjau kalender kurikulum yang dilihat thalibah & muallimah', keywords: ['kalender peserta', 'kalender mti', 'pekan berjalan', 'jadwal kurikulum'] },
  { label: 'Manajemen Halaqah', href: '/admin/halaqah', group: 'Alur Pembelajaran', keywords: ['halaqah', 'kelompok', 'mentor', 'musyrifah', 'anggota halaqah'] },
  { label: 'Manajemen Partner', href: '/admin/partner', group: 'Alur Pembelajaran', keywords: ['partner', 'pasangan belajar', 'pairing'] },
  { label: 'Jadwal Harian', href: '/admin/jadwal-harian', group: 'Alur Pembelajaran', keywords: ['jadwal', 'harian', 'zoom', 'kalender'] },
  { label: 'Analisis Zoom', href: '/admin/halaqah/analisis-zoom', group: 'Alur Pembelajaran', keywords: ['zoom', 'kehadiran zoom', 'analisis'] },
  { label: 'Mutasi Jadwal', href: '/admin/mutasi-jadwal', group: 'Alur Pembelajaran', keywords: ['mutasi', 'pindah jadwal', 'pindah halaqah'] },
  { label: 'Presensi & Jurnal', href: '/presensi-jurnal', group: 'Alur Pembelajaran', keywords: ['presensi', 'absen', 'jurnal', 'kehadiran', 'sp', 'surat peringatan'] },
  { label: "Muraja'ah 40x", href: '/murojaah', group: 'Alur Pembelajaran', keywords: ['murojaah', 'muraja\'ah', '40x', 'warrior', 'laporan murojaah'] },
  { label: 'Monitoring Murojaah', href: '/admin/murojaah', group: 'Alur Pembelajaran', description: 'Pantau progres murojaah per batch', keywords: ['monitoring murojaah', 'progres murojaah', 'putaran', 'batch', 'warrior'] },

  // Ujian
  { label: 'Jadwal Ujian Akhir', href: '/admin/exams?tab=schedules', group: 'Ujian', keywords: ['jadwal ujian', 'ujian akhir', 'jadwal ujian akhir', 'lisan'] },
  { label: 'Peserta & Penilaian Ujian (Nilai Ujian)', href: '/admin/exams?tab=participants', group: 'Ujian', description: 'Lihat nilai ujian tulisan & lisan peserta', keywords: ['nilai ujian', 'hasil ujian', 'skor', 'nilai tulisan', 'nilai lisan', 'penilaian', 'peserta ujian', 'score'] },
  { label: 'Hasil Ujian Thalibah (Detail & Jawaban CBT)', href: '/admin/exams?tab=results', group: 'Ujian', description: 'Lihat hasil ujian tulisan & seleksi thalibah beserta rincian jawaban benar/salah', keywords: ['hasil ujian', 'hasil ujian thalibah', 'hasil ujian tholibah', 'detail ujian', 'jawaban ujian', 'jawaban salah', 'review ujian', 'nilai ujian', 'cbt', 'ujian tulisan', 'ujian seleksi'] },
  { label: 'Bank Soal MCQ', href: '/admin/exams?tab=questions', group: 'Ujian', keywords: ['bank soal', 'soal', 'pilihan ganda', 'mcq', 'import soal', 'flag soal', 'kunci jawaban'] },
  { label: 'Simulasi Ujian (Sandbox)', href: '/admin/exams?tab=simulation', group: 'Ujian', keywords: ['simulasi ujian', 'sandbox', 'coba ujian'] },
  { label: 'Pengaturan Ujian', href: '/admin/exams?tab=configurations', group: 'Ujian', description: 'Timer, kuota Paket A/B, passing score', keywords: ['pengaturan ujian', 'timer', 'durasi', 'kuota soal', 'paket a', 'paket b', 'passing score', 'konfigurasi ujian'] },

  // Alur Kelulusan
  { label: 'Manajemen Syahadah', href: '/admin/sertifikat', group: 'Alur Kelulusan', keywords: ['syahadah', 'sertifikat', 'kelulusan', 'penerbitan'] },
  { label: 'Testimoni Alumni', href: '/admin/testimonials', group: 'Alur Kelulusan', keywords: ['testimoni', 'testi', 'komentar', 'love', 'landing page testimoni', 'moderasi'] },
  { label: 'Ruang Alumni', href: '/alumni', group: 'Alur Kelulusan', keywords: ['alumni'] },
  { label: 'Infaq Bulanan', href: '/admin/donations', group: 'Alur Kelulusan', keywords: ['infaq', 'donasi', 'sedekah', 'pembayaran infaq'] },
  { label: 'Pembukuan & Rekening BSI', href: '/admin/keuangan', group: 'Alur Kelulusan', keywords: ['keuangan', 'pembukuan', 'bsi', 'rekening', 'mutasi rekening', 'kas'] },

  // Pengaturan & Data
  { label: 'Batch & Program', href: '/admin/batch-program', group: 'Pengaturan & Data', keywords: ['batch', 'program', 'tanggal pendaftaran', 'jadwal batch', 'buka tutup pendaftaran'] },
  { label: 'Manajemen Users', href: '/admin/users', group: 'Pengaturan & Data', description: 'Cari user, ubah role, reset password', keywords: ['user', 'pengguna', 'role', 'peran', 'reset password', 'lupa password', 'akun', 'email', 'gabung akun', 'merge'] },
  { label: 'WhatsApp Inbox & Broadcast', href: '/admin/whatsapp', group: 'Pengaturan & Data', keywords: ['whatsapp', 'wa', 'broadcast', 'bc', 'pesan', 'inbox', 'kirim pesan'] },
  { label: 'WhatsApp Broadcast', href: '/admin/whatsapp?tab=broadcast', group: 'Pengaturan & Data', keywords: ['broadcast', 'bc', 'kirim massal', 'pesan massal'] },
  { label: 'Status Simpan Nomor WhatsApp MTI', href: '/admin/whatsapp/kontak', group: 'Pengaturan & Data', description: 'Siapa yang sudah/belum menyimpan nomor 4240', keywords: ['simpan nomor', 'kontak', 'nomor 4240', 'blokir', 'diblokir', 'spam', 'belum simpan'] },
  { label: 'WhatsApp Pesan Otomatis', href: '/admin/whatsapp?tab=auto', group: 'Pengaturan & Data', keywords: ['pesan otomatis', 'auto message', 'reminder'] },
  { label: 'Request Fitur & Tiket AI', href: '/admin/dev-tickets', group: 'Pengaturan & Data', keywords: ['tiket', 'request fitur', 'bug', 'laporan error', 'dev ticket'] },
  { label: 'Pengaturan FAQ', href: '/admin/pengaturan/faq', group: 'Pengaturan & Data', keywords: ['faq', 'bantuan', 'pertanyaan'] },
  { label: 'Backup Database', href: '/admin/backup', group: 'Pengaturan & Data', keywords: ['backup', 'cadangan', 'database'] },
  { label: 'OTP Viewer', href: '/admin/otp-viewer', group: 'Pengaturan & Data', keywords: ['otp', 'kode verifikasi', 'login otp'] },
  { label: 'Pengaturan Akun', href: '/pengaturan', group: 'Pengaturan & Data', keywords: ['pengaturan akun', 'password saya', 'profil'] },
];

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Score items against a query. Every word in the query must match somewhere
 * (label, description, group or keywords); label matches rank highest.
 */
export function searchAdminItems(query: string, limit = 12): AdminSearchItem[] {
  const q = normalize(query);
  if (!q) return ADMIN_SEARCH_ITEMS.slice(0, limit);

  const words = q.split(' ');

  return ADMIN_SEARCH_ITEMS
    .map((item) => {
      const label = normalize(item.label);
      const rest = normalize([item.description || '', item.group, ...item.keywords].join(' '));
      let score = 0;
      for (const word of words) {
        if (label.startsWith(word)) score += 6;
        else if (label.includes(word)) score += 4;
        else if (rest.includes(word)) score += 2;
        else return { item, score: -1 };
      }
      if (label.includes(q)) score += 5;
      return { item, score };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.item);
}
