import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Group WA Pendaftaran Tikrar MTI | Markaz Tikrar Indonesia',
  description: 'Gabung ke Group WhatsApp resmi Pendaftaran Program Tikrar MTI (Markaz Tikrar Indonesia).',
  openGraph: {
    title: 'Group WA Pendaftaran Tikrar MTI',
    description: 'Gabung ke Group WhatsApp resmi Pendaftaran Program Tikrar MTI (Markaz Tikrar Indonesia).',
    url: 'https://markaztikrar.id/group-whatsapp',
    siteName: 'Markaz Tikrar Indonesia',
    images: [
      {
        url: 'https://markaztikrar.id/mti-logo.jpg',
        width: 800,
        height: 800,
        alt: 'Markaz Tikrar Indonesia Logo',
      },
    ],
    locale: 'id_ID',
    type: 'website',
  },
};

export default function GroupWhatsappLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
