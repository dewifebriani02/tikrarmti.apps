'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MessageCircle,
  Youtube,
  Send,
  Mail,
  Globe,
  FileSpreadsheet,
  Share2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Users,
  BookOpen,
  Sparkles,
  ArrowUpRight,
  HeartHandshake,
  Smartphone,
  ChevronRight,
  Radio,
} from 'lucide-react';

interface LinkItem {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
  isPrimary?: boolean;
  category: 'primary' | 'partner';
}

const SOCIAL_MEDIA_ICONS = [
  {
    name: 'WhatsApp',
    url: 'https://wa.me/6281330000784',
    icon: MessageCircle,
    color: 'hover:text-emerald-600 hover:bg-emerald-50 text-emerald-700',
    ariaLabel: 'WhatsApp Admin MTI',
  },
  {
    name: 'Instagram',
    url: 'https://instagram.com/markaztikrar.id',
    icon: (props: any) => (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/>
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
      </svg>
    ),
    color: 'hover:text-pink-600 hover:bg-pink-50 text-pink-700',
    ariaLabel: 'Instagram @markaztikrar.id',
  },
  {
    name: 'YouTube',
    url: 'https://youtube.com/@markaztikrarindonesia?si=5P7qDVXq7e2vMYJp',
    icon: Youtube,
    color: 'hover:text-red-600 hover:bg-red-50 text-red-600',
    ariaLabel: 'YouTube Markaz Tikrar Indonesia',
  },
  {
    name: 'Telegram',
    url: 'https://t.me/markaztikrar_id',
    icon: Send,
    color: 'hover:text-sky-600 hover:bg-sky-50 text-sky-600',
    ariaLabel: 'Telegram Markaz Tikrar Indonesia',
  },
  {
    name: 'Email',
    url: 'mailto:markaztikrarindonesia@gmail.com',
    icon: Mail,
    color: 'hover:text-amber-600 hover:bg-amber-50 text-amber-700',
    ariaLabel: 'Email Markaz Tikrar Indonesia',
  },
];

const LINK_ITEMS: LinkItem[] = [
  {
    id: 'group-wa',
    title: 'Group WA Pendaftaran Tikrar MTI',
    description: 'Grup informasi & pendaftaran resmi thalibah baru Markaz Tikrar Indonesia.',
    url: 'https://chat.whatsapp.com/G2RLlmkfS0hDXz0xqcwIrU?mode=gi_t',
    icon: MessageCircle,
    badge: 'Pendaftaran Terbuka',
    badgeColor: 'bg-emerald-600 text-white',
    isPrimary: true,
    category: 'primary',
  },
  {
    id: 'wa-channel',
    title: 'WhatsApp Channel Markaz Tikrar Indonesia',
    description: 'Saluran resmi informasi kegiatan, poster jadwal tilawah, faedah & mutiara qur\'ani.',
    url: 'https://whatsapp.com/channel/0029Vb57cR93WHTWaZA2Eo3e',
    icon: Radio,
    badge: 'Saluran Resmi',
    badgeColor: 'bg-emerald-100 text-emerald-800',
    isPrimary: false,
    category: 'primary',
  },
  {
    id: 'portal-app',
    title: 'Portal Aplikasi Tikrar MTI',
    description: 'Akses dasbor thalibah, tes ujian seleksi, rekap setoran, dan jurnal harian.',
    url: 'https://markaztikrar.id',
    icon: Smartphone,
    badge: 'Aplikasi Web',
    badgeColor: 'bg-slate-100 text-slate-800',
    isPrimary: false,
    category: 'primary',
  },
  {
    id: 'donasi-sumatera',
    title: 'Laporan Donasi MTI Sumatera Berduka',
    description: 'Transparansi rekapitulasi penggalangan dana & penyaluran bantuan kemanusiaan MTI.',
    url: 'https://docs.google.com/spreadsheets/d/1wGmTLfCGmfr3YhFccX_YriCmqPLMHG4lKTzfRiLYbmU/edit?gid=0#gid=0',
    icon: FileSpreadsheet,
    badge: 'Transparansi',
    badgeColor: 'bg-amber-100 text-amber-900',
    isPrimary: false,
    category: 'primary',
  },
  {
    id: 'riyadhul-jannah',
    title: 'Riyadul Jannah (Ustadzah Najah Sungkar)',
    description: 'Halaqah, komunitas pembinaan & kajian bersama Ustadzah Najah Sungkar.',
    url: 'https://bit.ly/riyadhul_jannah',
    icon: BookOpen,
    badge: 'Media Partner',
    badgeColor: 'bg-teal-100 text-teal-800',
    isPrimary: false,
    category: 'partner',
  },
  {
    id: 'aqli',
    title: 'AQLI (Āmanna Qur\'an Learning Initiative)',
    description: 'Program peningkatan kualitas bacaan Al-Qur\'an, talaqqi, dan tahsin metode AQLI.',
    url: 'https://chat.whatsapp.com/Bv8e0k51CdVH12ahImxLaq',
    icon: Sparkles,
    badge: 'Media Partner',
    badgeColor: 'bg-indigo-100 text-indigo-800',
    isPrimary: false,
    category: 'partner',
  },
];

