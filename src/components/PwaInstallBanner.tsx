'use client';

import { useEffect, useState } from 'react';
import { Download, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    // Service Worker রেজিস্টার করা
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // ইতিমধ্যে App হিসেবে ইনস্টল করা থাকলে ব্যানার দেখানো হবে না
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // ইউজার আগে ব্যানার বন্ধ করে থাকলে এই সেশনে আর বিরক্ত করবে না
    const dismissed = sessionStorage.getItem('rose_trader_install_dismissed');
    if (dismissed === '1') return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    // iOS Safari-তে beforeinstallprompt আসে না, তাই গাইড ব্যানার দেখানো হবে
    if (iosDevice) {
      setShowBanner(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    const handleAppInstalled = () => {
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  }

  function handleDismiss() {
    sessionStorage.setItem('rose_trader_install_dismissed', '1');
    setShowBanner(false);
  }

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-5 sm:max-w-md z-50 rounded-2xl bg-[#06153d]/95 backdrop-blur-md border border-amber-400/50 p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl overflow-hidden border border-amber-400 bg-slate-900 shrink-0">
          <img
            src="/Logo.png"
            alt="Rose Trader App"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Rose Trader App ইনস্টল করুন</span>
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close install notice"
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIos ? (
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              Safari-এর <strong>Share</strong> বাটনে চেপে{' '}
              <strong className="text-amber-300">Add to Home Screen</strong> সিলেক্ট করলে অ্যাপ হিসেবে ইনস্টল হবে।
            </p>
          ) : (
            <>
              <p className="text-[11px] text-slate-300 mt-1">
                ওয়েবসাইট থেকেই এক ক্লিকে ফোনে বা পিসিতে অ্যাপ আকারে ইনস্টল করে নিন।
              </p>
              {deferredPrompt ? (
                <button
                  type="button"
                  disabled={installing}
                  onClick={handleInstallClick}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-bold px-3.5 py-1.5 text-xs transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{installing ? 'ইনস্টল হচ্ছে...' : 'Install App'}</span>
                </button>
              ) : (
                <p className="text-[10px] text-amber-200/80 mt-1">
                  ব্রাউজারের মেনু (⋮) থেকে <strong>Install App / Add to Home Screen</strong> চাপুন।
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}