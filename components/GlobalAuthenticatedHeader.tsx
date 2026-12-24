'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Settings,
  HelpCircle,
  Bell,
  User,
  Home,
  Menu,
  X,
  ChevronDown,
  LogOut,
  RefreshCw,
  Trash2,
  Globe,
  Search,
  Calendar,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { usePersona } from '@/hooks/usePersona';
import { LogoutConfirmModal } from '@/components/LogoutConfirmModal';
import { PersonaSwitcher } from '@/components/PersonaSwitcher';
import { getPersonaLabel } from '@/lib/roles';
import { formatDynamicNit } from '@/lib/nit';
import { AdminFeatureSearch } from '@/components/AdminFeatureSearch';

interface GlobalAuthenticatedHeaderProps {
  onMenuToggle?: () => void;
  isSidebarOpen?: boolean;
  isMounted?: boolean;
  showSidebarToggle?: boolean;
}


export default function GlobalAuthenticatedHeader({
  onMenuToggle,
  isSidebarOpen,
  isMounted = false,
  showSidebarToggle = true
}: GlobalAuthenticatedHeaderProps) {

  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isAdminPersona } = usePersona();
  const isAdminAccount =
    (user?.roles || []).some((r: string) => r === 'admin' || r === 'super_admin') ||
    ['admin', 'super_admin'].includes((user as any)?.primaryRole || '') ||
    ['admin', 'super_admin'].includes((user as any)?.role || '');
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  // Perform logout function
  const performLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      console.log('BUTTON: Calling logout function');
      await logout();
      console.log('BUTTON: Logout function returned');
    } catch (error) {
      console.error('BUTTON: Logout error:', error);
      // Force manual redirect if logout fails
      window.location.href = '/login';
    }
  };

  // Fungsi untuk reload halaman
  const handleReload = () => {
    console.log('🔄 Reloading page...');
    window.location.reload();
  };

  // Fungsi untuk clear cache
  const handleClearCache = async () => {
    console.log('🧹 Clearing cache...');
    if (typeof window !== 'undefined') {
      // Clear localStorage
      localStorage.clear();
      // Clear sessionStorage
      sessionStorage.clear();
      
      // Unregister Service Workers to clear PWA cache
      if ('serviceWorker' in navigator) {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          for (let registration of registrations) {
            await registration.unregister();
          }
        } catch (err) {
          console.error('Error unregistering service workers:', err);
        }
      }

      // Clear caches API
      if ('caches' in window) {
        try {
          const cacheNames = await caches.keys();
          await Promise.all(
            cacheNames.map((cacheName) => caches.delete(cacheName))
          );
        } catch (err) {
          console.error('Error clearing caches API:', err);
        }
      }

      // Clear cookies
      document.cookie.split(";").forEach((c) => {
        document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });

      // Tampilkan notifikasi dan arahkan ke login
      alert('Cache dan Service Worker telah dibersihkan! Ukhti akan diarahkan ke halaman login.');
      window.location.href = '/login';
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getPageTitle = () => {
    // Read search param for tabs on /admin
    const tab = isMounted && typeof window !== 'undefined' 
      ? new URLSearchParams(window.location.search).get('tab') 
      : null;

    const routeTitles: { [key: string]: string } = {
      '/dashboard': 'Dasbor',
      '/kalender': 'Kalender MTI',
      '/pendaftaran': 'Pendaftaran Program',
      '/jurnal-harian': 'Jurnal Harian',
      '/tashih': 'Tashih Bacaan',
      '/perjalanan-saya': 'Perjalanan Saya',
      '/sit-in': 'Sit-In Kelas',
      '/kelulusan-sertifikat': 'Sertifikat',
      '/ujian': 'Ujian',
      '/murojaah': "Muraja'ah 40x",
      '/murajaah': "Muraja'ah 40x",
      '/alumni': 'Ruang Alumni',
      '/statistik': 'Statistik',
      '/infaq-donasi': 'Infaq & Donasi',
      '/donasi-dashboard': 'Donasi',
      '/lengkapi-profile': 'Edit Profil',
      '/pengaturan': 'Pengaturan',
      '/admin/kalender': 'Kalender Kurikulum',
      '/admin/muallimah': 'Daftar Muallimah',
      '/admin/tikrar': 'Pendaftaran & Seleksi',
      '/admin/users': 'Manajemen Users',
      '/admin/exams': 'Manajemen Ujian Akhir',
      '/admin/murojaah': "Monitoring Muroja'ah",
      '/admin/batch-program': 'Manajemen Batch & Program',
      '/admin/otp-viewer': 'OTP Viewer',
      '/admin/partner': 'Manajemen Partner',
      '/admin/daftar-ulang': 'Daftar Ulang',
      '/admin/donations': 'Infaq Bulanan',
      '/panel-musyrifah': 'Panel Musyrifah',
      '/panel-muallimah': 'Panel Muallimah',
      '/presensi-jurnal': 'Presensi & Jurnal',
    };


    // Handle nested routes, checking longer (more specific) paths first
    const sortedRoutes = Object.keys(routeTitles).sort((a, b) => b.length - a.length);
    for (const route of sortedRoutes) {
      if (pathname.startsWith(route)) {
        return routeTitles[route];
      }
    }

    return 'Beranda';
  };

  const getBreadcrumbs = () => {
    const breadcrumbs = [
      { label: 'Beranda', href: '/dashboard' }
    ];

    const tab = isMounted && typeof window !== 'undefined' 
      ? new URLSearchParams(window.location.search).get('tab') 
      : null;

    if (pathname.startsWith('/pendaftaran')) {
      breadcrumbs.push({ label: 'Pendaftaran', href: '/pendaftaran' });
      // Add sub-page breadcrumbs for pendaftaran
      if (pathname.includes('/tikrar-tahfidz')) {
        breadcrumbs.push({ label: 'Tikrar Tahfidz', href: '/pendaftaran/tikrar-tahfidz' });
      } else if (pathname.includes('/muallimah')) {
        breadcrumbs.push({ label: 'Muallimah', href: '/pendaftaran/muallimah' });
      } else if (pathname.includes('/musyrifah')) {
        breadcrumbs.push({ label: 'Musyrifah', href: '/pendaftaran/musyrifah' });
      }
    } else if (pathname === '/kalender') {
      breadcrumbs.push({ label: 'Kalender MTI', href: '/kalender' });
    } else if (pathname === '/jurnal-harian') {
      breadcrumbs.push({ label: 'Jurnal Harian', href: '/jurnal-harian' });
    } else if (pathname === '/tashih') {
      breadcrumbs.push({ label: 'Tashih Bacaan', href: '/tashih' });
    } else if (pathname === '/sit-in') {
      breadcrumbs.push({ label: 'Sit-In Kelas', href: '/sit-in' });
    } else if (pathname === '/perjalanan-saya') {
      breadcrumbs.push({ label: 'Perjalanan Saya', href: '/perjalanan-saya' });
    } else if (pathname === '/ujian') {
      breadcrumbs.push({ label: 'Ujian', href: '/ujian' });
    } else if (pathname.startsWith('/murojaah') || pathname.startsWith('/murajaah')) {
      breadcrumbs.push({ label: "Muraja'ah 40x", href: '/murojaah' });
    } else if (pathname === '/alumni') {
      breadcrumbs.push({ label: 'Ruang Alumni', href: '/alumni' });
    } else if (pathname.startsWith('/statistik')) {
      breadcrumbs.push({ label: 'Statistik', href: '/statistik' });
    } else if (pathname.startsWith('/infaq-donasi')) {
      breadcrumbs.push({ label: 'Infaq & Donasi', href: '/infaq-donasi' });
    } else if (pathname.startsWith('/donasi-dashboard')) {
      breadcrumbs.push({ label: 'Donasi', href: '/donasi-dashboard' });
    } else if (pathname.startsWith('/lengkapi-profile')) {
      breadcrumbs.push({ label: 'Edit Profil', href: '/lengkapi-profile' });
    } else if (pathname.startsWith('/pengaturan')) {
      breadcrumbs.push({ label: 'Pengaturan', href: '/pengaturan' });
    } else if (pathname.startsWith('/admin')) {
      breadcrumbs.push({ label: 'Admin', href: '/admin' });
      
      // Check sub-routes of /admin
      if (pathname.includes('/kalender')) {
        breadcrumbs.push({ label: 'Kalender Kurikulum', href: '/admin/kalender' });
      } else if (pathname.includes('/muallimah')) {
        breadcrumbs.push({ label: 'Daftar Muallimah', href: '/admin/muallimah' });
      } else if (pathname.includes('/tikrar')) {
        breadcrumbs.push({ label: 'Pendaftaran & Seleksi', href: '/admin/tikrar' });
      } else if (pathname.includes('/users')) {
        breadcrumbs.push({ label: 'Manajemen Users', href: '/admin/users' });
      } else if (pathname.includes('/exams')) {
        breadcrumbs.push({ label: 'Manajemen Ujian Akhir', href: '/admin/exams' });
      } else if (pathname.includes('/batch-program')) {
        breadcrumbs.push({ label: 'Manajemen Batch & Program', href: '/admin/batch-program' });
      } else if (pathname.includes('/otp-viewer')) {
        breadcrumbs.push({ label: 'OTP Viewer', href: '/admin/otp-viewer' });
      } else if (pathname.includes('/daftar-ulang')) {
        breadcrumbs.push({ label: 'Daftar Ulang', href: '/admin/daftar-ulang' });
      } else if (pathname.includes('/halaqah')) {
        breadcrumbs.push({ label: 'Manajemen Halaqah', href: '/admin/halaqah' });
      } else if (pathname.includes('/partner')) {
        breadcrumbs.push({ label: 'Manajemen Partner', href: '/admin/partner' });
      } else if (pathname.includes('/pengaturan/faq')) {
        breadcrumbs.push({ label: 'Pengaturan FAQ', href: '/admin/pengaturan/faq' });
      } else if (pathname.includes('/testimonials')) {
        breadcrumbs.push({ label: 'Testimoni Alumni', href: '/admin/testimonials' });
      } else if (pathname.includes('/donations')) {
        breadcrumbs.push({ label: 'Infaq Bulanan', href: '/admin/donations' });
      }
      // If it's the main admin route but has a tab
      else if (pathname === '/admin' && tab) {
        const tabLabels: { [key: string]: string } = {
          'overview': 'Ringkasan Statistik',
          'tikrar': 'Pendaftaran & Seleksi',
          'daftar-ulang': 'Daftar Ulang',
          'halaqah': 'Manajemen Halaqah',
          'exam-questions': 'Bank Soal Seleksi',
        };
        if (tabLabels[tab]) {
          breadcrumbs.push({ label: tabLabels[tab], href: `/admin?tab=${tab}` });
        }
      }
    } else if (pathname.startsWith('/panel-musyrifah')) {
      breadcrumbs.push({ label: 'Panel Musyrifah', href: '/panel-musyrifah' });
    } else if (pathname.startsWith('/panel-muallimah')) {
      breadcrumbs.push({ label: 'Panel Muallimah', href: '/panel-muallimah' });
    } else if (pathname.startsWith('/presensi-jurnal')) {
      breadcrumbs.push({ label: 'Presensi & Jurnal', href: '/presensi-jurnal' });
    } else if (pathname.startsWith('/kelulusan-sertifikat')) {
      breadcrumbs.push({ label: 'Penerbitan Syahadah', href: '/kelulusan-sertifikat' });
    }

    return breadcrumbs;
  };

  const notifications = [
    { id: 1, title: 'Jurnal hari ini belum diisi', message: 'Jangan lupa mengisi jurnal harian Ukhti', time: '5 menit yang lalu', read: false },
    { id: 2, title: 'Ujian Tahfidz terdekat', message: 'Ujian juz 30 akan dilaksanakan besok', time: '1 jam yang lalu', read: false },
    { id: 3, title: 'Infaq berhasil', message: 'Infaq bulan November telah diterima', time: '3 jam yang lalu', read: true },
  ];

  const quickLinks = [
    { href: '/dashboard', icon: Home, label: 'Dasbor' },
    { href: '/kalender', icon: Calendar, label: 'Kalender' },
    { href: '/jurnal-harian', icon: Bell, label: 'Jurnal' },
    { href: '/perjalanan-saya', icon: User, label: 'Progres' },
  ];

  return (
    <header className="glass-premium sticky top-0 shadow-sm border-b border-green-900/10 transition-all duration-300 w-full z-[70]">

      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 lg:h-20">
          {/* Left Section - Hamburger Menu & Page Title */}
          <div className="flex items-center space-x-2 md:space-x-4 flex-1 min-w-0">
            {/* Hamburger Menu - Only if showSidebarToggle is true */}
            {showSidebarToggle && (
              <div className="lg:hidden">
                <button
                  onClick={() => {
                    if (onMenuToggle) {
                      onMenuToggle();
                    } else {
                      setShowMobileMenu(!showMobileMenu);
                    }
                  }}
                  className="p-2 rounded-lg text-gray-600 hover:text-green-900 hover:bg-green-50 transition-colors"
                  disabled={!isMounted}
                >
                  {isMounted && (
                    <>
                      {isSidebarOpen !== undefined ? (
                        isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />
                      ) : (
                        showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />
                      )}
                    </>
                  )}
                </button>
              </div>
            )}


            {/* Page Title - Only show last breadcrumb (current page) */}
            <h1 className="text-base md:text-lg font-semibold text-green-900 truncate">
              {isMounted && getBreadcrumbs()[getBreadcrumbs().length - 1]?.label || getPageTitle()}
            </h1>
          </div>

          {/* Center Section - Spacer */}
          <div className="hidden md:flex items-center flex-1"></div>

          {/* Right Section - Actions & Profile */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 md:space-x-3 shrink-0">


            {/* Admin feature search (Ctrl/Cmd + K) - hanya tampil di Mode Peran Admin */}
            {isMounted && isAdminAccount && isAdminPersona && (
              <>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('open-admin-search'))}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-gray-700 bg-white hover:bg-gray-50 border border-gray-300/80 rounded-lg transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                  title="Cari fitur admin (Ctrl/Cmd + K)"
                >
                  <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-600 shrink-0" />
                  <span>Cari Fitur</span>
                </button>
                <AdminFeatureSearch />
              </>
            )}

            {/* Quick Landing Page Button for Admin */}
            {isMounted && isAdminAccount && (
              <Link
                href="/?view=landing"
                className="hidden sm:flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300/80 rounded-lg transition-colors shadow-2xs"
                title="Lihat Landing Page (Beranda Publik)"
              >
                <Globe className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Landing Page</span>
              </Link>
            )}

            {/* Quick Kalender Kurikulum Button */}
            {isMounted && (
              <Link
                href="/kalender"
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-lg transition-colors shadow-sm whitespace-nowrap shrink-0 border ${
                  pathname.startsWith('/kalender')
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'text-teal-800 bg-teal-50 hover:bg-teal-100 border-teal-300/80'
                }`}
                title="Kalender Kurikulum MTI"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Kalender</span>
              </Link>
            )}

            {/* Quick FAQ / Bantuan Button - Teks selalu terlihat jelas di HP & Desktop */}
            {isMounted && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-faq-modal'))}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300/80 rounded-lg transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                title="Pusat Bantuan & FAQ"
              >
                <HelpCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="text-xs font-bold text-emerald-800">FAQ</span>
              </button>
            )}

            {/* Notifications - Desktop/Tablet */}
            <div className="relative hidden md:block" ref={notificationRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-lg text-gray-600 hover:text-green-900 hover:bg-green-50"
                disabled={!isMounted}
              >
                <Bell className="w-5 h-5" />
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {isMounted && showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-green-900/20 overflow-hidden z-[100]">
                  <div className="bg-gradient-to-r from-green-900 to-green-800 text-white p-4">
                    <h3 className="font-semibold">Notifikasi</h3>
                    <p className="text-sm opacity-90">{notifications.filter(n => !n.read).length} belum dibaca</p>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`p-3 border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200 cursor-pointer ${
                          !notification.read ? 'bg-blue-50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-medium text-sm text-gray-900">{notification.title}</h4>
                            <p className="text-xs text-gray-600 mt-1">{notification.message}</p>
                            <p className="text-xs text-gray-400 mt-1">{notification.time}</p>
                          </div>
                          {!notification.read && (
                            <div className="w-2 h-2 bg-blue-500 rounded-full mt-1"></div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-2 border-t border-gray-100">
                    <button className="w-full text-center text-sm text-green-900 hover:text-green-700 font-medium py-2">
                      Lihat semua notifikasi
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="flex items-center space-x-2 p-1 rounded-lg group hover:bg-green-50"
                disabled={!isMounted}
              >
                {/* Avatar from Google/Gmail or generated from name */}
                {(() => {
                  const avatarUrl = (user as any)?.photoURL || user?.avatar_url;
                  const nameForAvatar = encodeURIComponent(user?.full_name || user?.email || 'User');
                  const uiAvatar = `https://ui-avatars.com/api/?name=${nameForAvatar}&background=15803d&color=fff&size=64&bold=true`;
                  
                  // If we have an avatar URL, try to show it
                  if (avatarUrl) {
                    return (
                      <Image
                        src={avatarUrl}
                        alt="Profile"
                        width={40}
                        height={40}
                        className="w-8 h-8 lg:w-10 lg:h-10 rounded-full shadow-md group-hover:shadow-lg transition-all duration-300 object-cover"
                        unoptimized
                        onError={(e) => {
                          // If image fails, try ui-avatar
                          e.currentTarget.src = uiAvatar;
                        }}
                      />
                    );
                  }

                  // If no avatar but we have email, we can try Gravatar or UI Avatars
                  if (user?.email) {
                    return (
                      <Image
                        src={uiAvatar}
                        alt="Profile"
                        width={40}
                        height={40}
                        className="w-8 h-8 lg:w-10 lg:h-10 rounded-full shadow-md group-hover:shadow-lg transition-all duration-300"
                        unoptimized
                      />
                    );
                  }

                  // Final fallback
                  return (
                    <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-gradient-to-br from-green-900 to-green-700 flex items-center justify-center shadow-md group-hover:shadow-lg transition-all duration-300">
                      <span className="text-white font-bold text-sm lg:text-base">
                        {(user?.full_name || 'U').charAt(0).toUpperCase()}
                      </span>
                    </div>
                  );
                })()}
                <ChevronDown className={`w-4 h-4 text-gray-600 ${
                  showProfileDropdown ? 'rotate-180' : ''
                }`} />
              </button>

              {/* Profile Dropdown */}
              {isMounted && showProfileDropdown && (
                <div 
                  style={{ WebkitOverflowScrolling: "touch" }}
                  className="absolute right-0 mt-2 w-72 sm:w-64 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain bg-white rounded-2xl shadow-2xl border border-gray-100/80 z-[100] pb-24 lg:pb-3 flex flex-col divide-y divide-gray-100"
                >
                  <div className="bg-gradient-to-r from-green-900 to-green-800 text-white p-4">
                    <div className="flex items-center space-x-3">
                      {/* Avatar in dropdown */}
                      {(user as any)?.photoURL || user?.avatar_url ? (
                        <Image
                          src={(user as any)?.photoURL || user?.avatar_url || ''}
                          alt="Profile"
                          width={48}
                          height={48}
                          className="w-12 h-12 rounded-full border-2 border-white/30 object-cover"
                          unoptimized
                          onError={(e) => {
                            // Fallback to generated avatar if image fails to load
                            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.full_name || user?.email || 'User')}&background=ffffff&color=15803d&size=64&bold=true`;
                          }}
                        />
                      ) : user?.email ? (
                        <Image
                          src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user?.full_name || user?.email)}&background=ffffff&color=15803d&size=64&bold=true`}
                          alt="Profile"
                          width={48}
                          height={48}
                          className="w-12 h-12 rounded-full border-2 border-white/30"
                          unoptimized
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                          <span className="text-white font-bold text-lg">
                            {(user?.full_name || 'U').charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div>
                        <p className="font-semibold">{user?.full_name || (user as any)?.displayName || 'Pengguna'}</p>
                        <p className="text-sm opacity-90">{user?.email || ''}</p>
                        <p className="text-xs opacity-75 mt-1">
                          {(() => {
                            const primaryRole = (user as any)?.primaryRole || user?.roles?.[0] || (user as any)?.role || 'calon_thalibah';
                            return getPersonaLabel(primaryRole);
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Multi-Persona Switcher Menu inside Profile Dropdown */}
                  {isMounted && <PersonaSwitcher variant="menu" />}

                  <div className="p-2">
                    {isAdminAccount && (
                      <Link
                        href="/?view=landing"
                        onClick={() => setShowProfileDropdown(false)}
                        className="flex items-center space-x-3 px-3 py-2 text-sm font-semibold text-amber-900 bg-amber-50/70 hover:bg-amber-100 rounded-lg transition-colors duration-200 w-full mb-1"
                      >
                        <Globe className="w-4 h-4 text-amber-700" />
                        <span>Lihat Landing Page</span>
                      </Link>
                    )}

                    <Link
                      href="/pengaturan"
                      className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-900 rounded-lg transition-colors duration-200 w-full"
                    >
                      <Settings className="w-4 h-4" />
                      <span>Pengaturan Akun</span>
                    </Link>

                    <Link
                      href="/profile"
                      className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-900 rounded-lg transition-colors duration-200 w-full"
                    >
                      <User className="w-4 h-4" />
                      <span>Edit Profil</span>
                    </Link>

                    <button
                      onClick={handleReload}
                      className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-900 rounded-lg transition-colors duration-200 w-full"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Reload Halaman</span>
                    </button>

                    <button
                      onClick={handleClearCache}
                      className="flex items-center space-x-3 px-3 py-2 text-sm text-gray-700 hover:bg-orange-50 hover:text-orange-600 rounded-lg transition-colors duration-200 w-full"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Bersihkan Cache</span>
                    </button>

                    <div className="border-t border-gray-100 my-2"></div>

                    <div className="pt-2">
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowLogoutModal(true);
                        }}
                        type="button"
                        aria-label="Keluar dari akun"
                        className="flex items-center justify-center space-x-2.5 px-4 py-3 text-sm font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 hover:text-rose-700 active:bg-rose-200 rounded-xl transition-all duration-200 w-full border border-rose-200/80 shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 touch-manipulation min-h-[46px] cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-600" />
                        <span>Keluar dari Akun</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Beautiful Logout Modal */}
        <LogoutConfirmModal 
          isOpen={showLogoutModal}
          onClose={() => setShowLogoutModal(false)}
          onConfirm={performLogout}
          isLoggingOut={isLoggingOut}
        />

        {/* Mobile Menu */}
        {isMounted && showMobileMenu && (
          <div className="lg:hidden border-t border-green-900/20 py-4 relative z-40">
            {/* Mobile Quick Links */}
            <nav className="grid grid-cols-2 gap-2">
              {quickLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setShowMobileMenu(false)}
                  className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-900 rounded-lg transition-colors duration-200"
                >
                  <link.icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              ))}
            </nav>

            {/* Mobile Logout Button */}
            <div className="mt-4 pt-4 border-t border-green-900/20">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowLogoutModal(true);
                }}
                type="button"
                aria-label="Keluar dari akun"
                className="flex items-center space-x-3 px-4 py-4 text-base text-red-600 hover:bg-red-50 hover:text-red-700 active:bg-red-100 active:text-red-800 rounded-lg transition-all duration-200 w-full focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 touch-manipulation min-h-[48px] font-medium border border-red-200 hover:border-red-300 sm:px-4 sm:py-3 sm:text-sm sm:min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <LogOut className="w-6 h-6" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
