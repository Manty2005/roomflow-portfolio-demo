import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { databases, ID, Query } from '../lib/demoStore';
import type { Booking } from '../types';
import {
  generateTimeOptions,
  calculateDuration,
  isTimeSlotUnavailable,
  canBookDate,
  isPastDate,
  needsApproval,
  timeToMinutes,
} from '../utils/roomConfig';
import { useAuth } from '../contexts/AuthContext';
import { ENV } from '../config/env';

// 将 "yyyy-MM-dd" + "HH:mm" 转换为正确的 UTC ISO 字符串
// 关键：new Date("2026-05-23T17:15:00") 在浏览器中被解析为本地时间
// .toISOString() 再转回 UTC，这样存入 Appwrite 的是正确的 UTC 时间
const toUTCISOString = (dateStr: string, timeStr: string): string => {
  return new Date(`${dateStr}T${timeStr}:00`).toISOString();
};

interface TimeSlotModalProps {
  selectedDate: Date;
  onClose: () => void;
  onRefresh: () => void;
}

export const TimeSlotModal = ({ selectedDate, onClose, onRefresh }: TimeSlotModalProps) => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string } | null>(null);

  const databaseId = ENV.DATABASE_ID;
  const bookingsCollectionId = ENV.BOOKINGS_COLLECTION_ID;

  const isViewOnly = isPastDate(selectedDate); // 过去的日期只读
  const canBook = canBookDate(selectedDate);   // 是否在允许预约范围内

  useEffect(() => {
    fetchDayBookings();
  }, [selectedDate]);

  const fetchDayBookings = async () => {
    try {
      setLoading(true);
      const dateStr = format(selectedDate, 'yyyy-MM-dd');

      // 分页拉取全部，避免 Appwrite 默认 25 条限制
      let allDocs: any[] = [];
      let offset = 0;
      const pageSize = 100;
      while (true) {
        const response = await databases.listDocuments(
          databaseId,
          bookingsCollectionId,
          [Query.limit(pageSize), Query.offset(offset)]
        );
        allDocs = allDocs.concat(response.documents);
        if (allDocs.length >= response.total || response.documents.length < pageSize) break;
        offset += pageSize;
      }

      const todayBookings = allDocs.filter((doc: any) => {
        const bookingDate = new Date(doc.startTime);
        return format(bookingDate, 'yyyy-MM-dd') === dateStr;
      });

      setBookings(todayBookings as unknown as Booking[]);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  // 生成精确时间轴（每小时一行，内部按预约精确显示占用）
  // 返回24个时间块，每块记录该小时内的占用区间
  const generateHourBlocks = () => {
    const blocks = [];
    const dateStr = format(selectedDate, 'yyyy-MM-dd');

    for (let hour = 0; hour < 24; hour++) {
      const hourStart = hour * 60; // 分钟
      const hourEnd = (hour + 1) * 60;

      const slotStartStr = `${String(hour).padStart(2, '0')}:00`;
      const slotEndStr = `${String(hour + 1).padStart(2, '0')}:00`;

      const unavailable = isTimeSlotUnavailable(selectedDate, slotStartStr, slotEndStr);

      // 找出与本小时重叠的预约（排除已拒绝/已取消）
      const overlappingBookings = bookings.filter(b => {
        if (b.status === 'rejected' || b.status === 'cancelled') return false;
        const bStart = timeToMinutes(format(new Date(b.startTime), 'HH:mm'));
        const bEnd = timeToMinutes(format(new Date(b.endTime), 'HH:mm'));
        return bStart < hourEnd && bEnd > hourStart;
      });

      // 计算本小时内各预约的精确占用百分比
      const occupiedSegments = overlappingBookings.map(b => {
        const bStart = timeToMinutes(format(new Date(b.startTime), 'HH:mm'));
        const bEnd = timeToMinutes(format(new Date(b.endTime), 'HH:mm'));
        const segStart = Math.max(bStart, hourStart) - hourStart;
        const segEnd = Math.min(bEnd, hourEnd) - hourStart;
        return {
          booking: b,
          leftPct: (segStart / 60) * 100,
          widthPct: ((segEnd - segStart) / 60) * 100,
        };
      });

      // 判断整小时是否完全被占用（用于判断是否可点击预约）
      const totalOccupiedMin = overlappingBookings.reduce((acc, b) => {
        const bStart = timeToMinutes(format(new Date(b.startTime), 'HH:mm'));
        const bEnd = timeToMinutes(format(new Date(b.endTime), 'HH:mm'));
        const segStart = Math.max(bStart, hourStart);
        const segEnd = Math.min(bEnd, hourEnd);
        return acc + (segEnd - segStart);
      }, 0);
      const isFullyBooked = totalOccupiedMin >= 60;
      const isPartiallyBooked = occupiedSegments.length > 0 && !isFullyBooked;

      const isPast = (() => {
        const now = new Date();
        const slotTime = new Date(`${dateStr}T${slotEndStr}:00`);
        return slotTime <= now;
      })();

      blocks.push({
        hour,
        hourLabel: slotStartStr,
        unavailable,
        isFullyBooked,
        isPartiallyBooked,
        isPast,
        occupiedSegments,
        canClick: !unavailable && !isFullyBooked && !isViewOnly && canBook && !isPast,
      });
    }
    return blocks;
  };

  const handleSlotClick = (block: ReturnType<typeof generateHourBlocks>[0]) => {
    if (!block.canClick) return;
    const endHour = block.hour + 1 > 23 ? 23 : block.hour + 1;
    setSelectedSlot({
      start: block.hourLabel,
      end: `${String(endHour).padStart(2, '0')}:00`,
    });
    setShowBookingForm(true);
  };

  const handleCreateBooking = async (bookingData: any) => {
    try {
      const bookingId = ID.unique();
      await databases.createDocument(
        databaseId,
        bookingsCollectionId,
        bookingId,
        bookingData
      );

      // 如果需要审批，同步在 approvals 集合里创建审批记录
      if (bookingData.needsApproval) {
        await databases.createDocument(
          databaseId,
          ENV.APPROVALS_COLLECTION_ID,
          ID.unique(),
          {
            bookingId,
            userId: bookingData.userId,
            userName: bookingData.userName,
            userEmail: bookingData.userEmail,
            title: bookingData.title,
            startTime: bookingData.startTime,
            endTime: bookingData.endTime,
            duration: bookingData.duration,
            status: 'pending',
            reason: bookingData.description || '',
          }
        );
      }

      alert(bookingData.needsApproval ? '预约申请已提交，等待管理员审批' : '预约成功！');
      setShowBookingForm(false);
      fetchDayBookings();
      onRefresh();
    } catch (error: any) {
      console.error('Booking error:', error);
      alert(error.message || '预约失败');
    }
  };

  const hourBlocks = generateHourBlocks();

  const getBlockStyle = (block: ReturnType<typeof generateHourBlocks>[0]) => {
    if (block.unavailable) return 'bg-gray-500/10 border-gray-500/30 text-gray-500 cursor-not-allowed';
    if (block.isPast || isViewOnly) return 'bg-slate-700/20 border-slate-600/30 text-slate-500 cursor-not-allowed';
    if (block.isFullyBooked) return 'bg-red-500/10 border-red-500/30 text-red-400 cursor-not-allowed';
    if (block.isPartiallyBooked) return 'bg-yellow-500/5 border-yellow-500/20 text-white cursor-pointer hover:bg-yellow-500/10';
    if (!canBook) return 'bg-slate-700/20 border-slate-600/30 text-slate-500 cursor-not-allowed';
    return 'bg-green-500/10 border-green-500/30 text-green-300 cursor-pointer hover:bg-green-500/20';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn"
      style={{ background: 'rgba(3, 7, 18, 0.88)', backdropFilter: 'blur(6px)' }}>
      {/* 弹窗主体：高不透明度深色背景，内容清晰可读 */}
      <div className="rounded-2xl p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        style={{ background: 'rgba(10, 20, 50, 0.97)', border: '1px solid rgba(59,130,246,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.06)' }}>

        <div className="h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent -mx-6 mb-5" />

        {/* Header */}
        <div className="flex justify-between items-center mb-5">
          <div>
            <h3 className="text-2xl font-bold text-white">
              {format(selectedDate, 'yyyy年MM月dd日 EEEE', { locale: zhCN })}
            </h3>
            <p className="text-emerald-200/70 text-sm mt-1">
              {isViewOnly
                ? '过去的日期，仅查看历史预约'
                : !canBook
                ? '当前日期不在可预约范围内'
                : '点击绿色或黄色时间段进行预约'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-all"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 mb-4 px-3 py-2.5 rounded-xl text-xs"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <span className="flex items-center gap-1.5 text-white/60">
            <span className="w-3 h-3 rounded inline-block" style={{ background: 'rgba(34,197,94,0.35)', border: '1px solid rgba(34,197,94,0.6)' }} />空闲
          </span>
          <span className="flex items-center gap-1.5 text-white/60">
            <span className="w-3 h-3 rounded inline-block" style={{ background: 'rgba(234,179,8,0.25)', border: '1px solid rgba(234,179,8,0.5)' }} />部分占用（可继续预约）
          </span>
          <span className="flex items-center gap-1.5 text-white/60">
            <span className="w-3 h-3 rounded inline-block" style={{ background: 'rgba(239,68,68,0.35)', border: '1px solid rgba(239,68,68,0.6)' }} />完全占用
          </span>
          <span className="flex items-center gap-1.5 text-white/60">
            <span className="w-3 h-3 rounded inline-block" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)' }} />不可用
          </span>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto"></div>
            <p className="text-emerald-200 mt-4">加载中...</p>
          </div>
        ) : (
          <div className="space-y-1">
            {hourBlocks.map((block) => (
              <div
                key={block.hour}
                onClick={() => handleSlotClick(block)}
                className={`relative flex items-center rounded-lg border transition-all overflow-hidden ${getBlockStyle(block)}`}
                style={{ height: '44px' }}
              >
                {/* 时间标签 */}
                <span className="text-sm font-mono w-14 text-center flex-shrink-0 z-10 relative">
                  {block.hourLabel}
                </span>

                {/* 精确占用条 */}
                <div className="flex-1 relative h-full">
                  {block.occupiedSegments.map((seg, i) => (
                    <div
                      key={i}
                      className="absolute top-1 bottom-1 bg-red-500/70 rounded flex items-center justify-center overflow-hidden"
                      style={{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }}
                      title={`${seg.booking.title} · ${seg.booking.userName} · ${format(new Date(seg.booking.startTime), 'HH:mm')}-${format(new Date(seg.booking.endTime), 'HH:mm')}`}
                    >
                      <span className="text-xs text-white truncate px-1 font-medium">
                        {seg.booking.title}
                      </span>
                    </div>
                  ))}
                </div>

                {/* 状态标签 */}
                {block.unavailable && (
                  <span className="text-xs mr-3 text-gray-400 z-10">不可用</span>
                )}
                {block.isFullyBooked && !block.unavailable && (
                  <span className="text-xs mr-3 text-red-400 z-10">已占满</span>
                )}
                {block.isPartiallyBooked && (
                  <span className="text-xs mr-3 text-yellow-400 z-10">部分占用</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Booking Form */}
      {showBookingForm && selectedSlot && (
        <BookingForm
          selectedDate={selectedDate}
          selectedSlot={selectedSlot}
          existingBookings={bookings}
          user={user!}
          onClose={() => setShowBookingForm(false)}
          onSubmit={handleCreateBooking}
        />
      )}
    </div>
  );
};

// 自定义深色下拉组件（替代原生 select，原生下拉列表无法控制深色样式）
const DarkSelect = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-3 rounded-xl text-white text-left flex items-center justify-between border border-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-500/60 transition-all"
        style={{ background: 'rgba(255,255,255,0.06)' }}
      >
        <span>{value}</span>
        <svg className={`w-4 h-4 text-white/40 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div
          className="absolute z-[100] left-0 right-0 mt-1 rounded-xl overflow-hidden shadow-2xl border border-white/10"
          style={{ background: 'rgba(10,20,50,0.98)', maxHeight: '220px', overflowY: 'auto' }}
        >
          {options.map(opt => (
            <button
              key={opt}
              type="button"
              onClick={() => { onChange(opt); setOpen(false); }}
              className={`w-full px-4 py-2 text-left text-sm transition-colors ${
                opt === value
                  ? 'text-emerald-200 font-semibold'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              style={opt === value ? { background: 'rgba(59,130,246,0.15)' } : {}}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// 预约表单组件
const BookingForm = ({ selectedDate, selectedSlot, existingBookings, user, onClose, onSubmit }: any) => {
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState(selectedSlot.start);
  const [endTime, setEndTime] = useState(selectedSlot.end);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const timeOptions = generateTimeOptions();
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const duration = calculateDuration(`${dateStr}T${startTime}:00`, `${dateStr}T${endTime}:00`);
  const requiresApproval = needsApproval(`${dateStr}T${startTime}:00`, `${dateStr}T${endTime}:00`);

  // 实时冲突检测
  const getConflict = (): string | null => {
    if (duration <= 0) return '结束时间必须晚于开始时间';
    if (isTimeSlotUnavailable(selectedDate, startTime, endTime)) return '该时段为会议室不可用时间';

    const reqStart = timeToMinutes(startTime);
    const reqEnd = timeToMinutes(endTime);

    for (const b of existingBookings) {
      if (b.status === 'rejected' || b.status === 'cancelled') continue;
      const bStart = timeToMinutes(format(new Date(b.startTime), 'HH:mm'));
      const bEnd = timeToMinutes(format(new Date(b.endTime), 'HH:mm'));
      if (reqStart < bEnd && reqEnd > bStart) {
        return `与"${b.title}"（${format(new Date(b.startTime), 'HH:mm')}-${format(new Date(b.endTime), 'HH:mm')}）时间冲突`;
      }
    }

    // 检查是否与自己已有的预约重复（相同用户相同时段）
    const sameUserSameTime = existingBookings.find((b: Booking) => {
      if (b.status === 'rejected' || b.status === 'cancelled') return false;
      if (b.userEmail !== user.email) return false;
      const bStart = timeToMinutes(format(new Date(b.startTime), 'HH:mm'));
      const bEnd = timeToMinutes(format(new Date(b.endTime), 'HH:mm'));
      return reqStart < bEnd && reqEnd > bStart;
    });
    if (sameUserSameTime) return '您在该时段已有预约，请勿重复预约';

    return null;
  };

  const conflict = getConflict();

  const handleSubmit = async () => {
    if (!title.trim()) { setError('请输入会议主题'); return; }
    if (conflict) { setError(conflict); return; }
    setError('');

    // 转换为 UTC，保证演示数据在不同时区下仍可正确还原。
    const bookingData = {
      roomId: 'orion',
      roomName: 'Orion 协作空间',
      userId: user.$id,
      userName: user.name,
      userEmail: user.email,
      title: title.trim(),
      startTime: toUTCISOString(dateStr, startTime),
      endTime: toUTCISOString(dateStr, endTime),
      duration,
      status: requiresApproval ? 'pending' : 'confirmed',
      needsApproval: requiresApproval,
    };

    setLoading(true);
    await onSubmit(bookingData);
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
      <div className="glass-strong rounded-2xl p-6 max-w-md w-full">
        <div className="h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent -mx-6 mb-5" />
        <h4 className="text-xl font-bold text-white mb-4">创建预约</h4>

        <div className="space-y-4">
          <div>
            <label className="block text-emerald-100 text-sm mb-2">会议主题 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 glass rounded-xl text-white placeholder-white/30 focus:outline-none focus:ring-1 focus:ring-emerald-500/60 border border-white/10"
              placeholder="请输入会议主题"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-emerald-100 text-sm mb-2">开始时间</label>
              <DarkSelect value={startTime} onChange={setStartTime} options={timeOptions} />
            </div>
            <div>
              <label className="block text-emerald-100 text-sm mb-2">结束时间</label>
              <DarkSelect value={endTime} onChange={setEndTime} options={timeOptions} />
            </div>
          </div>

          {/* 冲突提示 */}
          {conflict && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-300 text-sm">⚠️ {conflict}</p>
            </div>
          )}

          {/* 审批提示 */}
          {requiresApproval && !conflict && (
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <p className="text-yellow-300 text-sm">⚠️ 预约时长超过2小时，需要管理员审批</p>
            </div>
          )}

          {/* 表单错误 */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-3 glass hover:bg-white/10 text-white/70 hover:text-white rounded-xl transition-all"
              disabled={loading}
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg transition-all shadow-lg shadow-emerald-500/50 disabled:opacity-50"
              disabled={loading || !!conflict}
            >
              {loading ? '创建中...' : requiresApproval ? '提交审批' : '确认预约'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
