import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { databases, Query } from '../lib/demoStore';
import type { Booking } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { formatDuration } from '../utils/roomConfig';
import { ENV } from '../config/env';

export const MyBookingsTab = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('upcoming');

  const databaseId = ENV.DATABASE_ID;
  const bookingsCollectionId = ENV.BOOKINGS_COLLECTION_ID;

  useEffect(() => {
    fetchMyBookings();
  }, []);

  const fetchMyBookings = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const response = await databases.listDocuments(
        databaseId,
        bookingsCollectionId,
        [
          Query.equal('userId', user.$id),
          Query.orderDesc('startTime'),
          Query.limit(100)
        ]
      );
      setBookings(response.documents as unknown as Booking[]);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  // 取消预约：更新状态为 cancelled，保留历史记录
  const handleCancelBooking = async (bookingId: string) => {
    if (!confirm('确定要取消这个预约吗？')) return;
    try {
      await databases.updateDocument(databaseId, bookingsCollectionId, bookingId, {
        status: 'cancelled',
      });
      setBookings(prev =>
        prev.map(b => b.$id === bookingId ? { ...b, status: 'cancelled' } : b)
      );
      alert('预约已取消');
    } catch {
      alert('取消失败，请重试');
    }
  };

  const filteredBookings = bookings.filter(booking => {
    const now = new Date();
    const bookingStart = new Date(booking.startTime);
    if (filter === 'upcoming') return bookingStart >= now && booking.status !== 'cancelled';
    if (filter === 'past') return bookingStart < now || booking.status === 'cancelled';
    return true;
  });

  const getStatusBadge = (booking: Booking) => {
    const map: Record<string, { cls: string; label: string }> = {
      confirmed: { cls: 'bg-green-500/20 text-green-300 border-green-500/50', label: '已确认' },
      approved:  { cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50',   label: '已批准' },
      pending:   { cls: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50', label: '待审批' },
      rejected:  { cls: 'bg-red-500/20 text-red-300 border-red-500/50',      label: '已拒绝' },
      cancelled: { cls: 'bg-gray-500/20 text-gray-400 border-gray-500/50',   label: '已取消' },
    };
    const info = map[booking.status] ?? { cls: 'bg-gray-500/20 text-gray-400 border-gray-500/50', label: booking.status };
    return (
      <span className={`px-3 py-1 rounded-lg text-xs font-medium border ${info.cls}`}>
        {info.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter Tabs */}
      <div className="flex gap-3">
        {(['upcoming', 'past', 'all'] as const).map(f => {
          const labels = { upcoming: '即将进行', past: '历史记录', all: '全部' };
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-6 py-3 rounded-xl font-medium transition-all ${
                filter === f
                  ? 'text-white'
                  : 'glass text-emerald-200 hover:text-white'
              }`}
              style={filter === f ? {background:'linear-gradient(135deg,#047857,#d97706)',boxShadow:'0 4px 16px rgba(4,120,87,0.4)'} : {}}
            >
              {labels[f]}
            </button>
          );
        })}
      </div>

      {/* List */}
      {loading ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-emerald-200">加载中...</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-amber-400/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <p className="text-emerald-200">暂无预约记录</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredBookings.map((booking) => {
            const isPast = new Date(booking.startTime) < new Date();
            const isCancelled = booking.status === 'cancelled';
            const canCancel = !isPast && !isCancelled && booking.status !== 'rejected';

            return (
              <div
                key={booking.$id}
                className={`glass-card rounded-2xl p-6 transition-all ${
                  isCancelled ? 'opacity-50' : 'hover:brightness-110'
                }`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className={`text-xl font-bold mb-2 ${isCancelled ? 'line-through text-gray-400' : 'text-white'}`}>
                      {booking.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-emerald-100">
                      <span className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {format(new Date(booking.startTime), 'yyyy-MM-dd')}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {format(new Date(booking.startTime), 'HH:mm')} - {format(new Date(booking.endTime), 'HH:mm')}
                      </span>
                      <span className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        {formatDuration(booking.duration)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {getStatusBadge(booking)}
                    {booking.needsApproval && !isCancelled && (
                      <span className="px-2 py-1 bg-orange-500/20 text-orange-300 rounded text-xs border border-orange-500/50">
                        需审批
                      </span>
                    )}
                  </div>
                </div>

                {booking.description && (
                  <div className="mb-4 p-3 rounded-xl glass">
                    <p className="text-sm text-emerald-100">{booking.description}</p>
                  </div>
                )}

                {canCancel && (
                  <div className="pt-4 border-t border-white/8">
                    <button
                      onClick={() => handleCancelBooking(booking.$id!)}
                      className="text-sm text-red-400 hover:text-red-300 font-medium transition-colors"
                    >
                      取消预约
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
