import { NextResponse } from 'next/server';
import { WA_GROUP_PRATIKRAR_URL } from '@/lib/wa-group-links';

export const dynamic = 'force-dynamic';

/** markaztikrar.id/join-pratikrar -> grup WhatsApp Pra-Tikrar (redirect sementara agar tautan bisa diganti) */
export function GET() {
  return NextResponse.redirect(WA_GROUP_PRATIKRAR_URL, 302);
}
