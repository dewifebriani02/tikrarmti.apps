'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, ExternalLink, ShieldCheck } from 'lucide-react';

const WA_GROUP_URL = 'https://chat.whatsapp.com/G2RLlmkfS0hDXz0xqcwIrU?mode=gi_t';

export default function GroupWhatsappRedirectPage() {
  const [countdown, setCountdown] = useState(2);

  useEffect(() => {
    // Attempt instant client-side redirect
    const timer = setTimeout(() => {
      window.location.href = WA_GROUP_URL;
    }, 1500);

    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-slate-50 to-emerald-100/50 flex flex-col items-center justify-center p-4">
      {/* Meta refresh fallback */}
      <meta httpEquiv="refresh" content={`2;url=${WA_GROUP_URL}`} />

      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-emerald-100 p-6 sm:p-8 text-center space-y-6">
        {/* Logo / Badge */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-emerald-100 border-4 border-white shadow-md flex items-center justify-center overflow-hidden">
              <img
                src="/mti-logo.jpg"
                alt="Markaz Tikrar Indonesia"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 bg-emerald-600 text-white p-2 rounded-full shadow-md">
              <MessageCircle className="w-4 h-4 fill-white" />
            </div>
          </div>
        </div>

        {/* Title & Description */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>Grup Resmi Markaz Tikrar Indonesia</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Group WA Pendaftaran Tikrar MTI
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Menghubungkan Ukhti langsung ke Group WhatsApp Pendaftaran resmi Markaz Tikrar Indonesia...
          </p>
        </div>

        {/* Loading Spinner & Status */}
        <div className="py-2 flex flex-col items-center justify-center gap-2">
          <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-slate-500 font-medium">
            Mengalihkan otomatis dalam {countdown} detik...
          </span>
        </div>

        {/* Action Button */}
        <div className="space-y-2.5 pt-2">
          <a
            href={WA_GROUP_URL}
            className="w-full py-3.5 px-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white font-bold text-sm shadow-lg shadow-emerald-700/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>Masuk Group WhatsApp Sekarang</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <Link
            href="/"
            className="block w-full py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
          >
            Kembali ke Beranda markaztikrar.id
          </Link>
        </div>
      </div>

      {/* Footer Info */}
      <p className="text-[11px] text-slate-400 mt-6 text-center">
        Markaz Tikrar Indonesia • Komunitas Penghafal Al-Qur'an Khusus Muslimah
      </p>
    </div>
  );
}
