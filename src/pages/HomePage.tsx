import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BookingTab } from '../components/BookingTab';
import { MyBookingsTab } from '../components/MyBookingsTab';
import { AdminTab } from '../components/AdminTab';
import { databases, Query, resetDemoData } from '../lib/demoStore';
import { ENV } from '../config/env';

type TabType = 'booking' | 'my-bookings' | 'admin';

export const HomePage = () => {
  const { user, logout, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('booking');
  const [pendingCount, setPendingCount] = useState(0);

  // 管理员：轮询待审批数量
  useEffect(() => {
    if (!isAdmin) return;
    const fetchPending = async () => {
      try {
        const res = await databases.listDocuments(
          ENV.DATABASE_ID,
          ENV.APPROVALS_COLLECTION_ID,
          [Query.equal('status', 'pending'), Query.limit(100)]
        );
        setPendingCount(res.total);
      } catch {
        // Demo 模式下保留上一次显示的数量。
      }
    };
    fetchPending();
    const interval = setInterval(fetchPending, 30000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  // 切换到审批 tab 时清除徽标（视觉上认为已看到）
  const handleTabClick = (tab: TabType) => {
    setActiveTab(tab);
    if (tab === 'admin') setPendingCount(0);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── 顶部导航 ── */}
      <header className="glass-strong">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.8), rgba(14,165,233,0.7))', boxShadow: '0 4px 12px rgba(37,99,235,0.4)' }}>
              <span className="text-xl">📅</span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">RoomFlow</h1>
              <p className="text-xs text-emerald-200/70">会议空间预约与审批</p>
            </div>
          </div>

          {/* 用户 */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-white/90">{user?.name}</p>
              <p className="text-xs text-emerald-200/60">{user?.email}</p>
            </div>
            <button
              onClick={() => { resetDemoData(); window.location.reload(); }}
              className="hidden sm:block px-3 py-1.5 rounded-xl text-sm font-medium text-white/70 hover:text-white transition-all glass hover:bg-white/10"
            >
              重置演示
            </button>
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-xl text-sm font-medium text-white/70 hover:text-white transition-all glass hover:bg-white/10"
            >
              退出
            </button>
          </div>
        </div>

        {/* Tab 栏 */}
        <div className="max-w-5xl mx-auto px-6 pb-0">
          <div className="flex gap-1 border-t border-white/8">
            <TabButton active={activeTab === 'booking'} onClick={() => handleTabClick('booking')} icon="📅" label="预约会议室" />
            <TabButton active={activeTab === 'my-bookings'} onClick={() => handleTabClick('my-bookings')} icon="📋" label="我的预约" />
            {isAdmin && (
              <TabButton
                active={activeTab === 'admin'}
                onClick={() => handleTabClick('admin')}
                icon="⚙️"
                label="审批管理"
                badge={pendingCount}
              />
            )}
          </div>
        </div>
      </header>

      {/* ── 内容 ── */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6">
        <div className="animate-fadeIn">
          {activeTab === 'booking' && <BookingTab />}
          {activeTab === 'my-bookings' && <MyBookingsTab />}
          {activeTab === 'admin' && isAdmin && <AdminTab />}
        </div>
      </main>

      {/* ── 底部 ── */}
      <footer className="glass border-t border-white/6 mt-8">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-white/30">
          <span>© 2026 RoomFlow Portfolio Demo</span>
          <span>所有数据均为虚构演示数据</span>
        </div>
      </footer>
    </div>
  );
};

// Tab 按钮
interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
  badge?: number;
}

function TabButton({ active, onClick, icon, label, badge }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-1.5 px-5 py-3.5 text-sm font-medium transition-all border-b-2 ${
        active
          ? 'text-emerald-200 border-amber-400'
          : 'text-white/50 border-transparent hover:text-white/80 hover:border-white/20'
      }`}
    >
      <span>{icon}</span>
      <span>{label}</span>
      {/* 红点徽标 */}
      {badge != null && badge > 0 && (
        <span
          className="absolute top-2 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center animate-pulse-glow"
          style={{ background: '#ef4444' }}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
}
