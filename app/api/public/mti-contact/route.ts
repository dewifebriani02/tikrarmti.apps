import { NextResponse } from 'next/server';
import {
  MTI_WA_CONTACT_NAME,
  MTI_WA_DISPLAY,
  MTI_WA_E164_COMPACT,
} from '@/lib/wa-contact-constants';

/**
 * GET /api/public/mti-contact
 * Mengunduh file kontak vCard (.vcf) resmi Admin Markaz Tikrar Indonesia (0813-8884-240)
 * agar pengguna di Android / iPhone dapat menyimpan kontak secara otomatis dengan satu ketukan.
 */
export async function GET() {
  const vcardLines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:MTI;Admin Markaz Tikrar Indonesia;;;',
    `FN:${MTI_WA_CONTACT_NAME}`,
    'ORG:Markaz Tikrar Indonesia (MTI)',
    'TITLE:Admin Resmi WhatsApp Sistem MTI',
    `TEL;TYPE=CELL,VOICE,PREF:${MTI_WA_E164_COMPACT}`,
    'URL:https://markaztikrar.id',
    `NOTE:Nomor resmi WhatsApp Admin & Sistem Markaz Tikrar Indonesia (${MTI_WA_DISPLAY}). Simpan kontak ini agar pengumuman resmi, pengingat seleksi, dan informasi kelas tidak dianggap spam.`,
    'END:VCARD',
  ];

  const vcardBody = vcardLines.join('\r\n') + '\r\n';

  return new NextResponse(vcardBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': 'attachment; filename="Markaz-Tikrar-Indonesia-MTI.vcf"',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
