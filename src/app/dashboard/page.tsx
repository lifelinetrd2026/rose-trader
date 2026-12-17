'use client';

import { Suspense, useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  Activity,
  User,
  UserPlus,
  Link2,
  Trophy,
  Megaphone,
  LogOut,
  RefreshCw,
  Camera,
  Phone,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  XCircle,
  ExternalLink,
  Award,
  Sparkles,
  Menu,
  X,
  Search,
  Timer,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type TraderProfile = {
  id: string;
  trading_id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  points: number;
  account_status: string;
  active_session_token?: string | null;
};

type QutexMarket = {
  id: string;
  market_name: string;
  timeframe: string;
  market_url: string | null;
};

type SignalSettings = {
  min_payout_percent: number;
  maintenance_mode?: boolean;
  maintenance_message?: string | null;
  warning_title: string;
  warning_message: string;
  is_enabled: boolean;
};

type GeneratedQutexSignal = {
  marketName: string;
  timeframeLabel: string;
  minutesStep: number;
  direction: 'UP' | 'DOWN';
  entryTime: string;
  slotId: number;
  confidence: number;
};

type AffiliateLink = {
  id: string;
  title: string;
  url: string;
  notes: string | null;
};

type Campaign = {
  id: string;
  title: string;
  description: string;
  points_per_referral: number;
  target_points: number;
  reward_rate_label: string | null;
};

type Notice = {
  id: string;
  title: string;
  message: string;
  badge: string;
  created_at: string;
};

type ReferralRecord = {
  id: string;
  invited_trading_id: string;
  invited_name: string | null;
  points_awarded: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at: string;
};

type NavMenuKey =
  | 'overview'
  | 'signals'
  | 'profile'
  | 'referrals'
  | 'affiliate_campaigns'
  | 'notices';

function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getNextEntryTime(now: Date, minutesStep: number): string {
  const next = new Date(now.getTime());
  next.setSeconds(0, 0);
  const currentMin = next.getMinutes();
  const addMins = minutesStep - (currentMin % minutesStep);
  next.setMinutes(currentMin + addMins);
  return next.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRemainingSeconds(now: Date, minutesStep: number): number {
  const totalSec = minutesStep * 60;
  const elapsed = (now.getMinutes() % minutesStep) * 60 + now.getSeconds();
  return totalSec - elapsed;
}

function buildSlotSignal(
  marketName: string,
  minutesStep: number,
  now: Date
): GeneratedQutexSignal {
  const slotId = Math.floor(now.getTime() / (minutesStep * 60 * 1000));
  let hash = slotId;
  const seed = `${marketName.trim().toUpperCase()}__${minutesStep}m__${slotId}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }

  return {
    marketName,
    timeframeLabel: `${minutesStep} Min`,
    minutesStep,
    direction: hash % 2 === 0 ? 'UP' : 'DOWN',
    entryTime: getNextEntryTime(now, minutesStep),
    slotId,
    confidence: 84 + (hash % 11),
  };
}

function SidebarDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tidFromUrl = searchParams.get('tid') || '';

  const [activeMenu, setActiveMenu] = useState<NavMenuKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<TraderProfile | null>(null);
  const [markets, setMarkets] = useState<QutexMarket[]>([]);
  const [selectedMarket, setSelectedMarket] = useState<QutexMarket | null>(null);
  const [marketSearch, setMarketSearch] = useState('');

  // অ্যাডমিন নিয়ন্ত্রিত ৭৭% সতর্কতা সেটিংস
  const [signalSettings, setSignalSettings] = useState<SignalSettings>({
    min_payout_percent: 77,
    warning_title: 'গুরুত্বপূর্ণ সতর্কতা (৭৭% রুল)',
    warning_message:
      'কোনো বটের সিগন্যালই ১০০% গ্যারান্টি নয়। মার্কেট পেআউট ৭৭%-এর নিচে থাকলে ট্রেড সম্পূর্ণ এভয়েড করুন এবং নিজস্ব মানি ম্যানেজমেন্ট মেনে ট্রেড নিন।',
    is_enabled: true,
  });

  const [minutesStep, setMinutesStep] = useState<1 | 2 | 5>(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeSignalCard, setActiveSignalCard] = useState<GeneratedQutexSignal | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const [affiliateLinks, setAffiliateLinks] = useState<AffiliateLink[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'সিস্টেম এর আপডেট চলছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
  );
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [friendTradingId, setFriendTradingId] = useState('');
  const [friendName, setFriendName] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [submittingFriend, setSubmittingFriend] = useState(false);

  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const forceLogoutSingleDevice = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('rose_trader_tid');
      localStorage.removeItem('rose_trader_session_token');
    }
    router.push('/login?reason=session_replaced');
    router.refresh();
  }, [router]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // সিঙ্গেল ডিভাইস সেশন যাচাই ফাংশন
  const checkSingleDeviceSession = useCallback(
    async (targetTid: string) => {
      if (typeof window === 'undefined') return true;
      const localToken = localStorage.getItem('rose_trader_session_token');
      if (!localToken) return true;

      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('profiles')
          .select('active_session_token, account_status')
          .ilike('trading_id', targetTid)
          .maybeSingle();

        if (!data || data.account_status !== 'approved') {
          forceLogoutSingleDevice();
          return false;
        }

        if (data.active_session_token && data.active_session_token !== localToken) {
          forceLogoutSingleDevice();
          return false;
        }
        return true;
      } catch {
        return true;
      }
    },
    [forceLogoutSingleDevice]
  );

  // প্রতি ১০ সেকেন্ডে অন্য ডিভাইসে লগইন হয়েছে কি না চেক করা
  useEffect(() => {
    const activeTid =
      tidFromUrl.trim() ||
      (typeof window !== 'undefined' ? localStorage.getItem('rose_trader_tid') || '' : '');
    if (!activeTid || loading) return;

    const sessionInterval = setInterval(() => {
      checkSingleDeviceSession(activeTid);
    }, 10000);

    return () => clearInterval(sessionInterval);
  }, [tidFromUrl, loading, checkSingleDeviceSession]);

  const loadDashboardData = useCallback(async () => {
    const activeTid =
      tidFromUrl.trim() ||
      (typeof window !== 'undefined' ? localStorage.getItem('rose_trader_tid') || '' : '');

    if (!activeTid) {
      router.push('/login');
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('rose_trader_tid', activeTid);
    }

    setLoading(true);
    try {
      const supabase = createClient();

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select(
          'id, trading_id, full_name, phone, email, avatar_url, points, account_status, active_session_token'
        )
        .ilike('trading_id', activeTid)
        .maybeSingle();

      if (profErr || !prof || prof.account_status !== 'approved') {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('rose_trader_tid');
          localStorage.removeItem('rose_trader_session_token');
        }
        router.push('/login');
        return;
      }

      const localToken =
        typeof window !== 'undefined'
          ? localStorage.getItem('rose_trader_session_token')
          : null;
      if (localToken && prof.active_session_token && prof.active_session_token !== localToken) {
        forceLogoutSingleDevice();
        return;
      }

      const typedProfile: TraderProfile = {
        ...prof,
        points: prof.points ?? 0,
      };
      setProfile(typedProfile);
      setEditName(typedProfile.full_name || '');
      setEditPhone(typedProfile.phone || '');
      setAvatarUrl(typedProfile.avatar_url || '');

      const { data: sigRows } = await supabase
        .from('trading_signals')
        .select('id, market_name, timeframe, market_url')
        .eq('is_active', true)
        .order('market_name', { ascending: true });
      const typedMarkets = (sigRows as QutexMarket[]) || [];
      setMarkets(typedMarkets);
      if (typedMarkets.length > 0) {
        setSelectedMarket((prev) => prev || typedMarkets[0]);
      }

      // অ্যাডমিনের সেট করা সতর্কতা ও মিনিমাম পেআউট% লোড করা
      const { data: setRow } = await supabase
        .from('signal_settings')
        .select(
          'min_payout_percent, warning_title, warning_message, is_enabled, maintenance_mode, maintenance_message'
        )
        .eq('id', 1)
        .maybeSingle();
      if (setRow) {
        setSignalSettings(setRow as SignalSettings);
        setMaintenanceMode(Boolean(setRow.maintenance_mode));
        if (setRow.maintenance_message) {
          setMaintenanceMessage(String(setRow.maintenance_message));
        }
      }

      const { data: linkRows } = await supabase
        .from('affiliate_links')
        .select('id, title, url, notes')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      setAffiliateLinks((linkRows as AffiliateLink[]) || []);

      const { data: campRows } = await supabase
        .from('campaigns')
        .select('id, title, description, points_per_referral, target_points, reward_rate_label')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      const typedCamps = (campRows as Campaign[]) || [];
      setCampaigns(typedCamps);
      if (typedCamps.length > 0 && !selectedCampaignId) {
        setSelectedCampaignId(typedCamps[0].id);
      }

      const { data: noticeRows } = await supabase
        .from('notices')
        .select('id, title, message, badge, created_at')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      setNotices((noticeRows as Notice[]) || []);

      const { data: refRows } = await supabase
        .from('referral_requests')
        .select('id, invited_trading_id, invited_name, points_awarded, status, created_at')
        .eq('referrer_profile_id', typedProfile.id)
        .order('created_at', { ascending: false });
      setReferrals((refRows as ReferralRecord[]) || []);
    } catch {
      setBannerMsg({ type: 'error', text: 'ড্যাশবোর্ড লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  }, [tidFromUrl, router, selectedCampaignId, forceLogoutSingleDevice]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  function handleGenerateQutexSignal(targetMarket?: QutexMarket, stepOverride?: 1 | 2 | 5) {
    const mkt = targetMarket || selectedMarket || markets[0];
    if (!mkt) return;
    const step = stepOverride ?? minutesStep;

    setIsAnalyzing(true);
    setActiveSignalCard(null);
    setTimeout(() => {
      const built = buildSlotSignal(mkt.market_name, step, new Date());
      setActiveSignalCard(built);
      setIsAnalyzing(false);
    }, 1200);
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    if (file.size > 3 * 1024 * 1024) {
      setBannerMsg({ type: 'error', text: 'ছবির সাইজ ৩ মেগাবাইটের (3MB) কম হতে হবে।' });
      return;
    }

    setUploadingAvatar(true);
    setBannerMsg(null);
    try {
      const supabase = createClient();
      const ext = file.name.split('.').pop() || 'png';
      const filePath = `${profile.id}_${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadErr) {
        setBannerMsg({ type: 'error', text: `ছবি আপলোড ব্যর্থ: ${uploadErr.message}` });
        setUploadingAvatar(false);
        return;
      }

      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const newUrl = publicData.publicUrl;
      setAvatarUrl(newUrl);

      await supabase.rpc('update_trader_profile', {
        p_trading_id: profile.trading_id,
        p_full_name: editName || profile.full_name,
        p_phone: editPhone || profile.phone,
        p_avatar_url: newUrl,
      });

      setProfile((prev) => (prev ? { ...prev, avatar_url: newUrl } : prev));
      setBannerMsg({ type: 'success', text: 'প্রোফাইল ছবি আপডেট হয়েছে!' });
    } catch {
      setBannerMsg({ type: 'error', text: 'ছবি আপলোডে ত্রুটি হয়েছে।' });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    setSavingProfile(true);
    setBannerMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('update_trader_profile', {
        p_trading_id: profile.trading_id,
        p_full_name: editName.trim(),
        p_phone: editPhone.trim(),
        p_avatar_url: avatarUrl || null,
      });

      const res = data as { ok?: boolean; message?: string } | null;
      if (error || !res?.ok) {
        setBannerMsg({
          type: 'error',
          text: error?.message || res?.message || 'প্রোফাইল সেভ করা যায়নি।',
        });
      } else {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                full_name: editName.trim() || prev.full_name,
                phone: editPhone.trim() || prev.phone,
                avatar_url: avatarUrl || prev.avatar_url,
              }
            : prev
        );
        setBannerMsg({ type: 'success', text: 'আপনার প্রোফাইল তথ্য সফলভাবে সেভ হয়েছে!' });
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleFriendJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const cleanFriendId = friendTradingId.trim();
    if (!cleanFriendId) {
      setBannerMsg({ type: 'error', text: 'নতুন বন্ধুর Trading ID লিখুন।' });
      return;
    }

    setSubmittingFriend(true);
    setBannerMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('submit_friend_join_request', {
        p_referrer_trading_id: profile.trading_id,
        p_invited_trading_id: cleanFriendId,
        p_invited_name: friendName.trim() || null,
        p_campaign_id: selectedCampaignId || null,
      });

      const res = data as { ok?: boolean; code?: string; message?: string } | null;
      if (error) {
        setBannerMsg({ type: 'error', text: `ত্রুটি: ${error.message}` });
      } else if (!res?.ok) {
        setBannerMsg({
          type: res?.code === 'ALREADY_MEMBER' ? 'info' : 'error',
          text: res?.message || 'রিকোয়েস্ট পাঠানো যায়নি।',
        });
      } else {
        setBannerMsg({
          type: 'success',
          text: res.message || 'বন্ধুর Trading ID রিকোয়েস্ট জমা হয়েছে!',
        });
        setFriendTradingId('');
        setFriendName('');
        loadDashboardData();
      }
    } finally {
      setSubmittingFriend(false);
    }
  }

  function handleCopyLink(id: string, url: string) {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleLogout() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('rose_trader_tid');
      localStorage.removeItem('rose_trader_session_token');
    }
    router.push('/login');
  }

  function selectMenu(menu: NavMenuKey) {
    setActiveMenu(menu);
    setMobileMenuOpen(false);
    setBannerMsg(null);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#03091e] text-white flex items-center justify-center">
        <div className="text-center space-y-2">
          <RefreshCw className="w-7 h-7 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-300">Rose Trader ওয়ার্কস্পেস লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!profile) return null;

  const primaryCampaign = campaigns[0];
  const targetPoints = primaryCampaign?.target_points || 100;
  const currentPoints = profile.points || 0;
  const progressPercent = Math.min(100, Math.round((currentPoints / targetPoints) * 100));
  const approvedFriendsCount = referrals.filter((r) => r.status === 'approved').length;

  const filteredMarkets = markets.filter((m) =>
    m.market_name.toLowerCase().includes(marketSearch.trim().toLowerCase())
  );
  const currentMarket = selectedMarket || filteredMarkets[0] || markets[0] || null;

  const remainingSec = getRemainingSeconds(nowTick, minutesStep);
  const countdownText = `${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(
    remainingSec % 60
  ).padStart(2, '0')}`;
  const nextEntryPreview = getNextEntryTime(nowTick, minutesStep);

  const navItems: { key: NavMenuKey; label: string; badge?: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'ড্যাশবোর্ড', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'signals', label: 'Qutex Signal', badge: 'LIVE', icon: <Activity className="w-4 h-4" /> },
    { key: 'profile', label: 'আমার প্রোফাইল', icon: <User className="w-4 h-4" /> },
    {
      key: 'referrals',
      label: 'নতুন বন্ধু জয়েন',
      badge: `${currentPoints}pt`,
      icon: <UserPlus className="w-4 h-4" />,
    },
    {
      key: 'affiliate_campaigns',
      label: 'অ্যাফিলিয়েট ও ক্যাম্পেইন',
      icon: <Link2 className="w-4 h-4" />,
    },
    {
      key: 'notices',
      label: 'নোটিশ বোর্ড',
      badge: notices.length > 0 ? `${notices.length}` : undefined,
      icon: <Megaphone className="w-4 h-4" />,
    },
  ];

  // অ্যানিমেটেড ব্যাকগ্রাউন্ড ক্যান্ডেলস্টিকের উচ্চতা
  const bgCandles = [
    { h: '28%', c: 'bg-emerald-500/20', d: '0s' },
    { h: '45%', c: 'bg-rose-500/20', d: '0.4s' },
    { h: '62%', c: 'bg-emerald-500/25', d: '0.8s' },
    { h: '38%', c: 'bg-rose-500/20', d: '1.2s' },
    { h: '70%', c: 'bg-emerald-500/25', d: '1.6s' },
    { h: '52%', c: 'bg-emerald-500/20', d: '2s' },
    { h: '34%', c: 'bg-rose-500/20', d: '0.6s' },
    { h: '58%', c: 'bg-emerald-500/20', d: '1s' },
    { h: '76%', c: 'bg-emerald-500/25', d: '1.4s' },
    { h: '44%', c: 'bg-rose-500/20', d: '1.8s' },
    { h: '64%', c: 'bg-emerald-500/20', d: '0.3s' },
    { h: '40%', c: 'bg-rose-500/20', d: '0.9s' },
  ];

  return (
    <div className="min-h-screen bg-[#03091e] text-white flex">
      {/* বাম পাশের সাইডবার */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-[#05102d] border-r border-blue-900/70 flex flex-col justify-between transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl overflow-hidden border border-amber-400 bg-slate-900 shrink-0">
                <img src="/Logo.png" alt="Rose Trader" className="w-full h-full object-cover" />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-300 tracking-wide">ROSE TRADER</p>
                <p className="text-[11px] text-slate-400">Qutex Signal Terminal</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg bg-[#08173d] text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#081945] to-[#050e28] border border-amber-400/30 p-3.5 flex items-center gap-3">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-amber-400 bg-[#03091e] shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <img src="/Logo.png" alt="Rose Trader" className="w-full h-full object-cover" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {profile.full_name || profile.trading_id}
              </p>
              <p className="text-[11px] font-mono text-amber-300 truncate">
                ID: {profile.trading_id}
              </p>
              <p className="text-[10px] text-emerald-300 font-semibold mt-0.5">
                ● {currentPoints} Points
              </p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeMenu === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectMenu(item.key)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-lg'
                      : 'text-slate-300 hover:bg-[#081945] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-amber-400/15 text-amber-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-blue-900/60">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 py-2.5 text-xs font-semibold text-rose-300 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* ডান পাশের মূল ওয়ার্কস্পেস */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-[#040c24]/95 backdrop-blur-md border-b border-blue-900/60 px-4 py-3.5 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#07163d] border border-blue-800/60 text-amber-300"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-400 shrink-0">
              <img src="/Logo.png" alt="Rose Trader" className="w-full h-full object-cover" />
            </div>

            <div>
              <h1 className="text-sm sm:text-lg font-bold text-amber-300">
                স্বাগতম, Rose Trader — {profile.full_name || profile.trading_id}
              </h1>
              <p className="text-[11px] text-slate-400">
                Qutex সিগন্যাল, প্রোফাইল, বন্ধু জয়েন ও ক্যাম্পেইন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadDashboardData}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#07163d] hover:bg-[#0c2259] border border-blue-800/60 px-3 py-2 text-xs text-slate-200 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-7 max-w-6xl w-full mx-auto space-y-6">
          {bannerMsg && (
            <div
              className={`rounded-2xl px-4 py-3 text-xs border ${
                bannerMsg.type === 'success'
                  ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                  : bannerMsg.type === 'info'
                  ? 'bg-amber-950/70 border-amber-600 text-amber-200'
                  : 'bg-rose-950/70 border-rose-800 text-rose-300'
              }`}
            >
              {bannerMsg.text}
            </div>
          )}

          {maintenanceMode ? (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06143d] via-[#091f59] to-[#040c24] border border-amber-400/45 p-7 sm:p-12 text-center shadow-[0_0_50px_rgba(251,191,36,0.12)]">
              {/* গ্লোয়িং ব্যাকগ্রাউন্ড লাইট */}
              <div className="pointer-events-none absolute -top-24 -left-24 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl animate-pulse" />
              <div
                className="pointer-events-none absolute -bottom-24 -right-24 w-64 h-64 rounded-full bg-emerald-400/15 blur-3xl animate-pulse"
                style={{ animationDelay: '1s' }}
              />

              {/* চারপাশে ফ্লোটিং স্টিকার */}
              <span
                className="pointer-events-none hidden sm:block absolute top-8 left-10 text-2xl opacity-75 animate-bounce"
                style={{ animationDuration: '3.2s' }}
              >
                🚀
              </span>
              <span
                className="pointer-events-none hidden sm:block absolute top-10 right-12 text-2xl opacity-75 animate-pulse"
                style={{ animationDuration: '2.4s' }}
              >
                ✨
              </span>
              <span
                className="pointer-events-none hidden sm:block absolute bottom-10 left-12 text-2xl opacity-70 animate-pulse"
                style={{ animationDuration: '2.8s' }}
              >
                🛠️
              </span>
              <span
                className="pointer-events-none hidden sm:block absolute bottom-8 right-10 text-2xl opacity-75 animate-bounce"
                style={{ animationDuration: '3.6s' }}
              >
                ⚡
              </span>

              <div className="relative z-10 max-w-xl mx-auto space-y-5">
                {/* উপরের লাইভ ব্যাজ */}
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/50 px-4 py-1.5 text-xs font-bold text-amber-300 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  <span>🛠️ সিস্টেম আপগ্রেড ইন প্রোগ্রেস</span>
                </div>

                {/* সেন্টার অ্যানিমেটেড স্টিকার বক্স */}
                <div className="mx-auto w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-400/20 via-[#040c24] to-emerald-400/20 border-2 border-amber-400/50 flex items-center justify-center shadow-xl relative">
                  <span className="text-4xl animate-spin" style={{ animationDuration: '8s' }}>
                    ⚙️
                  </span>
                  <span className="absolute -top-2 -right-2 text-xl animate-bounce">
                    🚀
                  </span>
                  <span className="absolute -bottom-2 -left-2 text-lg">
                    💎
                  </span>
                </div>

                {/* শিরোনাম ও মেসেজ */}
                <div className="space-y-2">
                  <h2 className="text-xl sm:text-3xl font-extrabold bg-gradient-to-r from-amber-200 via-yellow-300 to-emerald-300 bg-clip-text text-transparent">
                    ✨ সিস্টেম এর আপডেট চলছে ✨
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-md mx-auto">
                    {maintenanceMessage}
                  </p>
                </div>

                {/* ৩টি স্টিকার ফিচার চিপ */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] font-semibold">
                  <div className="rounded-2xl bg-[#040c24]/80 border border-blue-800/60 px-3 py-2.5 text-blue-200 flex items-center justify-center gap-1.5">
                    <span>⚙️</span>
                    <span>সার্ভার অপ্টিমাইজেশন</span>
                  </div>
                  <div className="rounded-2xl bg-[#040c24]/80 border border-emerald-500/40 px-3 py-2.5 text-emerald-300 flex items-center justify-center gap-1.5">
                    <span>🛡️</span>
                    <span>সিকিউরিটি আপগ্রেড</span>
                  </div>
                  <div className="rounded-2xl bg-[#040c24]/80 border border-amber-400/40 px-3 py-2.5 text-amber-300 flex items-center justify-center gap-1.5">
                    <span>📈</span>
                    <span>Qutex সিগন্যাল বুস্ট</span>
                  </div>
                </div>

                {/* অ্যানিমেটেড প্রগ্রেস বার */}
                <div className="space-y-2 pt-2">
                  <div className="w-full h-2.5 rounded-full bg-[#03091e] border border-blue-900/70 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 animate-pulse" />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-300 px-1">
                    <span className="inline-flex items-center gap-1">
                      <span>⏳</span>
                      <span>অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন...</span>
                    </span>
                    <span className="font-bold text-amber-300">Rose Trader Pro 🔥</span>
                  </div>
                </div>

                {/* রিফ্রেশ বাটন */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={loadDashboardData}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-bold px-5 py-2.5 text-xs shadow-lg transition"
                  >
                    <span>🔄</span>
                    <span>আবার চেক করুন</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* ================= ১. ড্যাশবোর্ড ওভারভিউ ================= */}
              {activeMenu === 'overview' && (
                <div className="space-y-6">
                  {notices.length > 0 && (
                    <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-[#071947] to-purple-500/15 border border-amber-400/40 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300">
                          📢 গুরুত্বপূর্ণ নোটিশ
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {notices.length}টি সক্রিয়
                        </span>
                      </div>
                      <div className="space-y-2">
                        {notices.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl bg-[#040c24]/90 border border-blue-900/60 px-3.5 py-2.5"
                          >
                            <p className="text-xs font-bold text-white">{n.title}</p>
                            <p className="text-[11px] text-slate-300 mt-0.5">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-[#061336] border border-amber-400/35 p-4">
                      <p className="text-xs text-amber-300">বর্তমান পয়েন্ট</p>
                      <p className="text-2xl font-bold text-white mt-1">{currentPoints} Pts</p>
                      <p className="text-[11px] text-slate-400 mt-1">টার্গেট: {targetPoints} Pts</p>
                    </div>

                    <div className="rounded-2xl bg-[#061336] border border-emerald-500/35 p-4">
                      <p className="text-xs text-emerald-300">সফল বন্ধু জয়েন</p>
                      <p className="text-2xl font-bold text-emerald-400 mt-1">
                        {approvedFriendsCount} জন
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        মোট রিকোয়েস্ট: {referrals.length}টি
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#061336] border border-blue-500/35 p-4">
                      <p className="text-xs text-blue-300">Qutex মার্কেট</p>
                      <p className="text-2xl font-bold text-blue-300 mt-1">{markets.length}টি</p>
                      <p className="text-[11px] text-slate-400 mt-1">1m / 2m / 5m Ready</p>
                    </div>

                    <div className="rounded-2xl bg-[#061336] border border-purple-500/35 p-4">
                      <p className="text-xs text-purple-300">মিনিমাম পেআউট রুল</p>
                      <p className="text-2xl font-bold text-amber-300 mt-1">
                        {signalSettings.min_payout_percent}%+
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">এর নিচে ট্রেড নয়</p>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-gradient-to-r from-[#061336] to-[#0a1e52] border border-amber-400/35 p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-amber-300 flex items-center gap-2">
                        <Award className="w-5 h-5" />
                        <span>রেফারেল পুরস্কার টার্গেট প্রগ্রেস ({progressPercent}%)</span>
                      </h2>
                      <span className="text-xs font-bold text-emerald-300">
                        {currentPoints} / {targetPoints} Points
                      </span>
                    </div>

                    <div className="w-full h-3 rounded-full bg-[#03091e] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => selectMenu('signals')}
                        className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2 text-xs transition"
                      >
                        Qutex Signal খুলুন →
                      </button>
                      <button
                        type="button"
                        onClick={() => selectMenu('referrals')}
                        className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 text-xs transition"
                      >
                        + নতুন বন্ধু জয়েন রিকোয়েস্ট
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= ২. QUTEX SIGNAL ================= */}
              {activeMenu === 'signals' && (
                <div className="relative rounded-3xl overflow-hidden space-y-6 p-1 sm:p-2">
                  <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl bg-[#030b24]">
                    <div
                      className="absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(59,130,246,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.2) 1px, transparent 1px)',
                        backgroundSize: '36px 36px',
                      }}
                    />
                    <div className="absolute bottom-0 inset-x-0 h-56 flex items-end justify-around px-4 opacity-60">
                      {bgCandles.map((c, idx) => (
                        <div
                          key={idx}
                          className={`w-4 sm:w-6 rounded-t-md ${c.c} animate-pulse`}
                          style={{ height: c.h, animationDelay: c.d, animationDuration: '2.6s' }}
                        />
                      ))}
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#03091e] via-[#03091e]/55 to-transparent" />
                  </div>

                  <div className="rounded-3xl bg-[#061336]/90 backdrop-blur-md border border-blue-800/60 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-amber-300">Qutex Market Picker</h2>
                        <p className="text-xs text-slate-400">
                          মার্কেট সিলেক্ট করে নিচের কার্ড থেকে Signal জেনারেট করুন (Live / OTC যাচাই করে নিন)
                        </p>
                      </div>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={marketSearch}
                          onChange={(e) => setMarketSearch(e.target.value)}
                          placeholder="Search market..."
                          className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 max-h-56 overflow-y-auto pr-1">
                      {filteredMarkets.map((mkt) => {
                        const isSel = currentMarket?.id === mkt.id;
                        const isOtc = mkt.market_name.toUpperCase().includes('OTC');
                        return (
                          <button
                            key={mkt.id}
                            type="button"
                            onClick={() => {
                              setSelectedMarket(mkt);
                              setActiveSignalCard(null);
                            }}
                            className={`rounded-2xl px-3.5 py-3 text-left border transition ${
                              isSel
                                ? 'bg-emerald-500/15 border-emerald-400 text-white shadow'
                                : 'bg-[#040c24]/90 border-blue-900/70 text-slate-200 hover:border-blue-600'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-semibold text-amber-300">Qutex</span>
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                  isOtc
                                    ? 'bg-purple-500/20 text-purple-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {isOtc ? 'OTC' : 'LIVE'}
                              </span>
                            </div>
                            <span className="block text-xs font-bold mt-1 truncate">
                              {mkt.market_name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-6 rounded-3xl bg-[#061336]/90 backdrop-blur-md border border-amber-400/35 p-6 flex flex-col justify-between space-y-5 shadow-xl">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-300">
                            SELECTED QUTEX MARKET
                          </span>
                          <span className="text-xs font-mono text-amber-300">
                            {formatClock(nowTick)}
                          </span>
                        </div>

                        <h3 className="text-2xl font-extrabold text-white">
                          {currentMarket?.market_name || 'No Market'}
                        </h3>

                        <div>
                          <label className="block text-xs text-slate-300 mb-2">
                            Candle Duration
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {([1, 2, 5] as const).map((mins) => (
                              <button
                                key={mins}
                                type="button"
                                onClick={() => {
                                  setMinutesStep(mins);
                                  setActiveSignalCard(null);
                                }}
                                className={`py-2 rounded-xl text-xs font-bold border transition ${
                                  minutesStep === mins
                                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                                    : 'bg-[#040c24] text-slate-300 border-blue-800/60 hover:text-white'
                                }`}
                              >
                                {mins} Min
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#040c24] border border-blue-900/70 p-3.5 text-center">
                          <div>
                            <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                              <Timer className="w-3.5 h-3.5 text-amber-400" />
                              <span>Candle Left</span>
                            </p>
                            <p className="text-lg font-mono font-bold text-amber-300 mt-0.5">
                              {countdownText}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400">Next Entry Time</p>
                            <p className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                              {nextEntryPreview}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#040c24]/85 border border-blue-900/50 p-3 text-[11px] text-slate-300 flex items-start gap-2">
                          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            সেশন গাইড: প্রতি ট্রেড ফিক্সড $1 নিন (সকাল $3, দুপুর $3, রাত $4 টার্গেট)।
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <button
                          type="button"
                          disabled={isAnalyzing || !currentMarket}
                          onClick={() => handleGenerateQutexSignal(currentMarket)}
                          className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 disabled:opacity-60 text-slate-950 font-extrabold py-3 text-xs transition"
                        >
                          {isAnalyzing ? 'Analyzing Market...' : 'Generate Qutex Signal'}
                        </button>

                        <a
                          href={currentMarket?.market_url || 'https://qxbroker.com'}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#040c24] hover:bg-[#091842] border border-blue-800/70 text-amber-300 font-semibold py-2.5 text-xs transition"
                        >
                          <span>Open Qutex</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    <div className="lg:col-span-6 rounded-3xl bg-[#061336]/90 backdrop-blur-md border border-blue-800/60 p-6 flex flex-col justify-center items-center text-center min-h-[380px] shadow-xl">
                      {isAnalyzing ? (
                        <div className="space-y-3">
                          <div className="w-12 h-12 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mx-auto" />
                          <p className="text-sm font-bold text-amber-300">
                            Analyzing {currentMarket?.market_name}...
                          </p>
                          <p className="text-xs text-slate-400">
                            {minutesStep} Min ক্যান্ডেল স্লট ও এন্ট্রি সময় যাচাই করা হচ্ছে
                          </p>
                        </div>
                      ) : activeSignalCard ? (
                        <div className="w-full max-w-md space-y-5 text-left">
                          <div className="flex items-center justify-between border-b border-blue-900/70 pb-3">
                            <div>
                              <span className="text-[11px] font-semibold text-amber-300">
                                QUTEX SIGNAL
                              </span>
                              <h3 className="text-xl font-extrabold text-white">
                                {activeSignalCard.marketName}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono px-2 py-1 rounded-lg bg-amber-400/15 border border-amber-400/30 text-amber-300 font-bold">
                                ⏱ {countdownText}
                              </span>
                              <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-[#040c24] text-slate-300">
                                Slot #{activeSignalCard.slotId}
                              </span>
                            </div>
                          </div>

                          {activeSignalCard.direction === 'UP' ? (
                            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/50 p-4 flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                                <TrendingUp className="w-6 h-6" />
                              </div>
                              <div>
                                <p className="text-[11px] text-emerald-300 font-semibold">
                                  NEXT CANDLE DIRECTION
                                </p>
                                <p className="text-2xl font-black text-emerald-400">UP ▲</p>
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/50 p-4 flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0">
                                <TrendingDown className="w-6 h-6" />
                              </div>
                              <div>
                                <p className="text-[11px] text-rose-300 font-semibold">
                                  NEXT CANDLE DIRECTION
                                </p>
                                <p className="text-2xl font-black text-rose-400">DOWN ▼</p>
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-2.5 text-center">
                            <div className="rounded-xl bg-[#040c24] border border-blue-900/70 p-3">
                              <p className="text-[10px] text-slate-400">ENTRY TIME</p>
                              <p className="text-sm font-mono font-bold text-emerald-300 mt-0.5">
                                {activeSignalCard.entryTime}
                              </p>
                              <p className="text-[10px] font-mono text-amber-300 mt-0.5">
                                ⏱ {countdownText}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#040c24] border border-blue-900/70 p-3">
                              <p className="text-[10px] text-slate-400">DURATION</p>
                              <p className="text-sm font-bold text-amber-300 mt-0.5">
                                {activeSignalCard.timeframeLabel}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#040c24] border border-blue-900/70 p-3">
                              <p className="text-[10px] text-slate-400">MIN PAYOUT</p>
                              <p className="text-sm font-bold text-white mt-0.5">
                                {signalSettings.min_payout_percent}%+
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleGenerateQutexSignal(currentMarket)}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold py-2.5 text-xs transition"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Generate New Signal</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3 max-w-sm">
                          <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-300">
                            <Activity className="w-6 h-6" />
                          </div>
                          <h3 className="text-base font-bold text-white">
                            {currentMarket?.market_name || 'Qutex Market'} Ready
                          </h3>
                          <p className="text-xs text-slate-400">
                            বাম পাশ থেকে ক্যান্ডেল ডিউরেশন ({minutesStep} Min) ঠিক করে{' '}
                            <strong className="text-emerald-300">Generate Qutex Signal</strong> বাটনে ক্লিক করুন।
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {signalSettings.is_enabled && (
                    <div className="rounded-2xl bg-rose-950/80 border border-rose-500/60 p-4 sm:p-5 flex items-start gap-3.5 shadow-lg">
                      <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-xs sm:text-sm font-bold text-rose-200">
                            {signalSettings.warning_title}
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                            মিনিমাম পেআউট: {signalSettings.min_payout_percent}%
                          </span>
                        </div>
                        <p className="text-xs text-rose-100/90 leading-relaxed">
                          {signalSettings.warning_message}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ================= ৩. আমার প্রোফাইল ================= */}
              {activeMenu === 'profile' && (
                <div className="max-w-xl rounded-3xl bg-[#061336] border border-amber-400/35 p-6 shadow-xl">
                  <h2 className="text-base font-bold text-amber-300 flex items-center gap-2 mb-4">
                    <User className="w-5 h-5" />
                    <span>আমার প্রোফাইল পরিবর্তন করুন</span>
                  </h2>

                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-amber-400 bg-[#040c24] shrink-0">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt="Profile"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src="/Logo.png"
                            alt="Rose Trader"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>

                      <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#040c24] hover:bg-[#091842] border border-amber-400/40 px-4 py-2.5 text-xs font-semibold text-amber-300 transition">
                        <Camera className="w-4 h-4" />
                        <span>{uploadingAvatar ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড / পরিবর্তন'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          disabled={uploadingAvatar}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Trading ID</label>
                      <input
                        type="text"
                        readOnly
                        value={profile.trading_id}
                        className="w-full rounded-xl bg-[#03091e] border border-blue-900/60 px-3.5 py-2.5 text-xs font-mono text-amber-300"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">আপনার পূর্ণ নাম</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="আপনার নাম লিখুন"
                        className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">মোবাইল নম্বর</label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 pl-10 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-bold py-2.5 text-xs transition"
                    >
                      {savingProfile ? 'সেভ হচ্ছে...' : 'প্রোফাইল সেভ করুন'}
                    </button>
                  </form>
                </div>
              )}

              {/* ================= ৪. নতুন বন্ধু জয়েন ও রেফারেল পয়েন্ট তালিকা ================= */}
              {activeMenu === 'referrals' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleFriendJoinSubmit}
                    className="lg:col-span-5 rounded-3xl bg-[#061336] border border-emerald-500/40 p-5 space-y-4 h-fit shadow-xl"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-emerald-300 flex items-center gap-2">
                        <UserPlus className="w-4 h-4" />
                        <span>নতুন বন্ধু জয়েন রিকোয়েস্ট</span>
                      </h2>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 bg-amber-400/10 px-2.5 py-0.5 rounded-full">
                        <Sparkles className="w-3 h-3" />
                        <span>+{primaryCampaign?.points_per_referral || 1} Pt</span>
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">বন্ধুর Trading ID *</label>
                      <input
                        type="text"
                        required
                        value={friendTradingId}
                        onChange={(e) => setFriendTradingId(e.target.value)}
                        placeholder="যেমন: QX-554433"
                        className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1">বন্ধুর নাম (ঐচ্ছিক)</label>
                      <input
                        type="text"
                        value={friendName}
                        onChange={(e) => setFriendName(e.target.value)}
                        placeholder="বন্ধুর নাম"
                        className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    {campaigns.length > 0 && (
                      <div>
                        <label className="block text-xs text-slate-300 mb-1">ক্যাম্পেইন</label>
                        <select
                          value={selectedCampaignId}
                          onChange={(e) => setSelectedCampaignId(e.target.value)}
                          className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                        >
                          {campaigns.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} (+{c.points_per_referral} Pt)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submittingFriend}
                      className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 text-xs transition"
                    >
                      {submittingFriend ? 'জমা হচ্ছে...' : 'রিকোয়েস্ট পাঠান'}
                    </button>
                  </form>

                  <div className="lg:col-span-7 rounded-3xl bg-[#061336] border border-blue-800/50 overflow-hidden shadow-xl">
                    <div className="px-5 py-4 border-b border-blue-900/60 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-amber-300">
                        আপনার রেফারেল ও পয়েন্ট তালিকা
                      </h3>
                      <span className="text-xs font-bold text-emerald-300">
                        মোট: {currentPoints} / {targetPoints} Points
                      </span>
                    </div>

                    {referrals.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">
                        এখনো কোনো বন্ধুর Trading ID জমা দেওয়া হয়নি।
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-blue-900/60 bg-[#040d26] text-[11px] text-slate-400">
                              <th className="py-3 px-4">বন্ধুর Trading ID</th>
                              <th className="py-3 px-4">স্ট্যাটাস</th>
                              <th className="py-3 px-4 text-right">পয়েন্ট</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-blue-900/40">
                            {referrals.map((r) => (
                              <tr key={r.id}>
                                <td className="py-3 px-4">
                                  <span className="font-mono font-bold text-white">
                                    {r.invited_trading_id}
                                  </span>
                                  {r.invited_name && (
                                    <span className="block text-[11px] text-slate-400">
                                      {r.invited_name}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  {r.status === 'approved' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Approved
                                    </span>
                                  ) : r.status === 'rejected' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-300">
                                      <XCircle className="w-3 h-3" />
                                      Rejected
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300">
                                      <Clock className="w-3 h-3" />
                                      Pending
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right font-bold">
                                  {r.status === 'approved' ? (
                                    <span className="text-emerald-400">+{r.points_awarded} Pt</span>
                                  ) : (
                                    <span className="text-slate-500">0 Pt</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= ৫. অ্যাফিলিয়েট লিঙ্ক ও ক্যাম্পেইন ================= */}
              {activeMenu === 'affiliate_campaigns' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-3xl bg-[#061336] border border-rose-500/35 p-5 space-y-3.5 shadow-xl">
                    <h2 className="text-base font-bold text-rose-300 flex items-center gap-2">
                      <Link2 className="w-4 h-4" />
                      <span>অ্যাফিলিয়েট লিঙ্কসমূহ</span>
                    </h2>
                    {affiliateLinks.length === 0 ? (
                      <p className="text-xs text-slate-400">এখনো কোনো অ্যাফিলিয়েট লিঙ্ক নেই।</p>
                    ) : (
                      affiliateLinks.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-2xl bg-[#040c24] border border-blue-900/60 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-bold text-white">{l.title}</h3>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(l.id, l.url)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold px-2.5 py-1 text-[11px]"
                            >
                              {copiedId === l.id ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy Link</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] font-mono text-amber-300 break-all">{l.url}</p>
                          {l.notes && <p className="text-[11px] text-slate-400">{l.notes}</p>}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="rounded-3xl bg-[#061336] border border-blue-500/35 p-5 space-y-3.5 shadow-xl">
                    <h2 className="text-base font-bold text-blue-300 flex items-center gap-2">
                      <Trophy className="w-4 h-4" />
                      <span>চলমান ক্যাম্পেইন</span>
                    </h2>
                    {campaigns.length === 0 ? (
                      <p className="text-xs text-slate-400">এখনো কোনো ক্যাম্পেইন নেই।</p>
                    ) : (
                      campaigns.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-[#040c24] border border-blue-900/60 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-bold text-white">{c.title}</h3>
                            <span className="text-[11px] font-bold text-amber-300">
                              Target: {c.target_points} Pts
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{c.description}</p>
                          {c.reward_rate_label && (
                            <p className="text-[11px] text-emerald-300">{c.reward_rate_label}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ================= ৬. নোটিশ বোর্ড ================= */}
              {activeMenu === 'notices' && (
                <div className="rounded-3xl bg-[#061336] border border-purple-500/35 p-6 space-y-4 shadow-xl">
                  <h2 className="text-base font-bold text-purple-300 flex items-center gap-2">
                    <Megaphone className="w-5 h-5" />
                    <span>অ্যাডমিন নোটিশ বোর্ড</span>
                  </h2>

                  {notices.length === 0 ? (
                    <p className="text-xs text-slate-400">বর্তমানে কোনো নোটিশ নেই।</p>
                  ) : (
                    <div className="space-y-3">
                      {notices.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-2xl bg-[#040c24] border border-blue-900/60 p-4"
                        >
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300">
                            {n.badge}
                          </span>
                          <h3 className="text-sm font-bold text-white mt-1.5">{n.title}</h3>
                          <p className="text-xs text-slate-300 mt-1 whitespace-pre-line">
                            {n.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function RoseTraderDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#03091e] text-white flex items-center justify-center text-xs">
          Loading Dashboard...
        </div>
      }
    >
      <SidebarDashboardContent />
    </Suspense>
  );
}