'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Trash2,
  RefreshCw,
  LogOut,
  Users,
  Clock,
  Megaphone,
  Trophy,
  Link2,
  UserPlus,
  Plus,
  Phone,
  Search,
  Coins,
  ExternalLink,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

// ১. ট্রেডার প্রোফাইলের টাইপ
type TraderProfile = {
  id: string;
  trading_id: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  points: number | null;
  role: string | null;
  account_status: string | null;
  created_at?: string | null;
};

// ২. নতুন বন্ধু জয়েন রিকোয়েস্টের টাইপ
type FriendJoinRequest = {
  id: string;
  referrer_profile_id: string;
  referrer_trading_id: string | null;
  invited_trading_id: string;
  invited_name: string | null;
  campaign_id: string | null;
  points_awarded: number;
  status: string;
  admin_note: string | null;
  created_at: string;
};

// ৩. অ্যাডমিনের সেভ করা অ্যাফিলিয়েট লিঙ্কের টাইপ
type AdminAffiliateLink = {
  id: string;
  title: string;
  url: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
};

// ৪. নোটিশের টাইপ
type NoticeItem = {
  id: string;
  title: string;
  message: string;
  badge: string;
  is_active: boolean;
  created_at: string;
};

// ৫. ক্যাম্পেইন ও পয়েন্ট সেটিংসের টাইপ
type CampaignItem = {
  id: string;
  title: string;
  description: string;
  reward_text: string | null;
  points_per_referral: number;
  target_points: number;
  reward_rate_label: string | null;
  is_active: boolean;
  created_at: string;
};

type AdminTab = 'traders' | 'friend_requests' | 'affiliate' | 'campaigns' | 'notices';

