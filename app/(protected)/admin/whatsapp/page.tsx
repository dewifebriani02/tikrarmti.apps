'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { 
  CheckSquare, Square,
  MessageSquare, Send, CheckCircle2, AlertCircle, RefreshCw, 
  ArrowLeft, Shield, Phone, Search, Clock, Sparkles, Check, Zap,
  Users, Play, Pause, AlertTriangle, Layers, UserCheck, Bot, MailCheck, Unlink, Link2, Lock, Unlock
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { WhatsAppInboxTab } from '@/components/admin/whatsapp/WhatsAppInboxTab';
import { WhatsAppAutoMessagesTab } from '@/components/admin/whatsapp/WhatsAppAutoMessagesTab';
import { WhatsAppOutboxTab } from '@/components/admin/whatsapp/WhatsAppOutboxTab';
import { useAlumniRegistrationAccess } from '@/hooks/useAlumniRegistrationAccess';
import {
  waitBetweenWhatsAppMessages,
  classifyWhatsAppError,
} from '@/lib/utils/whatsapp-throttle';

interface WatZapLicenseItem {
  keyHash: string;
  maskedKey: string;
  waNumber: string;
  displayPhoneNumber?: string;
  type: string;
  statusFlag?: string;
  connectionStatus?: string;
  isConnectedReported: boolean;
  isOnlineLive: boolean;
  isActivePrimary: boolean;
  isEnvDefault: boolean;
  isExcludedFromMTI?: boolean;
}

interface WhatsAppStatus {
  configured: boolean;
  provider: 'watzap';
  watzap: {
    configured: boolean;
    apiKeyConfigured: boolean;
    numberKeyConfigured: boolean;
    senderNumber?: string;
    displayPhoneNumber?: string;
    accountName?: string;
    plan?: string;
    isConnected?: boolean;
    expiresOn?: string;
    type?: string;
    fallbackActive?: boolean;
    fallbackSenderNumber?: string;
    activeNumberKeyMasked?: string;
    activeKeyHash?: string;
    activeSource?: 'db_override' | 'default_4240' | 'env';
    allowAutoFallback?: boolean;
    updatedAt?: string | null;
  };
}

interface MessageLog {
  id: string;
  timestamp: string;
  recipient: string;
  message: string;
  status: 'sent' | 'failed';
  provider: string;
  messageId?: string;
  error?: string;
}

interface BatchInfo {
  id: string;
  name: string;
  active_count: number | string;
  exam_open_label?: string;
  exam_close_label?: string;
}

interface AdminContact {
  id: string;
  full_name: string;
  role: string;
  whatsapp: string;
  email?: string | null;
}

interface WhatsAppGroup {
  groupId: string;
  name: string;
  participantCount: number;
}

interface ActiveThalibah {
  userId: string;
  fullName: string;
  namaKunyah?: string | null;
  whatsapp: string;
  email?: string | null;
  studentIdNumber?: string | null;
  submissionId: string;
  batchId: string;
  confirmedChosenJuz?: string | null;
  submissionStatus: string;
  halaqahId?: string | null;
  halaqahName?: string | null;
  batchName?: string | null;
  examOpenDateFormatted?: string | null;
  examCloseDateFormatted?: string | null;
  hasCompletedWrittenExam?: boolean;
  hasSubmittedTestimonial?: boolean;
  hasSavedContact?: boolean;
}

const INDIVIDUAL_TEMPLATES = [
  {
    id: 'test',
    label: 'Uji Coba Integrasi',
    body: (name: string) => 
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti ${name || 'Thalibah'},\n\nIni adalah pesan konfirmasi bahwa nomor WhatsApp resmi Markaz Tikrar Indonesia (MTI) telah terhubung aktif.\n\nMohon simpan (*save*) nomor ini di kontak handphone Ukhti agar seluruh informasi penting dan notifikasi dari sistem MTI dapat diterima dengan lancar.\n\n*(Pesan otomatis dari sistem)*\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Administrasi Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'kelulusan_cbt',
    label: 'Kelulusan Ujian CBT & Daftar Ulang',
    body: (name: string) => 
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti ${name || 'Thalibah'},\n\nAlhamdulillah, selamat atas kelulusan seleksi Ujian CBT Markaz Tikrar Indonesia (MTI)!\n\nSilakan segera mengakses dashboard MTI untuk menyelesaikan proses Akad & Daftar Ulang:\n🔗 https://markaztikrar.id/daftar-ulang\n\n*(Pesan otomatis dari sistem)*\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Administrasi Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'reminder_halaqah',
    label: 'Pengingat Jadwal Halaqah',
    body: (name: string) => 
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti ${name || 'Thalibah'},\n\nPengingat Halaqah Tikrar:\nHalaqah bimbingan akan dimulai dalam 30 menit. Mohon mempersiapkan mushaf dan hadir tepat waktu di ruang temu halaqah:\n🔗 https://markaztikrar.id/halaqah\n\nSemoga Allah memudahkan muroja'ah kita hari ini. Aamiin.\n\n*(Pesan otomatis dari sistem)*\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'sp_jurnal',
    label: 'Peringatan Evaluasi Jurnal Harian',
    body: (name: string) => 
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti ${name || 'Thalibah'},\n\nPemberitahuan Administrasi Akademik MTI:\nBerdasarkan evaluasi sistem, tercatat Ukhti belum melengkapi pengisian Jurnal Harian Tikrar. Mohon segera mengisi jurnal dan konfirmasi ke Musyrifah pendamping sebelum batas waktu evaluasi berakhir.\n\nTautan Jurnal:\n🔗 https://markaztikrar.id/jurnal-harian\n\n*(Pesan otomatis dari sistem)*\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
    },
  {
    id: 'undangan_tarteel',
    label: 'Undangan Join Grup Tarteel AI MTI',
    body: (name: string) =>
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti *${name || 'Thalibah'}*,\n\nSemoga hafalan dan ikhtiar interaksi Al-Qur'an Ukhti senantiasa diberkahi oleh Allah Ta'ala.\n\nBagi Ukhti yang memilih metode muroja'ah mandiri menggunakan aplikasi Tarteel AI di Markaz Tikrar Indonesia (MTI), kami mengundang Ukhti untuk bergabung ke grup resmi Tarteel MTI melalui tautan berikut:\n\n🔗 *Link Gabung Grup Tarteel MTI:*\nhttps://t.zip/g/NV0qqSXfVSBkeaYC?ref=umCHUGFKdP\n\n📌 *Manfaat bergabung di grup Tarteel MTI:*\n• Mengikuti leaderboard dan tantangan tilawah harian sesama thalibah MTI\n• Memantau keaktifan dan durasi interaksi tilawah/muroja'ah secara otomatis\n• Mempermudah verifikasi dan evaluasi berkala oleh Tim Musyrifah\n\nPastikan aplikasi Tarteel sudah terpasang di smartphone Ukhti sebelum mengklik tautan di atas.\n\n*(Pesan otomatis dari Sistem Markaz Tikrar Indonesia).*\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'pembukaan_ujian_tulisan',
    label: 'Notifikasi Pembukaan & Batas Akhir Ujian Tulisan',
    body: (name: string) =>
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti *${name || 'Thalibah'}*,\n\nBaarakallahu fiik. Kami menginformasikan bahwa *Ujian Akhir Tulisan (CBT Pilihan Ganda)* pada program *Tikrar Tahfidz MTI Batch 3* telah resmi *DIBUKA*:\n\n📌 *JADWAL & BATAS AKHIR UJIAN TULISAN:*\n• *Dibuka Mulai:* Sabtu, 28 November 2026 pukul 00:00 WIB\n• *Batas Akhir Pengerjaan (Tutup):* Sabtu, 5 Desember 2026 pukul 00:00 WIB\n• *Jumlah Soal & Durasi:* 50 Soal Pilihan Ganda (Maks. 60 Menit)\n\n🔗 *Akses Portal Ujian Akhir CBT:*\nhttps://markaztikrar.id/ujian\n\n📌 *PETUNJUK PENGERJAAN UJIAN TULISAN:*\n1. Ujian tulisan wajib dikerjakan secara mandiri dan *closed-book* (tanpa membuka mushaf).\n2. Pastikan koneksi internet stabil sebelum menekan tombol *Mulai Ujian*.\n3. Harap menyelesaikan dan mengirim (*submit*) jawaban sebelum batas akhir penutupan ujian di atas.\n\n*(Pesan otomatis dari sistem)*\n\nSemoga Allah Ta'ala senantiasa memberikan kemudahan, ketenangan, dan keberkahan bagi Ukhti dalam menyelesaikan Ujian Akhir. Aamiin.\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'batas_akhir_ujian_tulisan',
    label: 'Pengingat Batas Akhir Ujian Tulisan (Belum Ujian)',
    body: (name: string) =>
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti *${name || 'Thalibah'}*,\n\nSemoga Ukhti senantiasa dalam lindungan dan kemudahan dari Allah Ta'ala.\n\nKami dari Tim Akademik Markaz Tikrar Indonesia mengingatkan bahwa berdasarkan data sistem, Ukhti tercatat *belum menyelesaikan Ujian Akhir Tulisan (CBT)* untuk program *Tikrar Tahfidz MTI Batch 3*.\n\n⏰ *BATAS AKHIR PENGERJAAN UJIAN TULISAN:*\n• *Ditutup pada:* *Sabtu, 5 Desember 2026 pukul 00:00 WIB*\n• *Tautan Ujian CBT:* 🔗 https://markaztikrar.id/ujian\n\nMohon segera meluangkan waktu untuk mengerjakan dan mengirim (*submit*) Ujian Akhir Tulisan sebelum sesi ujian ditutup otomatis oleh sistem.\n\n*(Pesan otomatis dari sistem)*\n\nSemoga Allah Ta'ala memudahkan dan memberkahi ujian Ukhti. Aamiin.\n\nJazakillahu khairan.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'reminder_testimoni_batch4',
    label: 'Pengingat Testimoni (Maks. Tgl 30 bagi Pendaftar Batch 4)',
    body: (name: string) =>
      `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nYkh. Ukhti *${name || 'Thalibah'}*,\n\nSemoga hafalan dan muroja'ah Al-Qur'an Ukhti senantiasa diberkahi dan dimudahkan oleh Allah Ta'ala.\n\nKami dari Tim Administrasi & Akademik Markaz Tikrar Indonesia menginformasikan bahwa berdasarkan data sistem, Ukhti tercatat *belum mengirimkan testimoni* pembelajaran di MTI.\n\n📌 *BATAS AKHIR PENGISIAN TESTIMONI:*\n• Bagi Ukhti yang ingin mendaftar / melanjutkan ke *Tikrar Tahfidz MTI Batch 4*, pengisian testimoni wajib diselesaikan *paling lambat tanggal 30 November 2026*.\n• Testimoni dapat diisi langsung melalui menu *Perjalanan Saya* pada tautan berikut:\n\n🔗 *Tautan Pengisian Testimoni:*\nhttps://markaztikrar.id/perjalanan-saya\n\n*(Pesan otomatis dari sistem)*\n\nJazakillahu khairan atas partisipasi, kesan, dan masukan berharga dari Ukhti untuk kemajuan Markaz Tikrar Indonesia.\nWassalamu'alaikum Warahmatullahi Wabarakatuh.\n━━━━━━━━━━━━━━\nTim Administrasi & Akademik Markaz Tikrar Indonesia\n🌐 https://markaztikrar.id`,
  },
  {
    id: 'reminder_sore_murojaah_40x',
    label: 'Pengingat Sore Murojaah 40x (Target 2 Putaran)',
    body: (name: string) =>
      `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *${name || 'Thalibah'}* 🌸\n\n*Pengingat Sore Murojaah 40x MTI*\n\nMengingatkan kembali komitmen harian murojaah sore ini:\n• Target Harian: *2 Putaran/Hari*\n• Luangkan waktu sore menjelang maghrib untuk menuntaskan setoran hari ini agar hutang putaran tidak menumpuk.\n\n🔗 Catat putaran murojaah Ukhti di:\nhttps://markaztikrar.id/murojaah\n\nSemangat menjaga Al-Qur'an lillah! 💪🌿\n*(Pesan otomatis dari sistem)*`,
  },
];