export default function MediaSosialPage() {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const pageUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Markaz Tikrar Indonesia - Media Sosial & Tautan Resmi',
          text: 'Pusat hafalan Al-Qur\'an metode Tikrar khusus muslimah. Kunjungi tautan resmi MTI di sini:',
          url: pageUrl,
        });
      } catch (err) {
        // Share cancelled or not supported
      }
    } else {
      handleCopy(pageUrl);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const primaryLinks = LINK_ITEMS.filter((item) => item.category === 'primary');
  const partnerLinks = LINK_ITEMS.filter((item) => item.category === 'partner');

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/70 via-slate-50 to-slate-100/90 text-slate-800 flex flex-col items-center px-4 py-8 sm:py-12 relative overflow-x-hidden selection:bg-emerald-200 selection:text-emerald-900">
      {/* Background Decorative Blobs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-gradient-to-b from-emerald-200/35 to-transparent blur-3xl pointer-events-none -z-10" />

      {/* Share / Action Bar (Top Right) */}
      <div className="w-full max-w-md flex items-center justify-between mb-4 px-2">
        <Link
          href="/"
          className="text-xs font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 transition-colors bg-white/80 backdrop-blur-xs px-3 py-1.5 rounded-full border border-emerald-200/60 shadow-xs"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>markaztikrar.id</span>
        </Link>
        <button
          onClick={handleShare}
          className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1.5 bg-white/80 backdrop-blur-xs px-3 py-1.5 rounded-full border border-slate-200 shadow-xs transition-all active:scale-95 cursor-pointer"
          title="Bagikan Halaman Ini"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-700">Tersalin!</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Bagikan</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xl shadow-slate-200/50 border border-slate-200/70 text-center space-y-4 relative overflow-hidden">
          {/* Subtle Top Accent */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-700" />

          {/* Avatar / Logo */}
          <div className="flex justify-center pt-1">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-emerald-600 to-teal-400 shadow-md">
                <div className="w-full h-full rounded-full bg-white overflow-hidden flex items-center justify-center">
                  <img
                    src="/mti-logo.jpg"
                    alt="Markaz Tikrar Indonesia"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </div>
              <div
                className="absolute -bottom-1 -right-1 bg-emerald-600 text-white p-1.5 rounded-full shadow-md border-2 border-white"
                title="Terverifikasi Resmi"
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Name & Handle */}
          <div>
            <div className="flex items-center justify-center gap-1.5">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Markaz Tikrar Indonesia
              </h1>
              <span className="inline-block w-4 h-4 bg-emerald-600 text-white rounded-full text-[10px] font-bold leading-4">
                ✓
              </span>
            </div>
            <p className="text-xs font-semibold text-emerald-700 mt-0.5 font-mono">
              @markaztikrar.id
            </p>
          </div>

          {/* Bio / Tagline */}
          <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal px-2">
            Menjaga Hafalan, Meraih Istiqomah, Menggapai Ridha Allah. Pusat hafalan Al-Qur'an metode Tikrar khusus muslimah.
          </p>

          {/* Social Icons Bar */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-2 sm:gap-2.5">
            {SOCIAL_MEDIA_ICONS.map((social) => {
              const IconComp = social.icon;
              return (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`p-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 transition-all duration-200 active:scale-90 shadow-2xs hover:shadow-xs ${social.color}`}
                  aria-label={social.ariaLabel}
                  title={social.name}
                >
                  <IconComp className="w-5 h-5" />
                </a>
              );
            })}
          </div>
        </div>

        {/* Primary Links Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Tautan &amp; Pendaftaran Utama
            </h2>
            <span className="text-[11px] text-emerald-700 font-semibold">Resmi MTI</span>
          </div>

          <div className="space-y-2.5">
            {primaryLinks.map((item) => {
              const IconComp = item.icon;
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group block p-4 rounded-2xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-[0.99] border relative ${
                    item.isPrimary
                      ? 'bg-gradient-to-r from-emerald-800 to-emerald-900 text-white border-emerald-700 hover:from-emerald-700 hover:to-emerald-800'
                      : 'bg-white text-slate-800 border-slate-200/90 hover:border-emerald-300 hover:bg-emerald-50/20'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`p-2.5 rounded-xl shrink-0 mt-0.5 transition-colors ${
                        item.isPrimary
                          ? 'bg-emerald-700/80 text-amber-300'
                          : 'bg-emerald-100 text-emerald-800 group-hover:bg-emerald-200'
                      }`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className={`font-bold text-sm sm:text-[15px] leading-snug line-clamp-1 ${
                            item.isPrimary ? 'text-white' : 'text-slate-900 group-hover:text-emerald-800'
                          }`}
                        >
                          {item.title}
                        </h3>
                        {item.badge && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 shadow-2xs ${
                              item.isPrimary
                                ? 'bg-amber-400 text-amber-950 font-black animate-pulse'
                                : item.badgeColor
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-xs mt-1 leading-relaxed line-clamp-2 ${
                          item.isPrimary ? 'text-emerald-100/90' : 'text-slate-500'
                        }`}
                      >
                        {item.description}
                      </p>
                    </div>

                    <div className="shrink-0 self-center pl-1">
                      <ChevronRight
                        className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 ${
                          item.isPrimary ? 'text-emerald-200' : 'text-slate-400 group-hover:text-emerald-600'
                        }`}
                      />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* Media Partner Section */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-teal-600" />
              <span>Media Partner Mu'allimah MTI</span>
            </h2>
            <span className="text-[10px] text-slate-400">Kolaborasi Dakwah</span>
          </div>

          <div className="space-y-2.5">
            {partnerLinks.map((item) => {
              const IconComp = item.icon;
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block p-4 rounded-2xl bg-white text-slate-800 border border-slate-200/90 hover:border-teal-300 hover:bg-teal-50/20 transition-all duration-200 shadow-sm hover:shadow-md active:scale-[0.99]"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="p-2.5 rounded-xl bg-teal-50 text-teal-700 group-hover:bg-teal-100 shrink-0 mt-0.5 transition-colors">
                      <IconComp className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm sm:text-[15px] text-slate-900 group-hover:text-teal-900 leading-snug line-clamp-1">
                          {item.title}
                        </h3>
                        {item.badge && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 shadow-2xs ${item.badgeColor}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>

                    <div className="shrink-0 self-center pl-1">
                      <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors" />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* Quick Link Generator / Copy Profile */}
        <div className="p-4 rounded-2xl bg-white/70 border border-slate-200 text-center space-y-2">
          <p className="text-xs text-slate-500 font-medium">
            Simpan &amp; bagikan tautan profil resmi Markaz Tikrar Indonesia:
          </p>
          <div className="inline-flex items-center gap-2 p-1 pl-3 bg-slate-100 rounded-xl border border-slate-200 text-xs text-slate-700 font-mono">
            <span>markaztikrar.id/media-sosial</span>
            <button
              onClick={() => handleCopy('https://markaztikrar.id/media-sosial')}
              className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-800 rounded-lg border border-slate-200 text-xs font-sans font-bold flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-slate-600" />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center pt-2 pb-6 space-y-1.5">
          <p className="text-xs font-semibold text-slate-600">
            Markaz Tikrar Indonesia
          </p>
          <p className="text-[11px] text-slate-400">
            Khusus Muslimah • Menghafal Al-Qur'an dengan Metode Pengulangan 40x
          </p>
        </footer>
      </div>
    </div>
  );
}
