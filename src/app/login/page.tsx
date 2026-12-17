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

// à¦²à¦—à¦‡à¦¨ à¦ªà§‡à¦œà§‡à¦° à§©à¦Ÿà¦¿ à¦®à§‹à¦¡: à¦Ÿà§à¦°à§‡à¦¡à¦¾à¦° à¦²à¦—à¦‡à¦¨, à¦à¦•à§à¦¸à§‡à¦¸ à¦°à¦¿à¦•à§‹à¦¯à¦¼à§‡à¦¸à§à¦Ÿ à¦à¦¬à¦‚ à¦…à§à¦¯à¦¾à¦¡à¦®à¦¿à¦¨ à¦²à¦—à¦‡à¦¨
type Mode = 'trader_login' | 'trader_request' | 'admin_login';

export default function RoseTraderLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('trader_login');

  // à¦šà§‹à¦–à§‡à¦° à¦ªà¦²à¦• à¦à¦¬à¦‚ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦«à¦¿à¦²à§à¦¡à§‡ à¦—à§‡à¦²à§‡ à¦šà§‹à¦– à¦¢à¦¾à¦•à¦¾à¦° à¦…à§à¦¯à¦¾à¦¨à¦¿à¦®à§‡à¦¶à¦¨ à¦¸à§à¦Ÿà§‡à¦Ÿ
  const [isBlinking, setIsBlinking] = useState(false);
  const [isCoveringEyes, setIsCoveringEyes] = useState(false);

  // à¦«à¦°à§à¦®à§‡à¦° à¦‡à¦¨à¦ªà§à¦Ÿ à¦«à¦¿à¦²à§à¦¡à¦—à§à¦²à§‹à¦° à¦¸à§à¦Ÿà§‡à¦Ÿ
  const [tradingId, setTradingId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // à¦²à§‹à¦¡à¦¿à¦‚ à¦à¦¬à¦‚ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸ à¦®à§‡à¦¸à§‡à¦œ à¦¸à§à¦Ÿà§‡à¦Ÿ
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // à¦¨à¦¿à¦°à§à¦¦à¦¿à¦·à§à¦Ÿ à¦¸à¦®à¦¯à¦¼ à¦ªà¦° à¦ªà¦° à¦¸à§à¦¬à¦¾à¦­à¦¾à¦¬à¦¿à¦• à¦šà§‹à¦–à§‡à¦° à¦ªà¦²à¦• à¦«à§‡à¦²à¦¾à¦° à¦Ÿà¦¾à¦‡à¦®à¦¾à¦°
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

  // à¦…à¦¨à§à¦¯ à¦Ÿà§à¦¯à¦¾à¦¬à§‡ à¦—à§‡à¦²à§‡ à¦šà§‹à¦– à¦¢à¦¾à¦•à¦¾à¦° à¦…à¦¬à¦¸à§à¦¥à¦¾ à¦°à¦¿à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾
  useEffect(() => {
    if (mode !== 'admin_login') {
      setIsCoveringEyes(false);
    }
  }, [mode]);

  // à§§. Trading ID à¦¦à¦¿à¦¯à¦¼à§‡ à¦Ÿà§à¦°à§‡à¦¡à¦¾à¦° à¦²à¦—à¦‡à¦¨ à¦¯à¦¾à¦šà¦¾à¦‡ à¦“ à¦¡à§à¦¯à¦¾à¦¶à¦¬à§‹à¦°à§à¦¡à§‡ à¦ªà¦¾à¦ à¦¾à¦¨à§‹
  async function handleTraderLogin(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const cleanId = tradingId.trim();
    if (!cleanId) {
      setStatusMsg({ type: 'error', text: 'à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦†à¦ªà¦¨à¦¾à¦° Trading ID à¦²à¦¿à¦–à§à¦¨à¥¤' });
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
          text: 'à¦¸à¦¾à¦°à§à¦­à¦¾à¦° à¦¥à§‡à¦•à§‡ à¦¤à¦¥à§à¦¯ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤',
        });
        setLoading(false);
        return;
      }

      if (!data) {
        setStatusMsg({
          type: 'info',
          text: 'à¦à¦‡ Trading ID à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤ à¦ªà§à¦°à¦¥à¦®à¦¬à¦¾à¦° à¦à¦¸à§‡ à¦¥à¦¾à¦•à¦²à§‡ "Request" à¦Ÿà§à¦¯à¦¾à¦¬ à¦¥à§‡à¦•à§‡ à¦†à¦¬à§‡à¦¦à¦¨ à¦ªà¦¾à¦ à¦¾à¦¨à¥¤',
        });
        setLoading(false);
        return;
      }

      if (data.account_status === 'approved') {
        if (typeof window !== 'undefined') {
          localStorage.setItem('rose_trader_tid', data.trading_id ?? cleanId);
        }
        await supabase
          .from('profiles')
          .update({ last_login_at: new Date().toISOString() })
          .eq('id', data.id);

        router.push(`/dashboard?tid=${encodeURIComponent(data.trading_id ?? cleanId)}`);
        router.refresh();
        return;
      }

      if (data.account_status === 'pending') {
        setStatusMsg({
          type: 'info',
          text: 'à¦†à¦ªà¦¨à¦¾à¦° Trading ID à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ Pending à¦…à¦¬à¦¸à§à¦¥à¦¾à¦¯à¦¼ à¦†à¦›à§‡à¥¤ Admin à¦…à¦¨à§à¦®à§‹à¦¦à¦¨ à¦•à¦°à¦²à§‡ Dashboard à¦†à¦¨à¦²à¦• à¦¹à¦¬à§‡à¥¤',
        });
        setLoading(false);
        return;
      }

      if (data.account_status === 'suspended') {
        setStatusMsg({
          type: 'error',
          text: 'à¦†à¦ªà¦¨à¦¾à¦° à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿà¦Ÿà¦¿ à¦¸à¦¾à¦®à¦¯à¦¼à¦¿à¦•à¦­à¦¾à¦¬à§‡ Stop / Hold à¦…à¦¬à¦¸à§à¦¥à¦¾à¦¯à¦¼ à¦°à¦¾à¦–à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤ à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ Admin-à¦à¦° à¦¸à¦¾à¦¥à§‡ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦•à¦°à§à¦¨à¥¤',
        });
        setLoading(false);
        return;
      }

      setStatusMsg({
        type: 'error',
        text: `à¦†à¦ªà¦¨à¦¾à¦° à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿà§‡à¦° à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨ à¦…à¦¬à¦¸à§à¦¥à¦¾: ${data.account_status}à¥¤ à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ Admin-à¦à¦° à¦¸à¦¾à¦¥à§‡ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦•à¦°à§à¦¨à¥¤`,
      });
      setLoading(false);
    } catch {
      setStatusMsg({ type: 'error', text: 'à¦²à¦—à¦‡à¦¨ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤' });
      setLoading(false);
    }
  }

  // à§¨. à¦¨à¦¤à§à¦¨ à¦Ÿà§à¦°à§‡à¦¡à¦¾à¦°à§‡à¦° Access Request à¦œà¦®à¦¾ à¦¦à§‡à¦“à¦¯à¦¼à¦¾ (Supabase RPC)
  async function handleTraderRequest(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const cleanId = tradingId.trim();
    if (!cleanId) {
      setStatusMsg({ type: 'error', text: 'à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦†à¦ªà¦¨à¦¾à¦° Trading ID à¦²à¦¿à¦–à§à¦¨à¥¤' });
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
        setStatusMsg({ type: 'error', text: `RPC à¦¤à§à¦°à§à¦Ÿà¦¿: ${error.message}` });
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
          text: result?.message || 'à¦à¦‡ Trading ID à¦¦à¦¿à¦¯à¦¼à§‡ à¦†à¦¬à§‡à¦¦à¦¨ à¦•à¦°à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤',
        });
        setLoading(false);
        return;
      }

      setStatusMsg({
        type: 'success',
        text:
          result.message ||
          'à¦†à¦ªà¦¨à¦¾à¦° Access Request à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦œà¦®à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡! Admin à¦…à¦¨à§à¦®à§‹à¦¦à¦¨ à¦•à¦°à¦²à§‡ à¦ªà§à¦°à¦¬à§‡à¦¶ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à¦¬à§‡à¦¨à¥¤',
      });
      setTradingId('');
      setFullName('');
      setEmail('');
      setLoading(false);
    } catch {
      setStatusMsg({ type: 'error', text: 'à¦…à¦¨à§à¦°à§‹à¦§ à¦ªà¦¾à¦ à¦¾à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤' });
      setLoading(false);
    }
  }

  // à§©. Admin à¦‡à¦®à§‡à¦‡à¦² à¦“ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¦à¦¿à¦¯à¦¼à§‡ à¦²à¦—à¦‡à¦¨ à¦•à¦°à§‡ /admin à¦ªà§à¦¯à¦¾à¦¨à§‡à¦²à§‡ à¦¨à§‡à¦“à¦¯à¦¼à¦¾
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
        setStatusMsg({ type: 'error', text: 'Admin à¦‡à¦®à§‡à¦‡à¦² à¦¬à¦¾ à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦¸à¦ à¦¿à¦• à¦¨à¦¯à¦¼à¥¤' });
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
        setStatusMsg({ type: 'error', text: 'à¦à¦‡ à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿà§‡ Admin à¦…à¦¨à§à¦®à¦¤à¦¿ à¦¨à§‡à¦‡à¥¤' });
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
      setStatusMsg({ type: 'error', text: 'Admin à¦²à¦—à¦‡à¦¨à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤' });
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-[#040c24] text-white overflow-x-hidden flex items-center justify-center px-4 py-8">
      {/* à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦›à¦¬à¦¿ */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-top bg-no-repeat"
        style={{
          backgroundImage: "url('/login-scene.jpeg')",
        }}
      />

      {/* à¦¡à¦¾à¦¨ à¦ªà¦¾à¦¶à§‡ à¦²à¦—à¦‡à¦¨ à¦¬à¦•à§à¦¸ à¦¸à§à¦ªà¦·à§à¦Ÿ à¦¬à§‹à¦à¦¾à¦° à¦œà¦¨à§à¦¯ à¦¡à¦¾à¦°à§à¦• à¦—à§à¦°à§‡à¦¡à¦¿à¦¯à¦¼à§‡à¦¨à§à¦Ÿ */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#040c24]/10 via-[#040c24]/50 to-[#03091d]/80" />

      {/* à¦šà§‹à¦–à§‡à¦° à¦ªà¦²à¦• à¦«à§‡à¦²à¦¾à¦° à¦…à§à¦¯à¦¾à¦¨à¦¿à¦®à§‡à¦¶à¦¨ à¦²à§‡à¦¯à¦¼à¦¾à¦° */}
      <div
        className={`pointer-events-none fixed inset-0 bg-[#040c24]/20 transition-opacity duration-150 ${
          isBlinking ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* à¦ªà¦¾à¦¸à¦“à¦¯à¦¼à¦¾à¦°à§à¦¡ à¦«à¦¿à¦²à§à¦¡à§‡ à¦«à§‹à¦•à¦¾à¦¸ à¦•à¦°à¦²à§‡ à¦šà§‹à¦– à¦¢à¦¾à¦•à¦¾à¦° à¦ªà¦¾à¦žà§à¦œà¦¾ à¦…à§à¦¯à¦¾à¦¨à¦¿à¦®à§‡à¦¶à¦¨ */}
      <div
        className={`pointer-events-none fixed left-8 top-1/3 z-20 flex items-center gap-2 transition-all duration-300 ${
          isCoveringEyes
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-6'
        }`}
      >
        <div className="w-16 h-12 rounded-full bg-gradient-to-b from-[#d8894c] to-[#8f4c1e] border-2 border-amber-200/40 shadow-xl flex items-center justify-center text-sm">
          ðŸ¾
        </div>
        <div className="w-16 h-12 rounded-full bg-gradient-to-b from-[#d8894c] to-[#8f4c1e] border-2 border-amber-200/40 shadow-xl flex items-center justify-center text-sm">
          ðŸ¾
        </div>
      </div>

      {/* à¦®à§‚à¦² à¦²à¦—à¦‡à¦¨ à¦•à¦¾à¦°à§à¦¡ à¦•à¦¨à§à¦Ÿà§‡à¦‡à¦¨à¦¾à¦° */}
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
              à¦à¦•à¦• à¦²à¦—à¦‡à¦¨ à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦² â€” à¦†à¦ªà¦¨à¦¾à¦° à¦†à¦‡à¦¡à¦¿ à¦…à¦¨à§à¦¯à¦¾à¦¯à¦¼à§€ à¦ªà§à¦¯à¦¾à¦¨à§‡à¦² à¦–à§à¦²à¦¬à§‡
            </p>
          </div>

          {/* à§©à¦Ÿà¦¿ à¦Ÿà§à¦¯à¦¾à¦¬ à¦¸à§à¦‡à¦šà¦¾à¦° */}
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

          {/* Trader ID à¦²à¦—à¦‡à¦¨ à¦«à¦°à§à¦® */}
          {mode === 'trader_login' && (
            <form onSubmit={handleTraderLogin} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  à¦†à¦ªà¦¨à¦¾à¦° Trading ID
                </label>
                <input
                  type="text"
                  required
                  value={tradingId}
                  onChange={(e) => setTradingId(e.target.value)}
                  placeholder="à¦¯à§‡à¦®à¦¨: QX-884920"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 disabled:opacity-60 text-slate-950 font-semibold py-2.5 text-sm transition"
              >
                <span>{loading ? 'à¦¯à¦¾à¦šà¦¾à¦‡ à¦¹à¦šà§à¦›à§‡...' : 'Login with Trading ID'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* à¦¨à¦¤à§à¦¨ à¦à¦•à§à¦¸à§‡à¦¸ à¦°à¦¿à¦•à§‹à¦¯à¦¼à§‡à¦¸à§à¦Ÿ à¦«à¦°à§à¦® */}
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
                  placeholder="à¦†à¦ªà¦¨à¦¾à¦° Trading ID à¦²à¦¿à¦–à§à¦¨"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  à¦†à¦ªà¦¨à¦¾à¦° à¦¨à¦¾à¦® (à¦à¦šà§à¦›à¦¿à¦•)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="à¦ªà§‚à¦°à§à¦£ à¦¨à¦¾à¦®"
                  className="w-full rounded-xl bg-[#040b22] border border-blue-700/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">
                  Email (à¦à¦šà§à¦›à¦¿à¦•)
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
                {loading ? 'à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à¦šà§à¦›à§‡...' : 'Send Access Request'}
              </button>
            </form>
          )}

          {/* Admin à¦²à¦—à¦‡à¦¨ à¦«à¦°à§à¦® */}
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
                  Admin Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onFocus={() => setIsCoveringEyes(true)}
                    onBlur={() => setIsCoveringEyes(false)}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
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

          {/* à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸ à¦®à§‡à¦¸à§‡à¦œ */}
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
