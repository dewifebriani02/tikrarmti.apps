import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Media Sosial & Tautan Resmi | Markaz Tikrar Indonesia',
  description:
    'Pusat tautan resmi Markaz Tikrar Indonesia: Group WA Pendaftaran, WhatsApp Channel, Instagram, YouTube, Telegram, dan Media Partner Muallimah MTI.',
  openGraph: {
    title: 'Media Sosial & Tautan Resmi | Markaz Tikrar Indonesia',
    description:
      'Pusat hafalan Al-Qur\'an metode Tikrar khusus muslimah. Akses seluruh media sosial dan tautan pendaftaran resmi di sini.',
    url: 'https://markaztikrar.id/media-sosial',
    siteName: 'Markaz Tikrar Indonesia',
    images: [
      {
        url: 'https://markaztikrar.id/mti-logo.jpg',
        width: 800,
        height: 800,
        alt: 'Markaz Tikrar Indonesia',
      },
    ],
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Media Sosial & Tautan Resmi | Markaz Tikrar Indonesia',
    description:
      'Pusat hafalan Al-Qur\'an metode Tikrar khusus muslimah. Akses seluruh media sosial dan tautan pendaftaran resmi di sini.',
    images: ['https://markaztikrar.id/mti-logo.jpg'],
  },
};

export default function MediaSosialLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
