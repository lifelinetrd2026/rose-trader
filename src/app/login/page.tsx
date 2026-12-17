'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ShieldCheck,
  UserCheck,
  ArrowRight,
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

// লগইন পেজের ৩টি মোড: ট্রেডার লগইন, একসেস রিকোয়েস্ট এবং অ্যাডমিন লগইন
type Mode = 'trader_login' | 'trader_request' | 'admin_login';

function generateSessionToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rt_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export default function RoseTraderLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('trader_login');

  // চোখের পলক এবং পাসওয়ার্ড ফিল্ডে গেলে চোখ ঢাকার অ্যানিমেশন স্টেট
  const [isBlinking, setIsBlinking] = useState(false);
  const [isCoveringEyes, setIsCoveringEyes] = useState(false);

  // ফর্মের ইনপুট ফিল্ডগুলোর স্টেট
  const [tradingId, setTradingId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // লোডিং এবং স্ট্যাটাস মেসেজ স্টেট
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // নির্দিষ্ট সময় পর পর স্বাভাবিক চোখের পলক ফেলার টাইমার
  useEffect(() => {
    let blinkTimer: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimer = setTimeout(() => {
        setIsBlinking(false);
      }, 160);
    }, 3800);

    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimer);
    };
  }, []);

  // অন্য ট্যাবে গেলে চোখ ঢাকার অবস্থা রিসেট করা
  useEffect(() => {
    if (mode !== 'admin_login') {
      setIsCoveringEyes(false);
    }
  }, [mode]);

  // ১. Trading ID দিয়ে ট্রেডার লগইন যাচাই ও সিঙ্গেল ডিভাইস সেশন টোকেন সেভ
  async function handleTraderLogin(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const cleanId = tradingId.trim();
    if (!cleanId) {
      setStatusMsg({ type: 'error', text: 'অনুগ্রহ করে আপনার Trading ID লিখুন।' });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, trading_id, account_status')
        .ilike('trading_id', cleanId)
        .maybeSingle();

      if (error) {
        setStatusMsg({
          type: 'error',
          text: 'সার্ভার থেকে তথ্য যাচাই করা যায়নি। আবার চেষ্টা করুন।',
        });
        setLoading(false);
        return;
      }

      if (!data) {
        setStatusMsg({
          type: 'info',
          text: 'এই Trading ID পাওয়া যায়নি। প্রথমবার এসে থাকলে "Request" ট্যাব থেকে আবেদন পাঠান।',
        });
        setLoading(false);
        return;
      }

      if (data.account_status === 'approved') {
        const newSessionToken = generateSessionToken();
        const resolvedTid = data.trading_id ?? cleanId;

        if (typeof window !== 'undefined') {
          localStorage.setItem('rose_trader_tid', resolvedTid);
          localStorage.setItem('rose_trader_session_token', newSessionToken);
        }

        await supabase
          .from('profiles')
          .update({
            last_login_at: new Date().toISOString(),
            active_session_token: newSessionToken,
          })
          .eq('id', data.id);

        router.push(`/dashboard?tid=${encodeURIComponent(resolvedTid)}`);
        router.refresh();
        return;
      }

      if (data.account_status === 'pending') {
        setStatusMsg({
          type: 'info',
          text: 'আপনার Trading ID বর্তমানে Pending অবস্থায় আছে। Admin অনুমোদন করলে Dashboard আনলক হবে।',
        });
        setLoading(false);
        return;
      }

      if (data.account_status === 'suspended') {
        setStatusMsg({
          type: 'error',
          text: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে Stop / Hold অবস্থায় রাখা হয়েছে। অনুগ্রহ করে Admin-এর সাথে যোগাযোগ করুন।',
        });
        setLoading(false);
        return;
      }

      setStatusMsg({
        type: 'error',
        text: `আপনার অ্যাকাউন্টের বর্তমান অবস্থা: ${data.account_status}। অনুগ্রহ করে Admin-এর সাথে যোগাযোগ করুন।`,
      });
      setLoading(false);
    } catch {
      setStatusMsg({ type: 'error', text: 'লগইন যাচাই করতে সমস্যা হয়েছে।' });
      setLoading(false);
    }
  }

  // ২. নতুন ট্রেডারের Access Request জমা দেওয়া (Supabase RPC)
  async function handleTraderRequest(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const cleanId = tradingId.trim();
    if (!cleanId) {
      setStatusMsg({ type: 'error', text: 'অনুগ্রহ করে আপনার Trading ID লিখুন।' });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('request_trader_access', {
        p_trading_id: cleanId,
        p_full_name: fullName.trim() || null,
        p_email: email.trim() || null,
      });

      if (error) {
        setStatusMsg({ type: 'error', text: `RPC ত্রুটি: ${error.message}` });
        setLoading(false);
        return;
      }

      const result = data as {
        ok?: boolean;
        code?: string;
        message?: string;
      } | null;

      if (!result?.ok) {
        setStatusMsg({
          type: result?.code === 'ALREADY_EXISTS' ? 'info' : 'error',
          text: result?.message || 'এই Trading ID দিয়ে আবেদন করা যায়নি।',
        });
        setLoading(false);
        return;
      }

      setStatusMsg({
        type: 'success',
        text:
          result.message ||
          'আপনার Access Request সফলভাবে জমা হয়েছে! Admin অনুমোদন করলে প্রবেশ করতে পারবেন।',
      });
      setTradingId('');
      setFullName('');
      setEmail('');
      setLoading(false);
    } catch {
      setStatusMsg({ type: 'error', text: 'অনুরোধ পাঠাতে সমস্যা হয়েছে।' });
      setLoading(false);
    }
  }

  // ৩. Admin ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে /admin প্যানেলে নেওয়া
  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: adminEmail.trim(),
          password: adminPassword,
        });

      if (authError || !authData.user) {
        setStatusMsg({ type: 'error', text: 'Admin ইমেইল বা পাসওয়ার্ড সঠিক নয়।' });
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, account_status')
        .eq('id', authData.user.id)
        .single();

      if (
        profileError ||
        !profile ||
        profile.role !== 'admin' ||
        profile.account_status !== 'approved'
      ) {
        await supabase.auth.signOut();
        setStatusMsg({ type: 'error', text: 'এই অ্যাকাউন্টে Admin অনুমতি নেই।' });
        setLoading(false);
        return;
      }

      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', authData.user.id);

      router.push('/admin');
      router.refresh();
    } catch {
      setStatusMsg({ type: 'error', text: 'Admin লগইনে সমস্যা হয়েছে।' });
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-[#040c24] text-white overflow-x-hidden flex items-center justify-center px-4 py-8">
      {/* ব্যাকগ্রাউন্ড ছবি */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-top bg-no-repeat"
        style={{
          backgroundImage: "url('/login-scene.jpeg')",
        }}
      />

      {/* ডান পাশে লগইন বক্স স্পষ্ট বোঝায় ডার্ক গ্রেডিয়েন্ট */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#040c24]/10 via-[#040c24]/50 to-[#03091d]/80" />

      {/* চোখের পলক ফেলার অ্যানিমেশন লেয়ার */}
      <div
        className={`pointer-events-none fixed inset-0 bg-[#040c24]/20 transition-opacity duration-150 ${
          isBlinking ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* পাসওয়ার্ড ফিল্ডে ফোকাস করলে চোখ ঢাকার পাঞ্জা অ্যানিমেশন */}
      <div
        className={`pointer-events-none fixed left-8 top-1/3 z-20 flex items-center gap-2 transition-all duration-300 ${
          isCoveringEyes
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-6'
        }`}
      >
        <div className="w-16 h-12 rounded-full bg-gradient-to-b from-[#d8894c] to-[#8f4c1e] border-2 border-amber-200/40 shadow-xl flex items-center justify-center text-sm">
          🐾
        </div>
        <div className="w-16 h-12 rounded-full bg-gradient-to-b from-[#d8894c] to-[#8f4c1e] border-2 border-amber-200/40 shadow-xl flex items-center justify-center text-sm">
          🐾
        </div>
      </div>

      {/* মূল লগইন কার্ড কন্টেইনার */}
      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="hidden lg:block lg:col-span-6 min-h-[460px]" />

        <div className="lg:col-span-6 w-full max-w-md mx-auto rounded-3xl bg-[#05112e]/95 border border-amber-400/45 p-6 sm:p-7 shadow-2xl backdrop-blur-md">
          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-amber-400 shadow-lg mb-2.5 bg-slate-900">
              <img
                src="/logo.png"
                alt="Rose Trader Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/25 mb-1">
              <Activity className="w-3.5 h-3.5" />
              <span>ROSE TRADER</span>
            </div>
            <h1 className="text-2xl font-bold text-amber-300">Welcome Back!</h1>
            <p className="text-xs text-slate-300 mt-0.5">
              একক লগইন পোর্টাল — আপনার আইডি অনুযায়ী প্যানেল খুলবে
            </p>
          </div>

          {/* ৩টি ট্যাব সুইচার */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#040b22] p-1.5 rounded-2xl border border-blue-800/50 mb-5 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('trader_login');
                setStatusMsg(null);
              }}
              className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl font-medium transition ${
                mode === 'trader_login'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Trader ID</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('trader_request');
                setStatusMsg(null);
              }}
              className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl font-medium transition ${
                mode === 'trader_request'
                  ? 'bg-rose-500 text-white font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Request</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('admin_login');
                setStatusMsg(null);
              }}
              className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl font-medium transition ${
                mode === 'admin_login'
                  ? 'bg-blue-500 text-white font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          </div>

          {/* Trader ID লগইন ফর্ম */}
          {mode === 'trader_login' && (
            <form onSubmit={handleTraderLogin} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  আপনার Trading ID
                </label>
                <input
                  type="text"
                  required
                  value={tradingId}
                  onChange={(e) => setTradingId(e.target.value)}
                  placeholder="যেমন: QX-884920"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-60 text-slate-950 font-semibold py-2.5 text-sm transition"
              >
                <span>{loading ? 'যাচাই হচ্ছে...' : 'Login with Trading ID'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* নতুন একসেস রিকোয়েস্ট ফর্ম */}
          {mode === 'trader_request' && (
            <form onSubmit={handleTraderRequest} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Trading ID *
                </label>
                <input
                  type="text"
                  required
                  value={tradingId}
                  onChange={(e) => setTradingId(e.target.value)}
                  placeholder="আপনার Trading ID লিখুন"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  পূর্ণ নাম
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="পূর্ণ নাম"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  ইমেইল (ঐচ্ছিক)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@mail.com"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition"
              >
                {loading ? 'পাঠানো হচ্ছে...' : 'Send Access Request'}
              </button>
            </form>
          )}

          {/* Admin লগইন ফর্ম */}
          {mode === 'admin_login' && (
            <form onSubmit={handleAdminLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@lifeline.com"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onFocus={() => setIsCoveringEyes(true)}
                    onBlur={() => setIsCoveringEyes(false)}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-60 text-slate-950 font-semibold py-2.5 text-sm transition"
              >
                {loading ? 'Checking Admin...' : 'Login to Admin Panel'}
              </button>
            </form>
          )}

          {/* স্ট্যাটাস মেসেজ */}
          {statusMsg && (
            <div
              className={`mt-4 rounded-xl px-3.5 py-2.5 text-xs border ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                  : statusMsg.type === 'error'
                  ? 'bg-rose-950/60 border-rose-800 text-rose-300'
                  : 'bg-sky-950/60 border-sky-800 text-sky-300'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <p className="mt-5 pt-3 border-t border-blue-800/40 text-center text-[11px] italic text-amber-200/75">
            Trade Smarter, Grow Bigger
          </p>
        </div>
      </div>
    </div>
  );
}