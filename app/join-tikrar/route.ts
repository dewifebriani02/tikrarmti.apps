import { NextResponse } from 'next/server';
import { WA_GROUP_TIKRAR_URL } from '@/lib/wa-group-links';

export const dynamic = 'force-dynamic';

/** markaztikrar.id/join-tikrar -> grup WhatsApp Tikrar (redirect sementara agar tautan bisa diganti) */
export function GET() {
  return NextResponse.redirect(WA_GROUP_TIKRAR_URL, 302);
}
