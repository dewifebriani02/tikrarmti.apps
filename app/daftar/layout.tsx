import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pendaftaran Tikrar MTI | Markaz Tikrar Indonesia',
  description: 'Gabung ke Group WhatsApp resmi Pendaftaran Program Tikrar MTI (Markaz Tikrar Indonesia).',
  openGraph: {
    title: 'Pendaftaran Tikrar MTI - Group WhatsApp Resmi',
    description: 'Gabung ke Group WhatsApp resmi Pendaftaran Program Tikrar MTI (Markaz Tikrar Indonesia).',
    url: 'https://markaztikrar.id/daftar',
    siteName: 'Markaz Tikrar Indonesia',
    images: [
      {
        url: 'https://markaztikrar.id/mti-logo.jpg',
        width: 800,
        height: 800,
        alt: 'Markaz Tikrar Indonesia Logo',
      },
    ],
  },
};

export default function DaftarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