export default function RoseTraderAdminPanel() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>('traders');

  // ডাটা স্টেটসমূহ
  const [traders, setTraders] = useState<TraderProfile[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendJoinRequest[]>([]);
  const [affiliateLinks, setAffiliateLinks] = useState<AdminAffiliateLink[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);

  // ফিল্টার ও সার্চ স্টেট
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'suspended' | 'rejected'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // অ্যাফিলিয়েট লিঙ্ক যুক্ত করার ফর্ম স্টেট
  const [affTitle, setAffTitle] = useState('');
  const [affUrl, setAffUrl] = useState('');
  const [affNotes, setAffNotes] = useState('');

  // ক্যাম্পেইন ও পয়েন্ট সেটিং ফর্ম স্টেট
  const [campTitle, setCampTitle] = useState('');
  const [campDesc, setCampDesc] = useState('');
  const [campPointsPerRef, setCampPointsPerRef] = useState<number>(1);
  const [campTargetPoints, setCampTargetPoints] = useState<number>(100);
  const [campRateLabel, setCampRateLabel] = useState('1 Point = $1 (100 Points Target)');

  // নোটিশ তৈরির ফর্ম স্টেট
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeBadge, setNoticeBadge] = useState('Notice');

  // লোডিং, অ্যাকশন ও বার্তা স্টেট
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'সিস্টেম এর আপডেট চলছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
  );
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);
  const [adminSidebarOpen, setAdminSidebarOpen] = useState(false);

  // অ্যাডমিন যাচাই এবং সব ডাটা লোড করার ফাংশন
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      const { data: myProfile } = await supabase
        .from('profiles')
        .select('role, account_status')
        .eq('id', user.id)
        .single();

      if (!myProfile || myProfile.role !== 'admin' || myProfile.account_status !== 'approved') {
        await supabase.auth.signOut();
        router.push('/login');
        return;
      }

      // ট্রেডার তালিকা
      const { data: traderRows } = await supabase
        .from('profiles')
        .select('id, trading_id, full_name, phone, email, avatar_url, points, role, account_status, created_at')
        .neq('role', 'admin')
        .order('created_at', { ascending: false });
      setTraders((traderRows as TraderProfile[]) || []);

      // নতুন বন্ধু জয়েন রিকোয়েস্ট তালিকা
      const { data: reqRows } = await supabase
        .from('referral_requests')
        .select('*')
        .order('created_at', { ascending: false });
      setFriendRequests((reqRows as FriendJoinRequest[]) || []);

      // অ্যাডমিনের অ্যাফিলিয়েট লিঙ্ক তালিকা
      const { data: linkRows } = await supabase
        .from('affiliate_links')
        .select('*')
        .order('created_at', { ascending: false });
      setAffiliateLinks((linkRows as AdminAffiliateLink[]) || []);

      // ক্যাম্পেইন তালিকা
      const { data: campRows } = await supabase
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false });
      setCampaigns((campRows as CampaignItem[]) || []);

      // নোটিশ তালিকা
      const { data: noticeRows } = await supabase
        .from('notices')
        .select('*')
        .order('created_at', { ascending: false });
      setNotices((noticeRows as NoticeItem[]) || []);

      // সিস্টেম আপডেট / মেইনটেন্যান্স স্ট্যাটাস
      const { data: maintRow } = await supabase
        .from('signal_settings')
        .select('maintenance_mode, maintenance_message')
        .eq('id', 1)
        .maybeSingle();
      if (maintRow) {
        setMaintenanceMode(Boolean(maintRow.maintenance_mode));
        if (maintRow.maintenance_message) {
          setMaintenanceMessage(String(maintRow.maintenance_message));
        }
      }
    } catch {
      setToastMsg({ type: 'error', text: 'ডাটা লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // মেইনটেন্যান্স / আপডেট সুইচ টগল
  async function handleToggleMaintenance() {
    setTogglingMaintenance(true);
    setToastMsg(null);
    const nextVal = !maintenanceMode;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('signal_settings')
        .update({ maintenance_mode: nextVal, maintenance_message: maintenanceMessage })
        .eq('id', 1);
      if (error) {
        setToastMsg({ type: 'error', text: `আপডেট ব্যর্থ: ${error.message}` });
      } else {
        setMaintenanceMode(nextVal);
        setToastMsg({
          type: 'success',
          text: nextVal
            ? 'সিস্টেম আপডেট চলমান করা হয়েছে।'
            : 'সিস্টেম স্বাভাবিক অবস্থায় চালু করা হয়েছে।',
        });
      }
    } finally {
      setTogglingMaintenance(false);
    }
  }

  // ইউজারের স্ট্যাটাস পরিবর্তন (Approve / Stop-Hold / Reject)
  async function handleUserStatus(
    traderId: string,
    newStatus: 'approved' | 'suspended' | 'rejected'
  ) {
    setToastMsg(null);
    setBusyId(traderId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('profiles')
        .update({ account_status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', traderId);

      if (error) {
        setToastMsg({ type: 'error', text: `আপডেট ব্যর্থ: ${error.message}` });
      } else {
        setTraders((prev) =>
          prev.map((t) => (t.id === traderId ? { ...t, account_status: newStatus } : t))
        );
        setToastMsg({ type: 'success', text: `ইউজারের অবস্থা "${newStatus}" করা হয়েছে।` });
      }
    } finally {
      setBusyId(null);
    }
  }

  // ইউজারকে স্থায়ীভাবে বাদ (Remove / Delete) দেওয়া
  async function handleRemoveUser(trader: TraderProfile) {
    const ok = window.confirm(
      `আপনি কি নিশ্চিতভাবে "${trader.trading_id || trader.full_name}" ইউজারকে স্থায়ীভাবে বাদ দিতে চান?`
    );
    if (!ok) return;

    setToastMsg(null);
    setBusyId(trader.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('profiles').delete().eq('id', trader.id);
      if (error) {
        setToastMsg({ type: 'error', text: `বাদ দেওয়া যায়নি: ${error.message}` });
      } else {
        setTraders((prev) => prev.filter((t) => t.id !== trader.id));
        setToastMsg({ type: 'success', text: 'ইউজারকে সিস্টেম থেকে বাদ দেওয়া হয়েছে।' });
      }
    } finally {
      setBusyId(null);
    }
  }

  // নতুন বন্ধু জয়েন রিকোয়েস্ট Approve করলে পয়েন্ট যুক্ত হবে
  async function handleApproveFriendRequest(req: FriendJoinRequest) {
    setToastMsg(null);
    setBusyId(req.id);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('approve_referral_request', {
        p_request_id: req.id,
        p_admin_note: 'Verified & Approved by Admin',
      });

      const res = data as { ok?: boolean; message?: string } | null;
      if (error || !res?.ok) {
        setToastMsg({
          type: 'error',
          text: error?.message || res?.message || 'Approve করা যায়নি।',
        });
      } else {
        setFriendRequests((prev) =>
          prev.map((item) => (item.id === req.id ? { ...item, status: 'approved' } : item))
        );
        setTraders((prev) =>
          prev.map((t) =>
            t.id === req.referrer_profile_id
              ? { ...t, points: (t.points ?? 0) + (req.points_awarded || 1) }
              : t
          )
        );
        setToastMsg({
          type: 'success',
          text: res.message || 'বন্ধু জয়েন রিকোয়েস্ট Approve হয়েছে ও পয়েন্ট যোগ হয়েছে!',
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  // নতুন বন্ধু জয়েন রিকোয়েস্ট Reject করা
  async function handleRejectFriendRequest(reqId: string) {
    setToastMsg(null);
    setBusyId(reqId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('referral_requests')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
        .eq('id', reqId);

      if (error) {
        setToastMsg({ type: 'error', text: `Reject ব্যর্থ: ${error.message}` });
      } else {
        setFriendRequests((prev) =>
          prev.map((item) => (item.id === reqId ? { ...item, status: 'rejected' } : item))
        );
        setToastMsg({ type: 'success', text: 'রিকোয়েস্ট Reject করা হয়েছে।' });
      }
    } finally {
      setBusyId(null);
    }
  }

  // অ্যাডমিনের নতুন Affiliate Link সেভ করা
  async function handleAddAffiliateLink(e: React.FormEvent) {
    e.preventDefault();
    if (!affTitle.trim() || !affUrl.trim()) return;
    setBusyId('add_aff');
    setToastMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('affiliate_links')
        .insert({
          title: affTitle.trim(),
          url: affUrl.trim(),
          notes: affNotes.trim() || null,
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        setToastMsg({ type: 'error', text: `লিঙ্ক সেভ হয়নি: ${error.message}` });
      } else if (data) {
        setAffiliateLinks((prev) => [data as AdminAffiliateLink, ...prev]);
        setAffTitle('');
        setAffUrl('');
        setAffNotes('');
        setToastMsg({ type: 'success', text: 'নতুন অ্যাফিলিয়েট লিঙ্ক সেভ করা হয়েছে!' });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAffiliateLink(item: AdminAffiliateLink) {
    const supabase = createClient();
    const { error } = await supabase
      .from('affiliate_links')
      .update({ is_active: !item.is_active })
      .eq('id', item.id);
    if (!error) {
      setAffiliateLinks((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, is_active: !l.is_active } : l))
      );
    }
  }

  async function deleteAffiliateLink(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from('affiliate_links').delete().eq('id', id);
    if (!error) {
      setAffiliateLinks((prev) => prev.filter((l) => l.id !== id));
      setToastMsg({ type: 'success', text: 'অ্যাফিলিয়েট লিঙ্ক ডিলিট করা হয়েছে।' });
    }
  }

  // নতুন ক্যাম্পেইন ও পয়েন্ট সেটিংস তৈরি করা
  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!campTitle.trim() || !campDesc.trim()) return;
    setBusyId('add_camp');
    setToastMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('campaigns')
        .insert({
          title: campTitle.trim(),
          description: campDesc.trim(),
          points_per_referral: Number(campPointsPerRef) || 1,
          target_points: Number(campTargetPoints) || 100,
          reward_rate_label: campRateLabel.trim() || '1 Point = $1 (100 Points Target)',
          reward_text: `${campPointsPerRef || 1} Pt / Join • Target ${campTargetPoints || 100} Pts`,
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        setToastMsg({ type: 'error', text: `ক্যাম্পেইন তৈরি হয়নি: ${error.message}` });
      } else if (data) {
        setCampaigns((prev) => [data as CampaignItem, ...prev]);
        setCampTitle('');
        setCampDesc('');
        setCampPointsPerRef(1);
        setCampTargetPoints(100);
        setToastMsg({ type: 'success', text: 'নতুন ক্যাম্পেইন ও পয়েন্ট নিয়ম চালু হয়েছে!' });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCampaign(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from('campaigns').delete().eq('id', id);
    if (!error) {
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      setToastMsg({ type: 'success', text: 'ক্যাম্পেইন ডিলিট করা হয়েছে।' });
    }
  }

  // নতুন নোটিশ প্রকাশ করা
  async function handleCreateNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeMessage.trim()) return;
    setBusyId('add_notice');
    setToastMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('notices')
        .insert({
          title: noticeTitle.trim(),
          message: noticeMessage.trim(),
          badge: noticeBadge.trim() || 'Notice',
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        setToastMsg({ type: 'error', text: `নোটিশ প্রকাশ হয়নি: ${error.message}` });
      } else if (data) {
        setNotices((prev) => [data as NoticeItem, ...prev]);
        setNoticeTitle('');
        setNoticeMessage('');
        setToastMsg({ type: 'success', text: 'নতুন নোটিশ প্রকাশিত হয়েছে!' });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deleteNotice(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from('notices').delete().eq('id', id);
    if (!error) {
      setNotices((prev) => prev.filter((n) => n.id !== id));
      setToastMsg({ type: 'success', text: 'নোটিশ ডিলিট করা হয়েছে।' });
    }
  }

  // অ্যাডমিন লগআউট
  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const filteredTraders = traders.filter((t) => {
    const st = t.account_status ?? 'pending';
    const matchStatus = filterStatus === 'all' || st === filterStatus;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      (t.trading_id ?? '').toLowerCase().includes(q) ||
      (t.full_name ?? '').toLowerCase().includes(q) ||
      (t.phone ?? '').toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const pendingTraders = traders.filter((t) => t.account_status === 'pending').length;
  const pendingFriendReqs = friendRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#03091e] text-white px-4 py-6 sm:px-8">
      <div className="max-w-7xl mx-auto">
        {/* উপরের প্রিমিয়াম হেডার */}
        <div className="rounded-3xl bg-gradient-to-r from-[#07163d] via-[#0c235c] to-[#07163d] border border-amber-400/35 p-5 sm:p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 shadow-lg bg-slate-900 shrink-0">
              <img src="/Logo.png" alt="Rose Trader" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2.5 py-0.5 rounded-full mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>ROSE TRADER ADMIN PORTAL</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">
                Admin Control & Referral Point Center
              </h1>
              <p className="text-xs text-slate-300">
                ইউজার নিয়ন্ত্রণ, বন্ধু জয়েন যাচাই ও পয়েন্ট প্রদান, অ্যাফিলিয়েট লিঙ্ক, ক্যাম্পেইন ও নোটিশ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAdminSidebarOpen((v) => !v)}
              className="rounded-xl bg-[#071845] hover:bg-[#0c2361] border border-blue-700/60 px-3 py-2 text-xs font-bold text-amber-300 transition"
            >
              ☰ সাইড মেনু
            </button>

            <button
              type="button"
              onClick={loadAllData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#040c24] hover:bg-[#091842] border border-blue-700/60 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {maintenanceMode && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-300 px-3 py-1.5 text-xs font-bold animate-pulse">
                ⚠ সিস্টেম আপডেট চলমান
              </span>
            )}

            <button
              type="button"
              disabled={togglingMaintenance}
              onClick={handleToggleMaintenance}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                maintenanceMode
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#061336] text-amber-300 border-amber-400/40 hover:bg-[#0a1d4f]'
              }`}
            >
              {togglingMaintenance
                ? 'পরিবর্তন হচ্ছে...'
                : maintenanceMode
                ? 'আপডেট সুইচ: ON'
                : 'আপডেট সুইচ: OFF'}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 px-3.5 py-2.5 text-xs font-semibold text-rose-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* সারসংক্ষেপ কার্ডসমূহ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-6">
          <div className="rounded-2xl bg-[#061336] border border-blue-800/50 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400">মোট ইউজার</p>
              <p className="text-2xl font-bold text-white mt-1">{traders.length}</p>
            </div>
            <Users className="w-7 h-7 text-blue-400" />
          </div>

          <div className="rounded-2xl bg-[#061336] border border-amber-500/35 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-300">Pending লগইন আবেদন</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{pendingTraders}</p>
            </div>
            <Clock className="w-7 h-7 text-amber-400" />
          </div>

          <div className="rounded-2xl bg-[#061336] border border-emerald-500/35 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-300">বন্ধু জয়েন রিকোয়েস্ট</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{pendingFriendReqs}</p>
            </div>
            <UserPlus className="w-7 h-7 text-emerald-400" />
          </div>

          <div className="rounded-2xl bg-[#061336] border border-rose-500/35 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-rose-300">অ্যাফিলিয়েট লিঙ্ক</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{affiliateLinks.length}</p>
            </div>
            <Link2 className="w-7 h-7 text-rose-400" />
          </div>
        </div>

        {/* ৫টি ট্যাব নেভিগেশন */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[#061336] p-2 rounded-2xl border border-blue-800/50 mb-6 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('traders')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold transition ${
              activeTab === 'traders'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Traders</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('friend_requests')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold transition ${
              activeTab === 'friend_requests'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Friend Joins ({pendingFriendReqs})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('affiliate')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold transition ${
              activeTab === 'affiliate'
                ? 'bg-rose-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>Affiliate Links</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold transition ${
              activeTab === 'campaigns'
                ? 'bg-blue-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Campaigns & Pts</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notices')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold transition ${
              activeTab === 'notices'
                ? 'bg-purple-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Notices</span>
          </button>
        </div>

        {/* স্ট্যাটাস মেসেজ */}
        {toastMsg && (
          <div
            className={`mb-5 rounded-xl px-4 py-3 text-xs border ${
              toastMsg.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                : 'bg-rose-950/70 border-rose-800 text-rose-300'
            }`}
          >
            {toastMsg.text}
          </div>
        )}

        {/* ADMIN SIDEBAR DRAWER */}
        {adminSidebarOpen && (
          <div className="mb-5 rounded-2xl bg-[#061336] border border-amber-400/40 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-amber-300">অ্যাডমিন সাইডবার মেনু</span>
              <button
                type="button"
                onClick={() => setAdminSidebarOpen(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                বন্ধ করুন ✕
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('traders');
                  setAdminSidebarOpen(false);
                }}
                className="rounded-xl bg-[#040c24] border border-blue-800/60 px-3 py-2 text-xs font-semibold text-white hover:border-amber-400"
              >
                Traders
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('friend_requests');
                  setAdminSidebarOpen(false);
                }}
                className="rounded-xl bg-[#040c24] border border-blue-800/60 px-3 py-2 text-xs font-semibold text-white hover:border-emerald-400"
              >
                Friend Joins
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('affiliate');
                  setAdminSidebarOpen(false);
                }}
                className="rounded-xl bg-[#040c24] border border-blue-800/60 px-3 py-2 text-xs font-semibold text-white hover:border-rose-400"
              >
                Affiliate Links
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('campaigns');
                  setAdminSidebarOpen(false);
                }}
                className="rounded-xl bg-[#040c24] border border-blue-800/60 px-3 py-2 text-xs font-semibold text-white hover:border-blue-400"
              >
                Campaigns & Pts
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('notices');
                  setAdminSidebarOpen(false);
                }}
                className="rounded-xl bg-[#040c24] border border-blue-800/60 px-3 py-2 text-xs font-semibold text-white hover:border-purple-400"
              >
                Notices
              </button>
              <button
                type="button"
                onClick={() => router.push('/dashboard')}
                className="rounded-xl bg-amber-400 text-slate-950 px-3.5 py-2 text-xs font-bold hover:bg-amber-300"
              >
                📈 Qutex Signal
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB 1: TRADERS ================= */}
        {activeTab === 'traders' && (
          <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'approved', 'suspended', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition ${
                      filterStatus === st
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'bg-[#061336] text-slate-300 border border-blue-800/50 hover:text-white'
                    }`}
                  >
                    {st === 'suspended' ? 'Stopped / Hold' : st}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Trading ID, নাম বা মোবাইল..."
                  className="w-full rounded-xl bg-[#061336] border border-blue-800/60 pl-9 pr-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#061336] border border-blue-800/50 overflow-hidden shadow-xl">
              {loading ? (
                <div className="p-10 text-center text-sm text-slate-400">লোড হচ্ছে...</div>
              ) : filteredTraders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">কোনো ইউজার নেই।</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-blue-900/70 bg-[#040d26] text-[11px] text-slate-400">
                        <th className="py-3.5 px-4">ইউজার</th>
                        <th className="py-3.5 px-4">Trading ID</th>
                        <th className="py-3.5 px-4">মোবাইল</th>
                        <th className="py-3.5 px-4">পয়েন্ট</th>
                        <th className="py-3.5 px-4">স্ট্যাটাস</th>
                        <th className="py-3.5 px-4 text-right">নিয়ন্ত্রণ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-900/40">
                      {filteredTraders.map((t) => {
                        const st = t.account_status ?? 'pending';
                        const isBusy = busyId === t.id;
                        return (
                          <tr key={t.id} className="hover:bg-[#0a1d4d]/40">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-400/50 bg-[#040c24] flex items-center justify-center shrink-0">
                                  {t.avatar_url ? (
                                    <img src={t.avatar_url} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <span className="font-bold text-amber-300">
                                      {(t.full_name || 'U').slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <span className="font-semibold text-white">
                                  {t.full_name || 'Unnamed'}
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 font-mono text-amber-300 font-semibold">
                              {t.trading_id || '—'}
                            </td>

                            <td className="py-3.5 px-4 text-slate-200">
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3 text-amber-400" />
                                {t.phone || 'নেই'}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 font-bold text-emerald-300">
                              {t.points ?? 0} Pts
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                                  st === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : st === 'pending'
                                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    : st === 'suspended'
                                    ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
                                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                }`}
                              >
                                {st === 'suspended' ? 'Stopped / Hold' : st}
                              </span>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {st !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleUserStatus(t.id, 'approved')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-2.5 py-1.5"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                )}

                                {st !== 'suspended' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleUserStatus(t.id, 'suspended')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/35 border border-orange-500/40 text-orange-300 px-2.5 py-1.5"
                                  >
                                    <PauseCircle className="w-3.5 h-3.5" />
                                    <span>Stop</span>
                                  </button>
                                )}

                                {st === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleUserStatus(t.id, 'rejected')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 px-2.5 py-1.5"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRemoveUser(t)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-red-600/25 hover:bg-red-600/45 border border-red-500/40 text-red-300 px-2.5 py-1.5"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: FRIEND JOIN REQUESTS (POINTS APPROVAL) ================= */}
        {activeTab === 'friend_requests' && (
          <div className="rounded-2xl bg-[#061336] border border-emerald-500/35 overflow-hidden shadow-xl">
            <div className="p-4 border-b border-blue-900/60">
              <h2 className="text-base font-bold text-emerald-300">
                নতুন বন্ধু জয়েন রিকোয়েস্ট (Invited Trading IDs)
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                ইউজার যে বন্ধুর Trading ID জমা দিয়েছে, তা যাচাই করে Approve করলে রেফারকারী ইউজারের পয়েন্ট যুক্ত হবে
              </p>
            </div>

            {friendRequests.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                এখনো কোনো বন্ধু জয়েন রিকোয়েস্ট আসেনি।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-blue-900/70 bg-[#040d26] text-[11px] text-slate-400">
                      <th className="py-3 px-4">রেফারকারী Trader ID</th>
                      <th className="py-3 px-4">নতুন বন্ধুর Trading ID</th>
                      <th className="py-3 px-4">পয়েন্ট</th>
                      <th className="py-3 px-4">অবস্থা</th>
                      <th className="py-3 px-4 text-right">যাচাই</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-900/40">
                    {friendRequests.map((req) => {
                      const isBusy = busyId === req.id;
                      return (
                        <tr key={req.id}>
                          <td className="py-3 px-4 font-mono text-amber-300">
                            {req.referrer_trading_id || '—'}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-white">
                            {req.invited_trading_id}
                            {req.invited_name && (
                              <span className="block font-sans font-normal text-[11px] text-slate-400">
                                {req.invited_name}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-emerald-300">
                            +{req.points_awarded || 1} Pt
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                                req.status === 'approved'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : req.status === 'rejected'
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {req.status === 'pending' ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleApproveFriendRequest(req)}
                                  className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3 py-1.5"
                                >
                                  Approve & Add Point
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRejectFriendRequest(req.id)}
                                  className="rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 px-2.5 py-1.5"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Reviewed</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: ADMIN AFFILIATE LINKS ================= */}
        {activeTab === 'affiliate' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleAddAffiliateLink}
              className="lg:col-span-5 rounded-2xl bg-[#061336] border border-rose-500/35 p-5 space-y-3.5 h-fit"
            >
              <h2 className="text-base font-bold text-rose-300 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <span>নতুন অ্যাফিলিয়েট লিঙ্ক যুক্ত করুন</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                আপনি যেকোনো প্ল্যাটফর্ম/ব্রোকার বা ক্যাম্পেইনের অ্যাফিলিয়েট লিঙ্ক এখানে সেভ করলে ইউজাররা কপি করে শেয়ার করতে পারবে।
              </p>

              <div>
                <label className="block text-xs text-slate-300 mb-1">লিঙ্কের নাম / শিরোনাম *</label>
                <input
                  type="text"
                  required
                  value={affTitle}
                  onChange={(e) => setAffTitle(e.target.value)}
                  placeholder="যেমন: Quotex Affiliate Link #1"
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Affiliate URL *</label>
                <input
                  type="url"
                  required
                  value={affUrl}
                  onChange={(e) => setAffUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">নোট / নির্দেশনা (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={affNotes}
                  onChange={(e) => setAffNotes(e.target.value)}
                  placeholder="যেমন: এই লিঙ্ক দিয়ে অ্যাকাউন্ট খুলে Trading ID জমা দিতে বলুন"
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={busyId === 'add_aff'}
                className="w-full rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold py-2.5 text-xs"
              >
                {busyId === 'add_aff' ? 'সেভ হচ্ছে...' : 'Save Affiliate Link'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {affiliateLinks.length === 0 ? (
                <div className="rounded-2xl bg-[#061336] border border-blue-800/50 p-8 text-center text-xs text-slate-400">
                  এখনো কোনো অ্যাফিলিয়েট লিঙ্ক যুক্ত করা হয়নি।
                </div>
              ) : (
                affiliateLinks.map((link) => (
                  <div
                    key={link.id}
                    className="rounded-2xl bg-[#061336] border border-blue-800/50 p-4 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{link.title}</h3>
                        <span
                          className={`text-[10px] font-semibold ${
                            link.is_active ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {link.is_active ? '● Active' : '○ Off'}
                        </span>
                      </div>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-amber-300 hover:underline mt-1 break-all"
                      >
                        <span>{link.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      {link.notes && (
                        <p className="text-[11px] text-slate-400 mt-1">{link.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAffiliateLink(link)}
                        className="rounded-lg bg-[#040c24] border border-blue-800/60 px-2.5 py-1.5 text-[11px] text-amber-300"
                      >
                        {link.is_active ? 'Off' : 'On'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAffiliateLink(link.id)}
                        className="rounded-lg bg-red-500/20 border border-red-500/30 p-1.5 text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: CAMPAIGNS & POINT RULES ================= */}
        {activeTab === 'campaigns' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateCampaign}
              className="lg:col-span-5 rounded-2xl bg-[#061336] border border-blue-500/35 p-5 space-y-3.5 h-fit"
            >
              <h2 className="text-base font-bold text-blue-300 flex items-center gap-2">
                <Coins className="w-4 h-4" />
                <span>ক্যাম্পেইন ও পয়েন্ট সেটিংস</span>
              </h2>

              <div>
                <label className="block text-xs text-slate-300 mb-1">ক্যাম্পেইনের নাম *</label>
                <input
                  type="text"
                  required
                  value={campTitle}
                  onChange={(e) => setCampTitle(e.target.value)}
                  placeholder="যেমন: রেফার ও ট্রেডার আইডি ক্যাম্পেইন"
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    প্রতি সফল রেফারে পয়েন্ট
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={campPointsPerRef}
                    onChange={(e) => setCampPointsPerRef(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    টার্গেট পয়েন্ট (যেমন ১০০)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={campTargetPoints}
                    onChange={(e) => setCampTargetPoints(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  পয়েন্টের বিপরীতে রেট / শর্তের নোট
                </label>
                <input
                  type="text"
                  value={campRateLabel}
                  onChange={(e) => setCampRateLabel(e.target.value)}
                  placeholder="যেমন: ১০০ পয়েন্ট পূর্ণ হলে প্রতি পয়েন্টে $1 করে পাবে"
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">ক্যাম্পেইনের বিবরণ *</label>
                <textarea
                  rows={3}
                  required
                  value={campDesc}
                  onChange={(e) => setCampDesc(e.target.value)}
                  placeholder="ইউজার কীভাবে লিঙ্ক শেয়ার করবে এবং বন্ধুর Trading ID জমা দেবে..."
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={busyId === 'add_camp'}
                className="w-full rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-semibold py-2.5 text-xs"
              >
                {busyId === 'add_camp' ? 'সেভ হচ্ছে...' : 'Save Campaign & Point Rule'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {campaigns.length === 0 ? (
                <div className="rounded-2xl bg-[#061336] border border-blue-800/50 p-8 text-center text-xs text-slate-400">
                  এখনো কোনো ক্যাম্পেইন যুক্ত করা হয়নি।
                </div>
              ) : (
                campaigns.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-[#061336] border border-blue-800/50 p-4 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          +{c.points_per_referral || 1} Point / Friend
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                          Target: {c.target_points || 100} Points
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{c.title}</h3>
                      <p className="text-xs text-slate-300 mt-1">{c.description}</p>
                      {c.reward_rate_label && (
                        <p className="text-[11px] text-amber-200/85 mt-1.5">
                          হার/শর্ত: {c.reward_rate_label}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteCampaign(c.id)}
                      className="rounded-lg bg-red-500/20 border border-red-500/30 p-1.5 text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 5: NOTICES ================= */}
        {activeTab === 'notices' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateNotice}
              className="lg:col-span-5 rounded-2xl bg-[#061336] border border-purple-500/35 p-5 space-y-3.5 h-fit"
            >
              <h2 className="text-base font-bold text-purple-300 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <span>নতুন নোটিশ প্রকাশ করুন</span>
              </h2>

              <div>
                <label className="block text-xs text-slate-300 mb-1">নোটিশের শিরোনাম *</label>
                <input
                  type="text"
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="নোটিশের শিরোনাম লিখুন"
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">ব্যাজ</label>
                <input
                  type="text"
                  value={noticeBadge}
                  onChange={(e) => setNoticeBadge(e.target.value)}
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">বিস্তারিত বর্ণনা *</label>
                <textarea
                  rows={4}
                  required
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="বিস্তারিত নোটিশ লিখুন..."
                  className="w-full rounded-xl bg-[#040c24] border border-blue-800/60 px-3.5 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={busyId === 'add_notice'}
                className="w-full rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-semibold py-2.5 text-xs"
              >
                {busyId === 'add_notice' ? 'প্রকাশ হচ্ছে...' : 'Publish Notice'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {notices.length === 0 ? (
                <div className="rounded-2xl bg-[#061336] border border-blue-800/50 p-8 text-center text-xs text-slate-400">
                  এখনো কোনো নোটিশ নেই।
                </div>
              ) : (
                notices.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl bg-[#061336] border border-blue-800/50 p-4 flex items-start justify-between gap-4"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300">
                        {n.badge}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-1">{n.title}</h3>
                      <p className="text-xs text-slate-300 mt-1 whitespace-pre-line">
                        {n.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteNotice(n.id)}
                      className="rounded-lg bg-red-500/20 border border-red-500/30 p-1.5 text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}