const BROADCAST_TEMPLATES = [
  {
    id: 'pembukaan_ujian_tulisan',
    label: 'Notifikasi Pembukaan & Batas Akhir Ujian Tulisan (CBT)',
    defaultFilter: 'all' as const,
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Baarakallahu fiik. Kami menginformasikan bahwa *Ujian Akhir Tulisan (CBT Pilihan Ganda)* pada program *{batch}* (Juz *{juz}*) telah resmi *DIBUKA*:

📌 *JADWAL & BATAS AKHIR UJIAN TULISAN:*
• *Dibuka Mulai:* {tgl_buka_ujian}
• *Batas Akhir Pengerjaan (Tutup):* {tgl_tutup_ujian}
• *Jumlah Soal & Durasi:* 50 Soal Pilihan Ganda (Maks. 60 Menit)

🔗 *Akses Portal Ujian Akhir CBT:*
https://markaztikrar.id/ujian

📌 *PETUNJUK PENGERJAAN UJIAN TULISAN:*
1. Ujian tulisan wajib dikerjakan secara mandiri dan *closed-book* (tanpa membuka mushaf).
2. Pastikan koneksi internet stabil sebelum menekan tombol *Mulai Ujian*.
3. Harap menyelesaikan dan mengirim (*submit*) jawaban sebelum batas akhir penutupan ujian di atas.

*(Pesan otomatis dari sistem)*

Semoga Allah Ta'ala senantiasa memberikan kemudahan, ketenangan, dan keberkahan bagi Ukhti dalam menyelesaikan Ujian Akhir. Aamiin.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'batas_akhir_ujian_tulisan',
    label: 'Pengingat Batas Akhir Ujian Tulisan (Belum Ujian)',
    defaultFilter: 'missing_written_exam' as const,
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga Ukhti senantiasa dalam lindungan dan kemudahan dari Allah Ta'ala.

Kami dari Tim Akademik Markaz Tikrar Indonesia mengingatkan bahwa berdasarkan data sistem, Ukhti tercatat *belum menyelesaikan Ujian Akhir Tulisan (CBT)* untuk program *{batch}* (Juz *{juz}*).

⏰ *BATAS AKHIR PENGERJAAN UJIAN TULISAN:*
• *Ditutup pada:* *{tgl_tutup_ujian}*
• *Tautan Ujian CBT:* 🔗 https://markaztikrar.id/ujian

Mohon segera meluangkan waktu untuk mengerjakan dan mengirim (*submit*) Ujian Akhir Tulisan sebelum sesi ujian ditutup otomatis oleh sistem.

*(Pesan otomatis dari sistem)*

Semoga Allah Ta'ala memudahkan dan memberkahi ujian Ukhti. Aamiin.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'reminder_testimoni_batch4',
    label: 'Pengingat Testimoni (Maks. Tgl 30 bagi Pendaftar Batch 4)',
    defaultFilter: 'missing_testimonial' as const,
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga hafalan dan muroja'ah Juz *{juz}* Ukhti senantiasa diberkahi dan dimudahkan oleh Allah Ta'ala.

Kami dari Tim Administrasi & Akademik Markaz Tikrar Indonesia menginformasikan bahwa berdasarkan data sistem, Ukhti tercatat *belum mengirimkan testimoni* pembelajaran pada program *{batch}*.

📌 *BATAS AKHIR PENGISIAN TESTIMONI:*
• Bagi Ukhti yang ingin mendaftar / melanjutkan ke *Tikrar Tahfidz MTI Batch 4*, pengisian testimoni wajib diselesaikan *paling lambat tanggal 30 November 2026*.
• Testimoni dapat diisi langsung melalui menu *Perjalanan Saya* pada tautan berikut:

🔗 *Tautan Pengisian Testimoni:*
https://markaztikrar.id/perjalanan-saya

*(Pesan otomatis dari sistem)*

Jazakillahu khairan atas partisipasi, kesan, dan masukan berharga dari Ukhti untuk kemajuan Markaz Tikrar Indonesia.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Administrasi & Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'klarifikasi_pekan_murojaah',
    label: 'Klarifikasi Jurnal Pekan Murajaah vs 40x',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga hafalan dan muroja'ah Juz *{juz}* Ukhti senantiasa diberkahi dan dimudahkan oleh Allah Ta'ala.

Sehubungan dengan berjalannya agenda Pekan Muraja'ah Angkatan saat ini, kami dari Tim Akademik MTI ingin menginformasikan perihal pencatatan setoran:

📌 *PEMBERITAHUAN PENTING:*
Banyak thalibah yang keliru mengisi laporan harian Pekan Muraja'ah di modul "Muraja'ah 40x". Mohon perhatikan perbedaan kedua menu berikut:

1️⃣ *PEKAN MURAJA'AH WAJIB BATCH 3 (M1 s.d. M7):*
• Diisi melalui menu: *Jurnal Harian* (Pekan ke-11)
• Tautan: 🔗 https://markaztikrar.id/jurnal-harian
• Ini adalah kewajiban angkatan berjalan (Senin s.d. Ahad) sebagai syarat kelulusan dan syarat mengikuti Ujian Akhir Batch 3.

2️⃣ *PROGRAM MURAJA'AH 40X (PASCA-KELULUSAN):*
• Terletak di menu terpisah: *Muraja'ah 40x*
• Program ini khusus penguatan hafalan pasca-kelulusan dan baru dapat dibuka setelah seluruh Muroja'ah Wajib Pekan 11 (M1–M7) tuntas disetor.

Bagi Ukhti yang kemarin sempat mengisi di modul Muraja'ah 40x, mohon untuk segera menginputkan kembali setoran hariannya di lembar *Jurnal Harian (Pekan Muraja'ah)* pada tautan di atas.

*(Pesan otomatis dari sistem)*

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'save_number',
    label: 'Pengumuman Nomor Resmi WhatsApp MTI',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga Ukhti senantiasa dalam limpahan taufik dan lindungan Allah Ta'ala.

Melalui pesan ini, kami menginformasikan bahwa *nomor resmi layanan notifikasi WhatsApp Markaz Tikrar Indonesia (MTI)* kini aktif melalui:

📱 *0813-8884-240* (Nomor Resmi MTI)

Nomor ini akan digunakan untuk menyampaikan informasi penting kegiatan thalibah, antara lain:
1. Notifikasi dan tautan halaqah bimbingan.
2. Pengingat pengisian Jurnal Harian Tikrar.
3. Informasi pengumuman ujian, kelulusan, dan administrasi akademik MTI.

📌 *Mohon bantuannya untuk menyimpan (save) nomor ini di kontak handphone Ukhti* dengan nama:
*Markaz Tikrar Indonesia*
(Agar tautan dan notifikasi penting tidak tertandai sebagai spam dan dapat Ukhti terima dengan lancar).

*(Pesan otomatis dari sistem)*

Terima kasih atas perhatian dan kerja samanya. Semoga Allah memudahkan ikhtiar muroja'ah serta hafalan Al-Qur'an kita. Aamiin.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik & Administrasi Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'reminder_jurnal_batch',
    label: 'Pengingat Pengisian Jurnal Sepekan',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga hafalan dan muroja'ah Juz *{juz}* Ukhti senantiasa dimudahkan oleh Allah Ta'ala.

Mengingatkan kembali seluruh thalibah aktif MTI untuk melengkapi pengisian Jurnal Harian Tikrar pekan ini sebelum evaluasi mingguan ditutup oleh Musyrifah:
🔗 https://markaztikrar.id/jurnal-harian

*(Pesan otomatis dari sistem)*

Jazakillahu khairan atas kedisiplinan dan semangat Ukhti dalam menjaga Al-Qur'an.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
    },
  {
    id: 'reminder_sore_murojaah_broadcast',
    label: 'Broadcast Sore Murojaah 40x (Hutang Putaran)',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

*Pengingat Sore Murojaah 40x MTI*

Waktu sore menjelang maghrib adalah momen terbaik menuntaskan target hafalan harian:
• Target Harian: *2 Putaran/Hari*
• Pastikan 2 putaran hari ini lunas dan lunasi akumulasi hutang putaran hari-hari sebelumnya agar target kelulusan 20 hari tetap terjaga!

🔗 Buka lembar murojaah Ukhti di:
https://markaztikrar.id/murojaah

Semoga Allah memberkahi lisan dan waktu kita bersama kalam-Nya. Aamiin. 🌿
*(Pesan otomatis dari Sistem MTI)*`,
  },
  {
    id: 'undangan_tarteel_broadcast',
    label: 'Undangan Join Grup Tarteel AI MTI',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh.

Ykh. Ukhti *{nama}*,

Semoga hafalan dan ikhtiar interaksi Al-Qur'an Juz *{juz}* Ukhti senantiasa diberkahi oleh Allah Ta'ala.

Bagi Ukhti yang memilih metode muroja'ah mandiri menggunakan aplikasi Tarteel AI di Markaz Tikrar Indonesia (MTI), kami mengundang Ukhti untuk bergabung ke grup resmi Tarteel MTI melalui tautan berikut:

🔗 *Link Gabung Grup Tarteel MTI:*
https://t.zip/g/NV0qqSXfVSBkeaYC?ref=umCHUGFKdP

📌 *Manfaat bergabung di grup Tarteel MTI:*
• Mengikuti leaderboard dan tantangan tilawah harian sesama thalibah MTI
• Memantau keaktifan dan durasi interaksi tilawah/muroja'ah secara otomatis
• Mempermudah verifikasi dan evaluasi berkala oleh Tim Musyrifah

Pastikan aplikasi Tarteel sudah terpasang di smartphone Ukhti sebelum mengklik tautan di atas.

*(Pesan otomatis dari Sistem Markaz Tikrar Indonesia).*

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },

  {
    id: 'b4_no_vn_all_24h',
    label: '[Batch 4] BC Semua Pendaftar Belum Kirim VN (24 Jam)',
    defaultFilter: 'b4_no_vn_all',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

*Pengingat Terakhir Pengiriman Voice Note (VN) Seleksi {batch}*

Barakallahu fiik atas pendaftaran Ukhti di Program Tikrar Tahfidz MTI (*{batch}*). Berdasarkan data sistem, Ukhti tercatat *belum mengirimkan rekaman Voice Note (VN)* bacaan seleksi (QS. Al-Fath ayat 29).

📌 *Ketentuan Penting:*
• Pengiriman VN seleksi *wajib* bagi seluruh pendaftar {batch} (baik pendaftar baru maupun alumni)
• Batas waktu pengiriman VN adalah *24 jam sejak pesan ini dikirim*
• Apabila melewati batas waktu 24 jam belum mengirimkan VN, maka proses seleksi belum dapat kami lanjutkan

🎙️ *Segera rekam / kirim VN melalui tautan berikut:*
https://markaztikrar.id/seleksi/rekam-suara

Jika mengalami kendala teknis saat merekam atau mengunggah VN, silakan segera hubungi admin MTI.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Seleksi & Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'b4_no_vn_new_24h',
    label: '[Batch 4] Japri Pendaftar Baru Belum Kirim VN',
    defaultFilter: 'b4_no_vn_new',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

Ahlan wa sahlan calon thalibah *{batch}* Markaz Tikrar Indonesia!

Kami melihat formulir pendaftaran Ukhti untuk Juz *{juz}* sudah masuk ke sistem, namun *rekaman Voice Note (VN) seleksi QS. Al-Fath ayat 29* belum terkirim.

Agar berkas Ukhti dapat segera dinilai oleh tim penguji, mohon segera mengirimkan rekaman VN maksimal *24 jam sejak pesan ini diterima* melalui halaman berikut:

🎙️ *Kirim VN Seleksi:*
https://markaztikrar.id/seleksi/rekam-suara

Semoga Allah memudahkan langkah Ukhti dalam menghafal Al-Qur'an. Jika ada kendala teknis, silakan balas pesan ini atau hubungi admin MTI.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Seleksi Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'b4_no_vn_alumni_24h',
    label: '[Batch 4] Japri Alumni Belum Kirim VN (Wajib Semua)',
    defaultFilter: 'b4_no_vn_alumni',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

Barakallahu fiik atas semangat Ukhti melanjutkan hafalan di *{batch}* Markaz Tikrar Indonesia (Juz *{juz}*).

Kami informasikan bahwa untuk *{batch}*, pengiriman rekaman *Voice Note (VN) seleksi QS. Al-Fath ayat 29 bersifat WAJIB bagi seluruh pendaftar, baik pendaftar baru maupun alumni*.

Data sistem menunjukkan VN Ukhti untuk {batch} belum terkirim. Mohon segera mengirimkan VN maksimal *24 jam sejak pesan ini diterima* melalui tautan berikut:

🎙️ *Kirim VN Seleksi:*
https://markaztikrar.id/seleksi/rekam-suara

Jazakillahu khairan atas kerja sama dan kedisiplinan Ukhti. Semoga Allah berkahi hafalan kita semua.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Seleksi Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'alumni_not_registered_b4_24h',
    label: '[Batch 4] BC Alumni Belum Daftar (Akses Khusus 24 Jam)',
    defaultFilter: 'alumni_not_registered_b4',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

Semoga Allah senantiasa menjaga istiqamah Ukhti bersama Al-Qur'an.

Kami melihat Ukhti sebagai *Alumni Markaz Tikrar Indonesia* belum terdaftar pada *{batch}*. Alhamdulillah, atas izin tim manajemen MTI, kami membuka *Akses Pendaftaran Susulan Khusus Alumni selama 24 jam sejak pesan ini dikirim*.

📌 *Catatan Penting:*
• Akses ini dibuka *khusus bagi Alumni MTI* selama 24 jam
• Setelah mengisi formulir pendaftaran, *wajib segera mengirimkan rekaman VN seleksi (QS. Al-Fath ayat 29)*

🔗 *Link Pendaftaran Khusus Alumni {batch}:*
https://markaztikrar.id/pendaftaran/tikrar-tahfidz

*(Pastikan login menggunakan akun MTI Ukhti yang terdaftar sebagai alumni).*

Mari lanjutkan perjalanan menghafal Al-Qur'an bersama keluarga besar MTI. Semoga Allah mudahkan dan berkahi langkah Ukhti.

Jazakillahu khairan.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Akademik Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
  {
    id: 'b4_missing_vn_reupload',
    label: '[Batch 4] Mohon Rekam Ulang VN (Kendala File Server)',
    defaultFilter: 'b4_missing_vn_file',
    body: `Assalamu'alaikum Warahmatullahi Wabarakatuh Ukhti *{nama}* 🌸

Afwan jiddan atas ketidaknyamanannya. Kami mencatat Ukhti sudah pernah mengirimkan rekaman Voice Note (VN) seleksi untuk *{batch}*, namun karena kendala teknis penyimpanan server pada akhir November lalu, berkas audio Ukhti tidak dapat diputar oleh tim penguji.

Mohon kesediaan Ukhti untuk mengirimkan ulang rekaman VN (QS. Al-Fath ayat 29) melalui langkah berikut:
1. Buka halaman https://markaztikrar.id/seleksi/rekam-suara
2. Klik tombol *"Hapus & Rekam Ulang"*
3. Rekam / unggah kembali VN Ukhti dan klik *Kirim*

Data pendaftaran Ukhti tetap aman dan tersimpan di sistem. Mohon maaf sebesar-besarnya atas kendala ini, dan jazakillahu khairan atas pengertian serta kerja sama Ukhti.

Wassalamu'alaikum Warahmatullahi Wabarakatuh.
━━━━━━━━━━━━━━
Tim Teknis & Seleksi Markaz Tikrar Indonesia
🌐 https://markaztikrar.id`,
  },
];


interface CcSelectorCardProps {
  adminList: AdminContact[];
  selectedAdminCc: string[];
  toggleAdminCc: (phone: string) => void;
  customCcList: string[];
  customCcInput: string;
  setCustomCcInput: (val: string) => void;
  addCustomCc: () => void;
  removeCustomCc: (phone: string) => void;
  whatsappGroups: WhatsAppGroup[];
  isLoadingGroups: boolean;
  lastGroupsSync: string | null;
  fetchWhatsappGroups: (forceRefresh?: boolean) => void;
  selectedCcGroups: string[];
  toggleGroupCc: (groupId: string) => void;
  isCcExpanded: boolean;
  setIsCcExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  ccTab: 'admin' | 'group';
  setCcTab: React.Dispatch<React.SetStateAction<'admin' | 'group'>>;
  groupSearchQuery: string;
  setGroupSearchQuery: (val: string) => void;
  onClearAll: () => void;
}

function CcSelectorCard({
  adminList,
  selectedAdminCc,
  toggleAdminCc,
  customCcList,
  customCcInput,
  setCustomCcInput,
  addCustomCc,
  removeCustomCc,
  whatsappGroups,
  isLoadingGroups,
  lastGroupsSync,
  fetchWhatsappGroups,
  selectedCcGroups,
  toggleGroupCc,
  isCcExpanded,
  setIsCcExpanded,
  ccTab,
  setCcTab,
  groupSearchQuery,
  setGroupSearchQuery,
  onClearAll,
}: CcSelectorCardProps) {
  const allAdminCc = Array.from(new Set([...selectedAdminCc, ...customCcList])).filter(Boolean);
  const totalCcCount = allAdminCc.length + selectedCcGroups.length;

  const filteredGroups = whatsappGroups.filter(g =>
    g.name.toLowerCase().includes(groupSearchQuery.toLowerCase())
  );

  return (
    <div className="bg-gray-50/80 border border-gray-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-gray-900 block leading-tight">
              Tembusan (CC) ke Admin & Grup MTI
            </span>
            <span className="text-[10px] text-gray-500">
              {totalCcCount > 0
                ? `${totalCcCount} tujuan tembusan dipilih (${allAdminCc.length} Admin, ${selectedCcGroups.length} Grup)`
                : 'Kirimkan juga salinan pesan ke nomor admin atau grup WhatsApp'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {totalCcCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[10px] text-gray-400 hover:text-red-600 underline font-semibold transition-colors"
            >
              Hapus Semua
            </button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsCcExpanded(prev => !prev)}
            className="rounded-xl text-xs h-7 px-2.5 border-gray-200 gap-1"
          >
            <span>{isCcExpanded ? 'Tutup Pilihan' : 'Pilih Admin & Grup'}</span>
            <Badge className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0 h-4 border-none font-bold">
              {totalCcCount}
            </Badge>
          </Button>
        </div>
      </div>

      {/* Ringkasan badge nomor dan grup yang aktif dipilih */}
      {totalCcCount > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-gray-200/60">
          {/* Badge Admin */}
          {allAdminCc.map(num => {
            const matchedAdmin = adminList.find(a => a.whatsapp === num);
            return (
              <span
                key={num}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold"
              >
                <UserCheck className="w-3 h-3 text-emerald-700" />
                <span className="text-[11px]">
                  {matchedAdmin ? `${matchedAdmin.full_name} (${num})` : num}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (matchedAdmin) toggleAdminCc(matchedAdmin.whatsapp);
                    else removeCustomCc(num);
                  }}
                  className="text-emerald-700 hover:text-red-600 transition-colors ml-0.5"
                  title="Hapus tembusan nomor ini"
                >
                  &times;
                </button>
              </span>
            );
          })}

          {/* Badge Grup WhatsApp */}
          {selectedCcGroups.map(gid => {
            const matchedGroup = whatsappGroups.find(g => g.groupId === gid);
            return (
              <span
                key={gid}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 text-xs font-semibold"
              >
                <Users className="w-3 h-3 text-blue-700" />
                <span className="text-[11px] truncate max-w-[200px]">
                  {matchedGroup ? matchedGroup.name : 'Grup WhatsApp'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleGroupCc(gid)}
                  className="text-blue-700 hover:text-red-600 transition-colors ml-0.5"
                  title="Hapus tembusan grup ini"
                >
                  &times;
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Panel checklist admin & grup saat expanded */}
      {isCcExpanded && (
        <div className="pt-2 border-t border-gray-200 space-y-3 animate-fadeInUp">
          {/* Sub-Tabs: Admin vs Grup */}
          <div className="flex bg-gray-200/80 p-0.5 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setCcTab('admin')}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                ccTab === 'admin'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Nomor Admin</span>
              {allAdminCc.length > 0 && (
                <Badge className="bg-emerald-100 text-emerald-800 text-[10px] px-1 py-0 h-4 border-none">
                  {allAdminCc.length}
                </Badge>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setCcTab('group');
                if (whatsappGroups.length === 0 && !isLoadingGroups) {
                  fetchWhatsappGroups(false);
                }
              }}
              className={`flex-1 py-1.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                ccTab === 'group'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Grup WhatsApp</span>
              {selectedCcGroups.length > 0 && (
                <Badge className="bg-blue-100 text-blue-800 text-[10px] px-1 py-0 h-4 border-none">
                  {selectedCcGroups.length}
                </Badge>
              )}
            </button>
          </div>

          {/* TAB 1: ADMIN */}
          {ccTab === 'admin' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-gray-700 block">
                  Ceklis Nomor Admin Penerima Tembusan:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1 bg-white rounded-xl border border-gray-200">
                  {adminList.length === 0 ? (
                    <div className="col-span-2 text-center py-3 text-xs text-gray-400">
                      Memuat daftar admin...
                    </div>
                  ) : (
                    adminList.map(admin => {
                      const isChecked = selectedAdminCc.includes(admin.whatsapp);
                      return (
                        <label
                          key={admin.id}
                          onClick={() => toggleAdminCc(admin.whatsapp)}
                          className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                              : 'hover:bg-gray-50 border-gray-100 text-gray-700'
                          }`}
                        >
                          <div className="truncate mr-2">
                            <div className="truncate leading-tight">{admin.full_name}</div>
                            <div className="text-[10px] text-gray-500 font-mono font-normal">
                              {admin.whatsapp} • <span className="uppercase">{admin.role}</span>
                            </div>
                          </div>
                          <div className="shrink-0 text-emerald-700">
                            {isChecked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-gray-300" />}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Input nomor tembusan manual / tambahan */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 block">
                  Atau Tambah Nomor Tembusan Manual (WhatsApp):
                </label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Contoh: 08123456789 atau 628..."
                    value={customCcInput}
                    onChange={(e) => setCustomCcInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomCc();
                      }
                    }}
                    className="rounded-xl text-xs h-8 bg-white border-gray-200 font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCustomCc}
                    disabled={!customCcInput.trim()}
                    className="rounded-xl text-xs h-8 border-gray-200 font-semibold px-3"
                  >
                    Tambah
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GRUP WHATSAPP */}
          {ccTab === 'group' && (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div>
                  <span className="text-[11px] font-bold text-gray-700 block">
                    Ceklis Grup WhatsApp Tujuan Tembusan:
                  </span>
                  {lastGroupsSync && (
                    <span className="text-[10px] text-gray-400">
                      Terakhir ditarik: {new Date(lastGroupsSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fetchWhatsappGroups(true)}
                  disabled={isLoadingGroups}
                  className="h-7 rounded-xl text-[11px] border-emerald-200 text-emerald-800 hover:bg-emerald-50 font-bold gap-1 self-start sm:self-auto"
                  title="Tarik daftar grup WhatsApp terbaru dari perangkat"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingGroups ? 'animate-spin' : ''}`} />
                  <span>{isLoadingGroups ? 'Menarik Grup...' : 'Tarik Grup Baru'}</span>
                </Button>
              </div>

              {/* Search bar grup */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <Input
                  placeholder="Cari nama grup WhatsApp..."
                  value={groupSearchQuery}
                  onChange={(e) => setGroupSearchQuery(e.target.value)}
                  className="rounded-xl text-xs h-8 bg-white border-gray-200 pl-8"
                />
              </div>

              {/* List Grup */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1 bg-white rounded-xl border border-gray-200">
                {isLoadingGroups && whatsappGroups.length === 0 ? (
                  <div className="col-span-2 text-center py-5 text-xs text-emerald-700 font-medium flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menghubungi WatZap & memuat grup...</span>
                  </div>
                ) : filteredGroups.length === 0 ? (
                  <div className="col-span-2 text-center py-5 text-xs text-gray-400 space-y-2">
                    <p>{whatsappGroups.length === 0 ? 'Belum ada grup yang ditarik.' : 'Tidak ada grup yang sesuai pencarian.'}</p>
                    {whatsappGroups.length === 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => fetchWhatsappGroups(true)}
                        className="rounded-xl text-xs h-8 bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                      >
                        <RefreshCw className="w-3 h-3 mr-1" /> Tarik Daftar Grup Sekarang
                      </Button>
                    )}
                  </div>
                ) : (
                  filteredGroups.map(group => {
                    const isChecked = selectedCcGroups.includes(group.groupId);
                    return (
                      <label
                        key={group.groupId}
                        onClick={() => toggleGroupCc(group.groupId)}
                        className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-blue-50 border-blue-300 text-blue-950 font-bold'
                            : 'hover:bg-gray-50 border-gray-100 text-gray-700'
                        }`}
                      >
                        <div className="truncate mr-2">
                          <div className="truncate leading-tight font-medium">{group.name}</div>
                          <div className="text-[10px] text-gray-500 font-normal flex items-center gap-1 mt-0.5">
                            <span className="px-1.5 py-0.2 bg-gray-100 rounded text-[9px] font-semibold text-gray-600">
                              {group.participantCount} Peserta
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 text-blue-700">
                          {isChecked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-gray-300" />}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


export default function AdminWhatsAppPage() {
  const [activeTab, setActiveTab] = useState<'inbox' | 'outbox' | 'broadcast' | 'individual' | 'auto'>('inbox');
  const [autoMsgStats, setAutoMsgStats] = useState<{ active: number; total: number } | null>(null);
  const [outboxSummary, setOutboxSummary] = useState<{ totalAll: number; sentToday: number; failedAll: number; fallbackAll: number } | null>(null);
  const [outboxRefreshSignal, setOutboxRefreshSignal] = useState(0);

  const handleOutboxSummaryChange = useCallback(
    (summary: { totalAll: number; sentToday: number; failedAll: number; fallbackAll: number }) => {
      setOutboxSummary((prev) =>
        prev &&
        prev.totalAll === summary.totalAll &&
        prev.sentToday === summary.sentToday &&
        prev.failedAll === summary.failedAll &&
        prev.fallbackAll === summary.fallbackAll
          ? prev
          : summary
      );
    },
    []
  );

  const handleAutoMsgCountChange = useCallback((active: number, total: number) => {
    setAutoMsgStats((prev) =>
      prev && prev.active === active && prev.total === total ? prev : { active, total }
    );
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'broadcast' || tab === 'individual' || tab === 'inbox' || tab === 'outbox' || tab === 'auto') {
        setActiveTab(tab);
      }
    }
    fetch('/api/admin/whatsapp/auto-messages')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json?.data?.items)) {
          const items = json.data.items;
          setAutoMsgStats({
            active: items.filter((i: { enabled: boolean }) => i.enabled).length,
            total: items.length,
          });
        }
      })
      .catch(() => {});
    fetch('/api/admin/whatsapp/outbox?limit=1')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json?.data?.summary) {
          setOutboxSummary(json.data.summary);
        }
      })
      .catch(() => {});
  }, []);

  // Status state
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);

  // Broadcast state
  const [batches, setBatches] = useState<BatchInfo[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  type RecipientFilterKey =
    | 'all'
    | 'missing_written_exam'
    | 'missing_testimonial'
    | 'missing_saved_contact'
    | 'b4_no_vn_new'
    | 'b4_no_vn_alumni'
    | 'b4_no_vn_all'
    | 'alumni_not_registered_b4'
    | 'b4_missing_vn_file';
  const [registrationBatchMeta, setRegistrationBatchMeta] = useState<{ id: string; name: string } | null>(null);
  const [isTogglingAlumniWindow, setIsTogglingAlumniWindow] = useState(false);
  const { alumniAccess, refresh: refreshAlumniAccess } = useAlumniRegistrationAccess(registrationBatchMeta?.id);
  const [recipientFilter, setRecipientFilter] = useState<RecipientFilterKey>('all');
  const [filterCounts, setFilterCounts] = useState<{
    all: number;
    missing_written_exam: number;
    missing_testimonial: number;
    missing_saved_contact: number;
    b4_no_vn_new: number;
    b4_no_vn_alumni: number;
    b4_no_vn_all: number;
    alumni_not_registered_b4: number;
    b4_missing_vn_file: number;
  }>({
    all: 0,
    missing_written_exam: 0,
    missing_testimonial: 0,
    missing_saved_contact: 0,
    b4_no_vn_new: 0,
    b4_no_vn_alumni: 0,
    b4_no_vn_all: 0,
    alumni_not_registered_b4: 0,
    b4_missing_vn_file: 0,
  });

  const handleToggleAlumniAccess = async (action: 'open' | 'close') => {
    setIsTogglingAlumniWindow(true);
    try {
      const res = await fetch('/api/pendaftaran/alumni-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          batchId: registrationBatchMeta?.id,
          durationHours: 24,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memperbarui akses khusus alumni');
      }
      toast.success(json.message);
      await refreshAlumniAccess();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui akses khusus alumni');
    } finally {
      setIsTogglingAlumniWindow(false);
    }
  };
  const [recipients, setRecipients] = useState<ActiveThalibah[]>([]);
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(false);
  const [broadcastTemplate, setBroadcastTemplate] = useState(BROADCAST_TEMPLATES[0].body);
  const [selectedBroadcastTmpl, setSelectedBroadcastTmpl] = useState('pembukaan_ujian_tulisan');

  // Broadcast Runner state
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [broadcastIndex, setBroadcastIndex] = useState(0);
  const [broadcastSuccessCount, setBroadcastSuccessCount] = useState(0);
  const [broadcastFailCount, setBroadcastFailCount] = useState(0);
  const [broadcastStatusNote, setBroadcastStatusNote] = useState<string | null>(null);
  const [broadcastLogs, setBroadcastLogs] = useState<Array<{
    name: string;
    phone: string;
    success: boolean;
    messageId?: string;
    error?: string;
  }>>([]);
  const abortBroadcastRef = useRef(false);

  // Individual Form state
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [messageBody, setMessageBody] = useState(INDIVIDUAL_TEMPLATES[0].body(''));
  const [selectedTemplate, setSelectedTemplate] = useState('test');
  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    details?: string;
  } | null>(null);

  // User search state (for individual)
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    full_name: string;
    whatsapp?: string;
    email?: string;
  }>>([]);

  // Admin & Group CC / Tembusan state
  const [adminList, setAdminList] = useState<AdminContact[]>([]);
  const [selectedAdminCc, setSelectedAdminCc] = useState<string[]>([]);
  const [customCcInput, setCustomCcInput] = useState('');
  const [customCcList, setCustomCcList] = useState<string[]>([]);
  const [isCcExpanded, setIsCcExpanded] = useState(false);

  // WhatsApp Groups CC state
  const [whatsappGroups, setWhatsappGroups] = useState<WhatsAppGroup[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [lastGroupsSync, setLastGroupsSync] = useState<string | null>(null);
  const [selectedCcGroups, setSelectedCcGroups] = useState<string[]>([]);
  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [ccTab, setCcTab] = useState<'admin' | 'group'>('admin');

  const toggleGroupCc = (groupId: string) => {
    setSelectedCcGroups(prev =>
      prev.includes(groupId) ? prev.filter(g => g !== groupId) : [...prev, groupId]
    );
  };

  const handleClearAllCc = () => {
    setSelectedAdminCc([]);
    setCustomCcList([]);
    setSelectedCcGroups([]);
  };

  const fetchWhatsappGroups = async (forceRefresh = false) => {
    setIsLoadingGroups(true);
    try {
      const res = await fetch(`/api/admin/whatsapp/groups${forceRefresh ? '?refresh=true' : ''}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setWhatsappGroups(json.data.groups || []);
        if (json.data.lastFetchedAt) {
          setLastGroupsSync(json.data.lastFetchedAt);
        }
        if (forceRefresh) {
          toast.success(`Berhasil menarik ${json.data.groups?.length || 0} grup WhatsApp terbaru!`);
        }
      } else {
        if (forceRefresh) {
          toast.error(json.error || 'Gagal memuat grup WhatsApp');
        }
      }
    } catch (err: any) {
      if (forceRefresh) {
        toast.error('Gagal terhubung ke layanan grup WhatsApp');
      }
    } finally {
      setIsLoadingGroups(false);
    }
  };

  // Local message logs
  const [messageLogs, setMessageLogs] = useState<MessageLog[]>([]);

  // WatZap licenses switcher state
  const [licenses, setLicenses] = useState<WatZapLicenseItem[]>([]);
  const [isLoadingLicenses, setIsLoadingLicenses] = useState(false);
  const [isSwitchingLicense, setIsSwitchingLicense] = useState<string | null>(null);
  const [isTogglingExclusion, setIsTogglingExclusion] = useState<string | null>(null);
  const [confirmDisconnectHash, setConfirmDisconnectHash] = useState<string | null>(null);
  const [allowAutoFallback, setAllowAutoFallback] = useState<boolean>(false);
  const [isLicensePanelOpen, setIsLicensePanelOpen] = useState<boolean>(true);

  const fetchLicenses = async () => {
    setIsLoadingLicenses(true);
    try {
      const res = await fetch('/api/admin/whatsapp/licenses');
      const json = await res.json();
      if (json.success && json.data) {
        setLicenses(json.data.licenses || []);
        if (typeof json.data.allowAutoFallback === 'boolean') {
          setAllowAutoFallback(json.data.allowAutoFallback);
        }
      }
    } catch (err) {
      console.error('Failed to fetch WatZap licenses:', err);
    } finally {
      setIsLoadingLicenses(false);
    }
  };

  const handleSwitchLicense = async (lic: WatZapLicenseItem) => {
    setIsSwitchingLicense(lic.keyHash);
    try {
      const res = await fetch('/api/admin/whatsapp/active-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyHash: lic.keyHash,
          waNumber: lic.waNumber,
          allowAutoFallback,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        if (json.data.status) setStatus(json.data.status);
        if (json.data.licenses?.licenses) {
          setLicenses(json.data.licenses.licenses);
        }
        toast.success(`Nomor pengirim aktif diubah ke ${lic.displayPhoneNumber || lic.waNumber}`);
      } else {
        toast.error(json.error || json.message || 'Gagal mengganti nomor aktif');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengganti nomor WhatsApp');
    } finally {
      setIsSwitchingLicense(null);
    }
  };

  const handleToggleLicenseMTI = async (lic: WatZapLicenseItem, disconnect: boolean) => {
    setIsTogglingExclusion(lic.keyHash);
    try {
      const res = await fetch('/api/admin/whatsapp/active-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: disconnect ? 'disconnect_mti' : 'reconnect_mti',
          keyHash: lic.keyHash,
          waNumber: lic.waNumber,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        if (json.data.status) setStatus(json.data.status);
        if (json.data.licenses?.licenses) {
          setLicenses(json.data.licenses.licenses);
        }
        setConfirmDisconnectHash(null);
        toast.success(
          disconnect
            ? `${lic.displayPhoneNumber || lic.waNumber} diputuskan dari MTI (tetap aktif di WatZap / aplikasi lain)`
            : `${lic.displayPhoneNumber || lic.waNumber} dihubungkan kembali ke MTI`
        );
      } else {
        toast.error(json.error || json.message || 'Gagal memperbarui koneksi nomor di MTI');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui koneksi nomor di MTI');
    } finally {
      setIsTogglingExclusion(null);
    }
  };

  const handleToggleAutoFallback = async (nextValue: boolean) => {
    setAllowAutoFallback(nextValue);
    try {
      const res = await fetch('/api/admin/whatsapp/active-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowAutoFallback: nextValue }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (json.data?.status) setStatus(json.data.status);
        toast.success(
          nextValue
            ? 'Fallback otomatis ke nomor cadangan diaktifkan'
            : 'Fallback otomatis dimatikan (hanya gunakan nomor terpilih)'
        );
      }
    } catch {
      toast.error('Gagal menyimpan pengaturan fallback');
    }
  };

  // Fetch status on load
  const fetchStatus = async () => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/whatsapp/status');
      const json = await res.json();
      if (json.success && json.data) {
        setStatus(json.data);
        if (typeof json.data.watzap?.allowAutoFallback === 'boolean') {
          setAllowAutoFallback(json.data.watzap.allowAutoFallback);
        }
      }
    } catch (err) {
      console.error('Failed to fetch WhatsApp status:', err);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  // Fetch batches & recipients from v_active_thalibah
  const fetchRecipients = async (
    batchId?: string,
    filterOverride?: RecipientFilterKey
  ) => {
    setIsLoadingRecipients(true);
    try {
      const activeFilter = filterOverride || recipientFilter || 'all';
      const qs = new URLSearchParams();
      if (batchId) qs.set('batchId', batchId);
      if (activeFilter) qs.set('filter', activeFilter);
      const url = `/api/admin/whatsapp/recipients${qs.toString() ? `?${qs.toString()}` : ''}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.batches && json.data.batches.length > 0) {
          setBatches(json.data.batches);
          if (!batchId && !selectedBatchId) {
            const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
            const urlBatchId = urlParams?.get('batchId');
            const matchedUrlBatch = urlBatchId
              ? json.data.batches.find((b: BatchInfo) => b.id === urlBatchId)
              : null;
            const b3 = json.data.batches.find((b: BatchInfo) => b.name.includes('Batch 3'));
            const initialBatchId = matchedUrlBatch
              ? matchedUrlBatch.id
              : b3
              ? b3.id
              : json.data.batches[0].id;
            setSelectedBatchId(initialBatchId);
            fetchRecipients(initialBatchId, activeFilter);
            return;
          }
        }
        if (json.data.registrationBatch) {
          setRegistrationBatchMeta(json.data.registrationBatch);
        }
        if (json.data.filterCounts) {
          setFilterCounts((prev) => ({ ...prev, ...json.data.filterCounts }));
        }
        setRecipients(json.data.recipients || []);
        if (Array.isArray(json.data.admins)) {
          setAdminList(json.data.admins);
        }
      }
    } catch (err) {
      console.error('Failed to fetch recipients from v_active_thalibah:', err);
    } finally {
      setIsLoadingRecipients(false);
    }
  };

  useEffect(() => {
    let initFilter: RecipientFilterKey = 'all';
    let initBatchId: string | undefined = undefined;
    const validFilters: RecipientFilterKey[] = [
      'all', 'missing_written_exam', 'missing_testimonial', 'missing_saved_contact',
      'b4_no_vn_new', 'b4_no_vn_alumni', 'b4_no_vn_all', 'alumni_not_registered_b4', 'b4_missing_vn_file',
    ];
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const f = params.get('filter') as RecipientFilterKey | null;
      if (f && validFilters.includes(f)) {
        initFilter = f;
        setRecipientFilter(f);
      }
      const tmplId = params.get('tmpl');
      if (tmplId) {
        const matchedTmpl = BROADCAST_TEMPLATES.find((t) => t.id === tmplId);
        if (matchedTmpl) {
          setSelectedBroadcastTmpl(matchedTmpl.id);
          setBroadcastTemplate(matchedTmpl.body);
          if (!f && (matchedTmpl as any).defaultFilter) {
            initFilter = (matchedTmpl as any).defaultFilter;
            setRecipientFilter(initFilter);
          }
        }
      }
      const bId = params.get('batchId');
      if (bId) {
        initBatchId = bId;
        setSelectedBatchId(bId);
      }
    }
    fetchStatus();
    fetchLicenses();
    fetchRecipients(initBatchId, initFilter);
    fetchWhatsappGroups(false);
    try {
      const saved = localStorage.getItem('mti_wa_logs');
      if (saved) setMessageLogs(JSON.parse(saved));
    } catch {}

    // Tarik daftar grup baru secara berkala setiap 5 menit
    const groupInterval = setInterval(() => {
      fetchWhatsappGroups(false);
    }, 5 * 60 * 1000);

    return () => clearInterval(groupInterval);
  }, []);

  const toggleAdminCc = (phone: string) => {
    setSelectedAdminCc(prev => 
      prev.includes(phone) ? prev.filter(p => p !== phone) : [...prev, phone]
    );
  };

  const addCustomCc = () => {
    const trimmed = customCcInput.trim().replace(/[^0-9+]/g, '');
    if (!trimmed) return;
    if (!customCcList.includes(trimmed)) {
      setCustomCcList(prev => [...prev, trimmed]);
    }
    setCustomCcInput('');
  };

  const removeCustomCc = (phone: string) => {
    setCustomCcList(prev => prev.filter(p => p !== phone));
  };

  const getAllCcNumbers = () => {
    return Array.from(new Set([...selectedAdminCc, ...customCcList])).filter(Boolean);
  };

  const handleBatchChange = (batchId: string) => {
    setSelectedBatchId(batchId);
    fetchRecipients(batchId, recipientFilter);
  };

  const handleRecipientFilterChange = (nextFilter: RecipientFilterKey) => {
    setRecipientFilter(nextFilter);
    fetchRecipients(selectedBatchId, nextFilter);
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplate(templateId);
    const tmpl = INDIVIDUAL_TEMPLATES.find(t => t.id === templateId);
    if (tmpl) {
      setMessageBody(tmpl.body(recipientName));
    }
  };

  const handleBroadcastTmplChange = (tmplId: string) => {
    setSelectedBroadcastTmpl(tmplId);
    const tmpl = BROADCAST_TEMPLATES.find(t => t.id === tmplId) as any;
    if (tmpl) {
      setBroadcastTemplate(tmpl.body);
      if (tmpl.defaultFilter && tmpl.defaultFilter !== recipientFilter) {
        setRecipientFilter(tmpl.defaultFilter);
        fetchRecipients(selectedBatchId, tmpl.defaultFilter);
      }
    }
  };

  const handleRecipientNameChange = (name: string) => {
    setRecipientName(name);
    const tmpl = INDIVIDUAL_TEMPLATES.find(t => t.id === selectedTemplate);
    if (tmpl) {
      setMessageBody(tmpl.body(name));
    }
  };

  const handleSearchUsers = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingUsers(true);
    try {
      const res = await fetch(`/api/admin/users?search=${encodeURIComponent(searchQuery)}&pageSize=5`);
      const json = await res.json();
      if (json.success && json.data) {
        setSearchResults(json.data);
      }
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const selectUser = (u: { full_name: string; whatsapp?: string }) => {
    handleRecipientNameChange(u.full_name);
    if (u.whatsapp) {
      setRecipientPhone(u.whatsapp);
    }
    setSearchResults([]);
    setSearchQuery('');
  };

  // Run broadcast runner directly with safe randomized throttling (4-7s + batch pause + auto-stop on error/limit)
  const startBroadcast = async () => {
    if (recipients.length === 0 || !broadcastTemplate.trim()) return;
    
    setIsBroadcasting(true);
    setIsPaused(false);
    abortBroadcastRef.current = false;
    setBroadcastIndex(0);
    setBroadcastSuccessCount(0);
    setBroadcastFailCount(0);
    setBroadcastLogs([]);
    setBroadcastStatusNote('Memulai pengiriman dengan jeda aman acak 4–7 detik & istirahat per 15 pesan...');

    const activeCcNumbers = getAllCcNumbers();
    let stoppedByError = false;
    let consecutiveErrors = 0;

    for (let i = 0; i < recipients.length; i++) {
      if (abortBroadcastRef.current) {
        break;
      }

      setBroadcastIndex(i + 1);
      const recipient = recipients[i];
      setBroadcastStatusNote(`Mengirim ke ${recipient.fullName} (${i + 1}/${recipients.length})...`);

      try {
        const res = await fetch('/api/admin/whatsapp/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messageTemplate: broadcastTemplate,
            singleRecipient: recipient,
          }),
        });

        const json = await res.json();
        if (json.success && json.data?.success) {
          consecutiveErrors = 0;
          setBroadcastSuccessCount(prev => prev + 1);
          setBroadcastLogs(prev => [
            { name: recipient.fullName, phone: recipient.whatsapp, success: true, messageId: json.data?.messageId },
            ...prev
          ]);
        } else {
          const errMsg = json.data?.error || json.message || 'Gagal mengirim pesan';
          setBroadcastFailCount(prev => prev + 1);
          setBroadcastLogs(prev => [
            { name: recipient.fullName, phone: recipient.whatsapp, success: false, error: errMsg },
            ...prev
          ]);

          const errClass = classifyWhatsAppError(errMsg, {
            rateLimited: json.data?.rateLimited,
            fatalInstanceError: json.data?.fatalInstanceError,
          });
          if (errClass.shouldStopBatch) {
            stoppedByError = true;
            const stopText = `Broadcast dihentikan otomatis: ${errMsg}`;
            setBroadcastStatusNote(stopText);
            toast.error(stopText);
            break;
          }

          consecutiveErrors++;
          if (consecutiveErrors >= 3) {
            stoppedByError = true;
            const stopText = `Broadcast dihentikan otomatis setelah ${consecutiveErrors} kegagalan berturut-turut (${errMsg})`;
            setBroadcastStatusNote(stopText);
            toast.error(stopText);
            break;
          }
        }
      } catch (err) {
        const errMsg = (err as Error).message || 'Network error';
        setBroadcastFailCount(prev => prev + 1);
        setBroadcastLogs(prev => [
          { name: recipient.fullName, phone: recipient.whatsapp, success: false, error: errMsg },
          ...prev
        ]);
        consecutiveErrors++;
        if (consecutiveErrors >= 3) {
          stoppedByError = true;
          const stopText = `Broadcast dihentikan otomatis setelah ${consecutiveErrors} gangguan koneksi berturut-turut`;
          setBroadcastStatusNote(stopText);
          toast.error(stopText);
          break;
        }
      }

      if (i < recipients.length - 1 && !abortBroadcastRef.current) {
        const waitRes = await waitBetweenWhatsAppMessages(i, recipients.length, {
          shouldAbort: () => abortBroadcastRef.current,
          onWaitStart: ({ delayMs, batchPaused }) => {
            const sec = Math.round(delayMs / 1000);
            setBroadcastStatusNote(
              batchPaused
                ? `Istirahat antar batch (${sec} detik) setelah ${i + 1} pesan untuk mencegah blokir WhatsApp...`
                : `Jeda aman ${sec} detik sebelum penerima berikutnya...`
            );
          },
        });
        if (waitRes.aborted) {
          break;
        }
      }
    }

    // Kirim tembusan salinan broadcast ke nomor Admin yang diceklis (hanya jika tidak dihentikan error/abort)
    if (activeCcNumbers.length > 0 && !abortBroadcastRef.current && !stoppedByError) {
      const selectedBatchName = batches.find(b => b.id === selectedBatchId)?.name || 'Batch Thalibah';
      const ccBroadcastMsg = `_📌 [TEMBUSAN BROADCAST ADMIN MTI]_\n\n*Laporan Pengiriman Broadcast ke ${recipients.length} Thalibah:*\n• Angkatan: *${selectedBatchName}*\n• Waktu: *${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB*\n\n*Isi Pesan Broadcast:*\n━━━━━━━━━━━━━━\n${broadcastTemplate}\n━━━━━━━━━━━━━━\n*(Tembusan resmi terkirim otomatis ke Admin MTI)*`;
      
      for (let idx = 0; idx < activeCcNumbers.length; idx++) {
        if (abortBroadcastRef.current) break;
        const ccPhone = activeCcNumbers[idx];
        try {
          await fetch('/api/admin/whatsapp/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: ccPhone,
              message: ccBroadcastMsg,
              sourceTag: 'individual_cc',
            }),
          });
        } catch (ccErr) {
          console.error('Failed to send broadcast CC to:', ccPhone, ccErr);
        }
        if (idx < activeCcNumbers.length - 1) {
          await waitBetweenWhatsAppMessages(idx, activeCcNumbers.length, {
            shouldAbort: () => abortBroadcastRef.current,
          });
        }
      }
    }

    // Kirim tembusan salinan broadcast ke grup WhatsApp yang diceklis
    if (selectedCcGroups.length > 0 && !abortBroadcastRef.current && !stoppedByError) {
      const selectedBatchName = batches.find(b => b.id === selectedBatchId)?.name || 'Batch Thalibah';
      const ccGroupBroadcastMsg = `_📌 [TEMBUSAN BROADCAST ADMIN MTI]_\n\n*Laporan Pengiriman Broadcast ke ${recipients.length} Thalibah:*\n• Angkatan: *${selectedBatchName}*\n• Waktu: *${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB*\n\n*Isi Pesan Broadcast:*\n━━━━━━━━━━━━━━\n${broadcastTemplate}\n━━━━━━━━━━━━━━\n*(Tembusan resmi terkirim otomatis ke Grup WhatsApp MTI)*`;

      for (let idx = 0; idx < selectedCcGroups.length; idx++) {
        if (abortBroadcastRef.current) break;
        const grpId = selectedCcGroups[idx];
        try {
          await fetch('/api/admin/whatsapp/send-group', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              groupId: grpId,
              message: ccGroupBroadcastMsg,
              sourceTag: 'individual_cc',
            }),
          });
        } catch (grpErr) {
          console.error('Failed to send broadcast CC to group:', grpId, grpErr);
        }
        if (idx < selectedCcGroups.length - 1) {
          await waitBetweenWhatsAppMessages(idx, selectedCcGroups.length, {
            shouldAbort: () => abortBroadcastRef.current,
          });
        }
      }
    }

    if (!stoppedByError && !abortBroadcastRef.current) {
      setBroadcastStatusNote('Broadcast selesai dijalankan dengan throttling aman.');
    }
    setIsBroadcasting(false);
  };

  const stopBroadcast = () => {
    abortBroadcastRef.current = true;
    setBroadcastStatusNote('Broadcast dihentikan oleh admin.');
    setIsBroadcasting(false);
  };

  // Kirim Pesan Satuan
  const handleSendSingleMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientPhone.trim() || !messageBody.trim()) return;

    setIsSending(true);
    setSendFeedback(null);

    try {
      const activeCcNumbers = getAllCcNumbers();
      const res = await fetch('/api/admin/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: recipientPhone.trim(),
          recipientName: recipientName.trim() || undefined,
          message: messageBody.trim(),
          ccNumbers: activeCcNumbers.length > 0 ? activeCcNumbers : undefined,
          ccGroupIds: selectedCcGroups.length > 0 ? selectedCcGroups : undefined,
        }),
      });

      const json = await res.json();

      if (json.success) {
        const newLog: MessageLog = {
          id: json.data?.messageId || Date.now().toString(),
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          recipient: recipientPhone,
          message: messageBody,
          status: 'sent',
          provider: json.data?.provider || 'watzap',
          messageId: json.data?.messageId,
        };

        const updatedLogs = [newLog, ...messageLogs.slice(0, 19)];
        setMessageLogs(updatedLogs);
        try {
          localStorage.setItem('mti_wa_logs', JSON.stringify(updatedLogs));
        } catch {}

        setSendFeedback({
          type: 'success',
          text: activeCcNumbers.length > 0 
            ? `Pesan WhatsApp berhasil dikirim ke ${recipientPhone} & tembusan ke ${activeCcNumbers.length} nomor Admin!`
            : `Pesan WhatsApp berhasil dikirim ke ${recipientPhone}!`,
          details: json.data?.messageId ? `Message ID: ${json.data.messageId}` : undefined,
        });
      } else {
        const errorMsg = json.error?.message || json.message || 'Gagal mengirim pesan WhatsApp.';
        setSendFeedback({
          type: 'error',
          text: errorMsg,
          details: json.data?.details ? JSON.stringify(json.data.details) : undefined,
        });
      }
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: (err as Error).message || 'Terjadi kesalahan jaringan saat mengirim pesan.',
      });
    } finally {
      setIsSending(false);
    }
  };

  // Preview teks terpersonalisasi untuk thalibah pertama
  const selectedBatchMeta = batches.find((b) => b.id === selectedBatchId);
  const sampleThalibah = recipients[0] || {
    fullName: 'Fulanah binti Fulan',
    namaKunyah: 'Ummu Fulan',
    confirmedChosenJuz: '30B',
    halaqahName: 'Halaqah 01',
    batchName: selectedBatchMeta?.name || 'Tikrar Tahfidz MTI Batch 3',
    examOpenDateFormatted: selectedBatchMeta?.exam_open_label || 'Sabtu, 28 November 2026 pukul 00:00 WIB',
    examCloseDateFormatted: selectedBatchMeta?.exam_close_label || 'Sabtu, 5 Desember 2026 pukul 00:00 WIB',
  };
  const personalizedPreview = broadcastTemplate
    .replace(/\{nama\}/gi, sampleThalibah.fullName)
    .replace(/\{kunyah\}/gi, sampleThalibah.namaKunyah || sampleThalibah.fullName)
    .replace(/\{juz\}/gi, sampleThalibah.confirmedChosenJuz || '-')
    .replace(/\{halaqah\}/gi, sampleThalibah.halaqahName || 'Halaqah Tikrar')
    .replace(/\{batch\}/gi, sampleThalibah.batchName || selectedBatchMeta?.name || 'Tikrar Tahfidz MTI Batch 3')
    .replace(/\{tgl_buka_ujian\}/gi, sampleThalibah.examOpenDateFormatted || selectedBatchMeta?.exam_open_label || 'Sabtu, 28 November 2026 pukul 00:00 WIB')
    .replace(/\{tgl_tutup_ujian\}/gi, sampleThalibah.examCloseDateFormatted || selectedBatchMeta?.exam_close_label || 'Sabtu, 5 Desember 2026 pukul 00:00 WIB');

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20">
      {/* Header Bar */}
      <div className="bg-white border-b border-gray-100 mb-8 sticky top-0 z-20 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link
                href="/admin"
                className="p-2.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all border border-transparent hover:border-gray-200"
                title="Kembali ke Dashboard Admin"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-emerald-600 uppercase tracking-[0.2em] mb-0.5">
                  <Shield className="h-3 w-3" />
                  <span>Authority Communication Console</span>
                </div>
                <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                  Broadcast & Notifikasi WhatsApp
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100 flex items-center gap-1.5">
                    <Zap className="h-3 w-3" />
                    Layanan Resmi MTI
                  </span>
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { fetchStatus(); fetchLicenses(); fetchRecipients(selectedBatchId); setOutboxRefreshSignal((n) => n + 1); }}
                disabled={isLoadingStatus || isLoadingRecipients}
                className="rounded-xl border-gray-200 text-xs font-semibold gap-2"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingStatus || isLoadingRecipients ? 'animate-spin' : ''}`} />
                Segarkan Data
              </Button>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveTab('inbox')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'inbox'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Kotak Masuk (Live Chat Inbox)
            </button>
            <button
              onClick={() => setActiveTab('outbox')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'outbox'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
              }`}
            >
              <MailCheck className="h-4 w-4" />
              <span>Kotak Keluar (Outbox)</span>
              {outboxSummary && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                    activeTab === 'outbox'
                      ? 'bg-white/20 text-white'
                      : outboxSummary.failedAll > 0
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {outboxSummary.failedAll > 0
                    ? `${outboxSummary.failedAll} Gagal`
                    : `${outboxSummary.totalAll}`}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('broadcast')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'broadcast'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
              }`}
            >
              <Users className="h-4 w-4" />
              Broadcast Thalibah Aktif
            </button>
            <button
              onClick={() => setActiveTab('individual')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'individual'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
              }`}
            >
              <Send className="h-4 w-4" />
              Kirim Pesan Perorangan
            </button>
            <button
              onClick={() => setActiveTab('auto')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'auto'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200/70'
              }`}
            >
              <Bot className="h-4 w-4" />
              <span>Pesan Otomatis</span>
              {autoMsgStats && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                    activeTab === 'auto'
                      ? 'bg-white/20 text-white'
                      : autoMsgStats.active > 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {autoMsgStats.active}/{autoMsgStats.total} Aktif
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Status Card */}
        <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden bg-white">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className={`p-3.5 rounded-2xl ${
                  status?.watzap?.isConnected 
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                    : 'bg-amber-50 text-amber-600 border border-amber-100'
                }`}>
                  <Phone className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-gray-900 text-base">
                      Layanan WhatsApp Gateway Resmi
                    </h3>
                    {status?.watzap?.fallbackActive ? (
                      <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100 border-amber-300 text-xs">
                        Mode Cadangan Aktif
                      </Badge>
                    ) : status?.watzap?.isConnected ? (
                      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-emerald-200 text-xs">
                        Aktif & Terhubung
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-amber-200 text-xs">
                        Memeriksa Koneksi
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    Nomor Pengirim:{' '}
                    <span className="font-semibold text-gray-700 font-mono">
                      {status?.watzap?.displayPhoneNumber || '0813-8884-240'}
                    </span>
                    {` (${status?.watzap?.accountName || "Markaz Tikrar Indonesia"})`}
                    {status?.watzap?.plan && ` • Paket ${status.watzap.plan}`}
                  </p>
                  {status?.watzap?.fallbackActive && (
                    <p className="text-[11px] text-amber-700 font-medium mt-1">
                      Nomor utama sedang offline — pengiriman otomatis dialihkan via nomor cadangan{" "}
                      <span className="font-mono font-bold">{status.watzap.fallbackSenderNumber || "-"}</span>.{" "}
                      Mohon scan ulang QR perangkat utama di app.watzap.id.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    fetchStatus();
                    fetchLicenses();
                  }}
                  disabled={isLoadingStatus || isLoadingLicenses}
                  className="rounded-xl text-xs h-9 border-gray-200 gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingStatus || isLoadingLicenses ? 'animate-spin' : ''}`} />
                  Cek Status
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsLicensePanelOpen((prev) => !prev)}
                  className="rounded-xl text-xs h-9 border-emerald-200 text-emerald-800 hover:bg-emerald-50 font-semibold"
                >
                  {isLicensePanelOpen ? 'Tutup Switcher Nomor' : 'Ganti Nomor Pengirim'}
                </Button>
                <div className="flex items-center gap-3 bg-gray-50 px-4 py-2.5 rounded-2xl border border-gray-100">
                  <div className="text-right">
                    <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                      Sumber Data Thalibah
                    </div>
                    <div className="text-xs font-bold text-emerald-700 flex items-center justify-end gap-1.5 mt-0.5">
                      <UserCheck className="h-3.5 w-3.5" />
                      v_active_thalibah (Strict Filter)
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {isLicensePanelOpen && (
              <div className="mt-5 pt-5 border-t border-gray-100 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-gray-900 flex flex-wrap items-center gap-2">
                      <span>Pilihan Nomor Lisensi WatZap (Nomor Pengirim Notifikasi)</span>
                      {status?.watzap?.activeNumberKeyMasked && (
                        <Badge variant="outline" className="font-mono text-[10px] text-gray-600">
                          Key: {status.watzap.activeNumberKeyMasked}
                        </Badge>
                      )}
                      {licenses.some((l) => l.isExcludedFromMTI) && (
                        <Badge variant="outline" className="text-[10px] border-amber-300 bg-amber-50 text-amber-800">
                          {licenses.filter((l) => l.isExcludedFromMTI).length} nomor diputus dari MTI
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Pilih nomor aktif MTI atau klik <span className="font-semibold text-gray-700">Putuskan dari MTI</span> untuk nomor bersama akun WatZap (misal AQLI) tanpa logout dari WatZap.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-gray-700 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowAutoFallback}
                      onChange={(e) => handleToggleAutoFallback(e.target.checked)}
                      className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="font-medium">Fallback otomatis ke nomor lain jika offline (OFF = aman, tidak pakai nomor HP pribadi)</span>
                  </label>
                </div>

                {isLoadingLicenses && licenses.length === 0 ? (
                  <div className="text-xs text-gray-500 py-3 flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    Memuat daftar lisensi WatZap...
                  </div>
                ) : licenses.length === 0 ? (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    Belum ada daftar lisensi WatZap yang termuat. Pastikan WATZAP_API_KEY aktif dan klik &quot;Cek Status&quot;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {licenses.map((lic) => {
                      const isSwitching = isSwitchingLicense === lic.keyHash;
                      const isToggling = isTogglingExclusion === lic.keyHash;
                      const isExcluded = Boolean(lic.isExcludedFromMTI);
                      const isConfirmingDisconnect = confirmDisconnectHash === lic.keyHash;
                      const isBusy = Boolean(isSwitchingLicense || isTogglingExclusion);
                      return (
                        <div
                          key={lic.keyHash || lic.waNumber}
                          className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-all ${
                            lic.isActivePrimary
                              ? 'border-emerald-400 bg-emerald-50/60 shadow-xs'
                              : isExcluded
                              ? 'border-dashed border-gray-300 bg-gray-50/90'
                              : 'border-gray-200 bg-white hover:border-gray-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className={`font-mono font-bold text-sm ${isExcluded ? 'text-gray-500' : 'text-gray-900'}`}>
                                {lic.displayPhoneNumber || lic.waNumber || 'Nomor Tidak Diketahui'}
                              </div>
                              <div className="text-[11px] text-gray-500 font-mono mt-0.5">
                                {lic.maskedKey} • {lic.type}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {isExcluded ? (
                                <>
                                  <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100 border-amber-200 text-[10px]">
                                    Diputus dari MTI
                                  </Badge>
                                  <Badge variant="outline" className="text-[10px] text-gray-500 border-gray-200 bg-white">
                                    {lic.isOnlineLive ? 'Online di WatZap' : 'Offline di WatZap'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  {lic.isOnlineLive ? (
                                    <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-emerald-200 text-[10px]">
                                      Online
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-red-100 text-red-800 hover:bg-red-100 border-red-200 text-[10px]">
                                      Offline
                                    </Badge>
                                  )}
                                  {lic.isActivePrimary && (
                                    <Badge className="bg-emerald-700 text-white hover:bg-emerald-700 text-[10px]">
                                      Aktif Dipakai
                                    </Badge>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {isExcluded ? (
                            <div className="space-y-2 pt-1.5 border-t border-gray-200/80">
                              <p className="text-[10px] text-gray-500 leading-relaxed">
                                Diabaikan sistem MTI (tidak dipakai kirim pesan, fallback, maupun inbox). Tetap aman aktif di WatZap / aplikasi lain (mis. AQLI).
                              </p>
                              <div className="flex justify-end">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy}
                                  onClick={() => handleToggleLicenseMTI(lic, false)}
                                  className="h-7 rounded-xl text-[11px] px-3 border-emerald-200 text-emerald-800 hover:bg-emerald-50 gap-1"
                                >
                                  <Link2 className="h-3 w-3" />
                                  {isToggling ? 'Menghubungkan...' : 'Hubungkan ke MTI'}
                                </Button>
                              </div>
                            </div>
                          ) : isConfirmingDisconnect ? (
                            <div className="space-y-2 pt-2 border-t border-amber-200 bg-amber-50/70 -mx-1 px-2.5 py-2 rounded-xl">
                              <p className="text-[10px] text-amber-900 leading-relaxed">
                                Putuskan nomor ini dari <strong>MTI saja</strong>? Nomor tetap tersambung di WatZap (aman untuk AQLI/app lain), hanya tidak dipakai MTI.
                              </p>
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDisconnectHash(null)}
                                  className="h-6 rounded-lg text-[10px] px-2.5 border-gray-200 bg-white text-gray-600"
                                >
                                  Batal
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => handleToggleLicenseMTI(lic, true)}
                                  className="h-6 rounded-lg text-[10px] px-2.5 bg-red-600 hover:bg-red-700 text-white"
                                >
                                  {isToggling ? 'Memutuskan...' : 'Ya, Putuskan dari MTI'}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-gray-100">
                              <span className="text-[10px] text-gray-400">
                                {lic.waNumber.endsWith('4240')
                                  ? 'Nomor Resmi Utama (...4240)'
                                  : lic.isEnvDefault
                                  ? 'Default .env'
                                  : 'Lisensi Cadangan'}
                              </span>
                              {lic.isActivePrimary ? (
                                <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Aktif
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDisconnectHash(lic.keyHash)}
                                    className="h-7 rounded-xl text-[11px] px-2.5 border-red-200 text-red-700 hover:bg-red-50 gap-1"
                                    title="Putuskan nomor ini dari MTI saja tanpa logout di WatZap"
                                  >
                                    <Unlink className="h-3 w-3" />
                                    Putuskan dari MTI
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={lic.isOnlineLive ? 'default' : 'outline'}
                                    disabled={isBusy}
                                    onClick={() => handleSwitchLicense(lic)}
                                    className={`h-7 rounded-xl text-[11px] px-3 ${
                                      lic.isOnlineLive
                                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                        : 'border-gray-200 text-gray-600'
                                    }`}
                                  >
                                    {isSwitching ? 'Mengaktifkan...' : 'Gunakan Nomor Ini'}
                                  </Button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* TAB 0: KOTAK MASUK & LIVE CHAT INBOX */}
        {activeTab === 'inbox' && (
          <div className="space-y-6">
            <WhatsAppInboxTab senderNumber={status?.watzap?.displayPhoneNumber || status?.watzap?.senderNumber || "0813-8884-240"} />
          </div>
        )}

        {/* TAB 0.5: KOTAK KELUAR / OUTBOX */}
        {activeTab === 'outbox' && (
          <div className="space-y-6">
            <WhatsAppOutboxTab
              onSummaryChange={handleOutboxSummaryChange}
              refreshSignal={outboxRefreshSignal}
            />
          </div>
        )}

        {/* TAB 3: PESAN OTOMATIS ON/OFF */}
        {activeTab === 'auto' && (
          <div className="space-y-6">
            <WhatsAppAutoMessagesTab
              onCountChange={handleAutoMsgCountChange}
            />
          </div>
        )}

        {/* TAB 1: BROADCAST PER BATCH (MENGGUNAKAN v_active_thalibah) */}
        {activeTab === 'broadcast' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form Broadcast (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden bg-white">
                <CardHeader className="border-b border-gray-100 px-6 py-5">
                  <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="h-5 w-5 text-emerald-600" />
                      Broadcast Pesan ke Thalibah Aktif
                    </div>
                    <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                      Single Source of Truth
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* Batch Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between">
                      <span>Pilih Angkatan (Batch) *</span>
                      <span className="text-xs text-emerald-600 font-semibold lowercase">
                        {recipients.length} thalibah siap dikirim
                      </span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {batches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleBatchChange(b.id)}
                          className={`p-3.5 rounded-2xl border text-left transition-all ${
                            selectedBatchId === b.id
                              ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 shadow-sm font-bold ring-1 ring-emerald-500'
                              : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <div className="text-xs truncate">{b.name}</div>
                          <div className="text-[11px] text-gray-500 font-normal mt-1 flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="font-bold text-emerald-700">{b.active_count}</span> thalibah aktif (approved & non-blacklist)
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Target Audience Filter Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between">
                      <span>Filter Target Penerima *</span>
                      <a href="/admin/whatsapp/kontak" className="text-[11px] font-semibold normal-case text-emerald-700 underline">
                        Lihat status simpan nomor MTI
                      </a>
                      <span className="text-[11px] text-gray-500 font-normal">
                        Menampilkan {recipients.length} dari {filterCounts.all} thalibah aktif
                      </span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('all')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'all'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-1 ring-emerald-500'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Semua Thalibah Aktif</div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          {filterCounts.all} Thalibah
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('missing_written_exam')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'missing_written_exam'
                            ? 'border-blue-500 bg-blue-50 text-blue-950 font-bold ring-1 ring-blue-500'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Belum Ujian Tulisan</div>
                        <div className="text-[11px] text-blue-700 font-semibold mt-0.5">
                          {filterCounts.missing_written_exam} Thalibah Belum CBT
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('missing_testimonial')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'missing_testimonial'
                            ? 'border-amber-500 bg-amber-50 text-amber-950 font-bold ring-1 ring-amber-500'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Belum Kirim Testimoni</div>
                        <div className="text-[11px] text-amber-800 font-semibold mt-0.5">
                          {filterCounts.missing_testimonial} Thalibah Belum Isi
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('missing_saved_contact')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'missing_saved_contact'
                            ? 'border-rose-500 bg-rose-50 text-rose-950 font-bold ring-1 ring-rose-500'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Belum Simpan Nomor MTI</div>
                        <div className="text-[11px] text-rose-800 font-semibold mt-0.5">
                          {filterCounts.missing_saved_contact} Thalibah Belum Simpan
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Segmen Pendaftaran Batch Terbaru & Alumni (List 17 Des) */}
                  <div className="space-y-2.5 pt-2 border-t border-gray-100">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-purple-900 uppercase tracking-wider block">
                          Segmen Pendaftaran {registrationBatchMeta?.name || 'Batch 4'} &amp; Alumni
                        </span>
                        <span className="text-[11px] text-gray-500">
                          Target otomatis mengecualikan pendaftar yang file VN-nya hilang dari daftar &quot;Belum Kirim VN&quot;.
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {alumniAccess?.isWindowActive ? (
                          <button
                            type="button"
                            onClick={() => handleToggleAlumniAccess('close')}
                            disabled={isTogglingAlumniWindow}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            {isTogglingAlumniWindow ? 'Menutup...' : 'Tutup Akses Alumni 24J'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleAlumniAccess('open')}
                            disabled={isTogglingAlumniWindow}
                            className="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {isTogglingAlumniWindow ? 'Membuka...' : 'Buka Akses Alumni 24 Jam'}
                          </button>
                        )}
                      </div>
                    </div>

                    {alumniAccess?.isWindowActive && alumniAccess.expiresAtWib && (
                      <div className="bg-purple-50 border border-purple-200 rounded-xl px-3.5 py-2 text-xs text-purple-900 flex items-center gap-2">
                        <Clock className="h-4 w-4 text-purple-700 shrink-0" />
                        <span>
                          <strong>Akses Pendaftaran Khusus Alumni AKTIF</strong> untuk {alumniAccess.window?.batch_name || 'Batch 4'} hingga{' '}
                          <strong>{alumniAccess.expiresAtWib}</strong>.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('b4_no_vn_all')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'b4_no_vn_all'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold ring-1 ring-emerald-600'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Semua Belum VN (B4)</div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          {filterCounts.b4_no_vn_all} Pendaftar (Baru+Alumni)
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('b4_no_vn_new')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'b4_no_vn_new'
                            ? 'border-sky-600 bg-sky-50 text-sky-950 font-bold ring-1 ring-sky-600'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Pendaftar Baru Belum VN</div>
                        <div className="text-[11px] text-sky-700 font-semibold mt-0.5">
                          {filterCounts.b4_no_vn_new} Pendaftar Baru
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('b4_no_vn_alumni')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'b4_no_vn_alumni'
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold ring-1 ring-indigo-600'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Alumni B4 Belum VN</div>
                        <div className="text-[11px] text-indigo-700 font-semibold mt-0.5">
                          {filterCounts.b4_no_vn_alumni} Alumni B4
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('alumni_not_registered_b4')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'alumni_not_registered_b4'
                            ? 'border-purple-600 bg-purple-50 text-purple-950 font-bold ring-1 ring-purple-600'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">Alumni Belum Daftar B4</div>
                        <div className="text-[11px] text-purple-700 font-semibold mt-0.5">
                          {filterCounts.alumni_not_registered_b4} Alumni (Akses 24J)
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRecipientFilterChange('b4_missing_vn_file')}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          recipientFilter === 'b4_missing_vn_file'
                            ? 'border-amber-600 bg-amber-50 text-amber-950 font-bold ring-1 ring-amber-600'
                            : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <div className="text-xs font-bold">⚠️ File VN Hilang (B4)</div>
                        <div className="text-[11px] text-amber-800 font-semibold mt-0.5">
                          {filterCounts.b4_missing_vn_file} Pendaftar (Rekam Ulang)
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Template Broadcast Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Template Pesan Resmi
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {BROADCAST_TEMPLATES.map((tmpl) => (
                        <button
                          key={tmpl.id}
                          type="button"
                          onClick={() => handleBroadcastTmplChange(tmpl.id)}
                          className={`px-3 py-2 rounded-xl text-xs transition-all border ${
                            selectedBroadcastTmpl === tmpl.id
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold'
                              : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                          }`}
                        >
                          {tmpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Template Variable Guide */}
                  <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800">
                      <Sparkles className="h-4 w-4" /> Variabel Personalisasi Otomatis:
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px]">
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{nama}"} = Nama Lengkap</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{kunyah}"} = Nama Kunyah</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{juz}"} = Juz Pilihan</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{halaqah}"} = Nama Halaqah</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{batch}"} = Nama Batch</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{tgl_buka_ujian}"} = Tgl & Jam Buka Ujian Tulisan</span>
                      <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-200">{"{tgl_tutup_ujian}"} = Batas Akhir Ujian Tulisan</span>
                    </div>
                  </div>

                  {/* Textarea Template */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Isi Pesan Broadcast *
                    </label>
                    <Textarea
                      rows={10}
                      value={broadcastTemplate}
                      onChange={(e) => setBroadcastTemplate(e.target.value)}
                      className="rounded-2xl border-gray-200 text-sm leading-relaxed"
                      required
                    />
                  </div>

                                    <CcSelectorCard
                    adminList={adminList}
                    selectedAdminCc={selectedAdminCc}
                    toggleAdminCc={toggleAdminCc}
                    customCcList={customCcList}
                    customCcInput={customCcInput}
                    setCustomCcInput={setCustomCcInput}
                    addCustomCc={addCustomCc}
                    removeCustomCc={removeCustomCc}
                    whatsappGroups={whatsappGroups}
                    isLoadingGroups={isLoadingGroups}
                    lastGroupsSync={lastGroupsSync}
                    fetchWhatsappGroups={fetchWhatsappGroups}
                    selectedCcGroups={selectedCcGroups}
                    toggleGroupCc={toggleGroupCc}
                    isCcExpanded={isCcExpanded}
                    setIsCcExpanded={setIsCcExpanded}
                    ccTab={ccTab}
                    setCcTab={setCcTab}
                    groupSearchQuery={groupSearchQuery}
                    setGroupSearchQuery={setGroupSearchQuery}
                    onClearAll={handleClearAllCc}
                  />

                  {/* Action Controls */}
                  <div className="space-y-3 pt-2">
                    {isBroadcasting ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-gray-700">
                          <span>Mengirim Broadcast: {broadcastIndex} / {recipients.length} thalibah</span>
                          <span className="text-emerald-600 font-mono">
                            {Math.round((broadcastIndex / Math.max(recipients.length, 1)) * 100)}%
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full bg-gray-200 h-3 rounded-full overflow-hidden">
                          <div 
                            className="bg-emerald-600 h-full transition-all duration-300"
                            style={{ width: `${(broadcastIndex / Math.max(recipients.length, 1)) * 100}%` }}
                          />
                        </div>
                        {broadcastStatusNote && (
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-medium">
                            {broadcastStatusNote}
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-emerald-700 font-semibold">Berhasil: {broadcastSuccessCount}</span>
                          <span className="text-red-600 font-semibold">Gagal: {broadcastFailCount}</span>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={stopBroadcast}
                            className="rounded-xl text-xs gap-1.5"
                          >
                            Hentikan Broadcast
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {broadcastStatusNote && (
                          <div className="text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 font-medium">
                            {broadcastStatusNote}
                          </div>
                        )}
                        <Button
                          type="button"
                          onClick={startBroadcast}
                          disabled={isBroadcasting || recipients.length === 0 || !broadcastTemplate.trim()}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-6 font-bold text-base shadow-lg shadow-emerald-600/20 gap-2"
                        >
                          <Send className="h-5 w-5" />
                          Kirim Broadcast ke {recipients.length} Thalibah Aktif
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Live Personalized Preview & List (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Preview Chat */}
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden">
                <CardHeader className="bg-gray-100 border-b border-gray-200 px-5 py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
                        MTI
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-800">
                          Markaz Tikrar Indonesia (0813-8884-240)
                        </div>
                        <div className="text-[10px] text-gray-500">Pratinjau Pesan Terpersonalisasi</div>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-white text-emerald-600 border-emerald-200">
                      Sample: {sampleThalibah.fullName}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-4 bg-[#ECE5DD] min-h-[300px] flex flex-col justify-end">
                  <div className="bg-[#DCF8C6] p-3.5 rounded-2xl rounded-tr-none max-w-[95%] ml-auto shadow-sm border border-emerald-100 text-sm text-gray-800 space-y-2">
                    <div className="whitespace-pre-line leading-relaxed text-xs">
                      {personalizedPreview}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-[10px] text-gray-500 pt-1 font-mono">
                      <span>{new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                      <Check className="h-3 w-3 text-emerald-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Verified Recipients List */}
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden bg-white">
                <CardHeader className="px-5 py-4 border-b border-gray-100 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-emerald-600" />
                    Daftar Penerima Terverifikasi (v_active_thalibah)
                  </CardTitle>
                  <span className="text-xs text-gray-400 font-mono">
                    {recipients.length} thalibah
                  </span>
                </CardHeader>
                <CardContent className="p-4">
                  {isLoadingRecipients ? (
                    <div className="text-center py-8 text-gray-400 text-xs">
                      <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-emerald-600" />
                      Memuat data dari database view...
                    </div>
                  ) : recipients.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 text-xs">
                      Tidak ada thalibah aktif pada batch yang dipilih.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                      {recipients.map((r, idx) => (
                        <div
                          key={r.userId}
                          className="p-2.5 rounded-xl border border-gray-100 bg-gray-50/50 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-gray-800">
                              {idx + 1}. {r.fullName}
                            </div>
                            <div className="text-[11px] text-gray-500 font-mono">
                              {r.whatsapp} • {r.confirmedChosenJuz || 'Juz -'}
                            </div>
                          </div>
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                            Approved
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: KIRIM PESAN PERORANGAN */}
        {activeTab === 'individual' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form Satuan (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden bg-white">
                <CardHeader className="border-b border-gray-100 px-6 py-5">
                  <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-emerald-600" />
                    Kirim Pesan Notifikasi Perorangan
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <form onSubmit={handleSendSingleMessage} className="space-y-6">
                    {/* User Search */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                        Cari Data Pengguna (Opsional)
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <Input
                            placeholder="Cari nama atau email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSearchUsers();
                              }
                            }}
                            className="pl-10 rounded-2xl border-gray-200 text-sm"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleSearchUsers}
                          disabled={isSearchingUsers || !searchQuery.trim()}
                          className="rounded-2xl border-gray-200 text-xs font-semibold px-4"
                        >
                          {isSearchingUsers ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Cari'}
                        </Button>
                      </div>

                      {searchResults.length > 0 && (
                        <div className="p-2 bg-gray-50 rounded-2xl border border-gray-200 space-y-1 mt-2">
                          {searchResults.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => selectUser(u)}
                              className="w-full text-left p-2.5 rounded-xl hover:bg-white text-xs flex items-center justify-between transition-colors border border-transparent hover:border-gray-200"
                            >
                              <div>
                                <div className="font-bold text-gray-800">{u.full_name}</div>
                                <div className="text-gray-400 font-mono text-[11px]">{u.email}</div>
                              </div>
                              <span className="font-mono text-emerald-600 font-semibold">{u.whatsapp || 'Tidak ada WA'}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Recipient Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                          Nama Penerima (Sapaan)
                        </label>
                        <Input
                          placeholder="Contoh: Fatimah"
                          value={recipientName}
                          onChange={(e) => handleRecipientNameChange(e.target.value)}
                          className="rounded-2xl border-gray-200 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                          Nomor WhatsApp *
                        </label>
                        <Input
                          placeholder="Contoh: 08123456789 atau 628123456789"
                          value={recipientPhone}
                          onChange={(e) => setRecipientPhone(e.target.value)}
                          className="rounded-2xl border-gray-200 text-sm font-mono"
                          required
                        />
                      </div>
                    </div>

                    {/* Template Selection */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                        Template Pesan Siap Pakai
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {INDIVIDUAL_TEMPLATES.map((tmpl) => (
                          <button
                            key={tmpl.id}
                            type="button"
                            onClick={() => handleTemplateChange(tmpl.id)}
                            className={`p-3 rounded-2xl border text-left text-xs transition-all ${
                              selectedTemplate === tmpl.id
                                ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 shadow-sm font-bold'
                                : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                            }`}
                          >
                            <div className="truncate">{tmpl.label}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Message Body */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                          Isi Pesan WhatsApp *
                        </label>
                        <span className="text-xs text-gray-400 font-mono">
                          {messageBody.length} karakter
                        </span>
                      </div>
                      <Textarea
                        rows={8}
                        placeholder="Tulis pesan WhatsApp di sini..."
                        value={messageBody}
                        onChange={(e) => setMessageBody(e.target.value)}
                        className="rounded-2xl border-gray-200 text-sm leading-relaxed"
                        required
                      />
                    </div>

                                    <CcSelectorCard
                    adminList={adminList}
                    selectedAdminCc={selectedAdminCc}
                    toggleAdminCc={toggleAdminCc}
                    customCcList={customCcList}
                    customCcInput={customCcInput}
                    setCustomCcInput={setCustomCcInput}
                    addCustomCc={addCustomCc}
                    removeCustomCc={removeCustomCc}
                    whatsappGroups={whatsappGroups}
                    isLoadingGroups={isLoadingGroups}
                    lastGroupsSync={lastGroupsSync}
                    fetchWhatsappGroups={fetchWhatsappGroups}
                    selectedCcGroups={selectedCcGroups}
                    toggleGroupCc={toggleGroupCc}
                    isCcExpanded={isCcExpanded}
                    setIsCcExpanded={setIsCcExpanded}
                    ccTab={ccTab}
                    setCcTab={setCcTab}
                    groupSearchQuery={groupSearchQuery}
                    setGroupSearchQuery={setGroupSearchQuery}
                    onClearAll={handleClearAllCc}
                  />

                  {/* Feedback Alert */}
                    {sendFeedback && (
                      <Alert className={`rounded-2xl ${
                        sendFeedback.type === 'success' 
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900' 
                          : 'border-red-200 bg-red-50 text-red-900'
                      }`}>
                        <div className="flex items-start gap-3">
                          {sendFeedback.type === 'success' ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-1">
                            <AlertDescription className="text-sm font-semibold">
                              {sendFeedback.text}
                            </AlertDescription>
                            {sendFeedback.details && (
                              <div className="text-xs font-mono opacity-80 break-all">
                                {sendFeedback.details}
                              </div>
                            )}
                          </div>
                        </div>
                      </Alert>
                    )}

                    {/* Send Button */}
                    <Button
                      type="submit"
                      disabled={isSending || !recipientPhone.trim() || !messageBody.trim()}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-6 font-bold text-base shadow-lg shadow-emerald-600/20 gap-2"
                    >
                      {isSending ? (
                        <>
                          <RefreshCw className="h-5 w-5 animate-spin" />
                          Mengirim Pesan...
                        </>
                      ) : (
                        <>
                          <Send className="h-5 w-5" />
                          Kirim Pesan WhatsApp Sekarang
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Preview & Logs (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Live Preview Card */}
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden">
                <CardHeader className="bg-gray-100 border-b border-gray-200 px-5 py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
                        MTI
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-800">
                          Markaz Tikrar Indonesia (0813-8884-240)
                        </div>
                        <div className="text-[10px] text-gray-500">Pratinjau Tampilan Chat</div>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-white text-emerald-600 border-emerald-200">
                      Live Preview
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-4 bg-[#ECE5DD] min-h-[300px] flex flex-col justify-end">
                  <div className="bg-[#DCF8C6] p-3.5 rounded-2xl rounded-tr-none max-w-[90%] ml-auto shadow-sm border border-emerald-100 text-sm text-gray-800 space-y-2">
                    <div className="whitespace-pre-line leading-relaxed text-xs">
                      {messageBody || 'Pesan Anda akan tampil di sini...'}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-[10px] text-gray-500 pt-1 font-mono">
                      <span>{new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                      <Check className="h-3 w-3 text-emerald-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Delivery Logs */}
              <Card className="border-gray-200/80 shadow-sm rounded-3xl overflow-hidden bg-white">
                <CardHeader className="px-5 py-4 border-b border-gray-100 flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-gray-400" />
                    Riwayat Pengiriman Sesi Ini
                  </CardTitle>
                  <span className="text-xs text-gray-400 font-mono">
                    {messageLogs.length} terkirim
                  </span>
                </CardHeader>
                <CardContent className="p-4">
                  {messageLogs.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 text-xs">
                      Belum ada pesan yang dikirim pada sesi ini.
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                      {messageLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-2xl border border-gray-100 bg-gray-50/50 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-gray-900 font-mono">{log.recipient}</span>
                            <span className="text-[11px] text-gray-400">{log.timestamp}</span>
                          </div>
                          <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                            {log.message}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wider">
                              Layanan MTI
                            </span>
                            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">
                              Terkirim
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
