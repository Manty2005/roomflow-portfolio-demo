import { useState, useEffect } from 'react';
import { format, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, isToday } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { databases, Query } from '../lib/demoStore';
import { TimeSlotModal } from './TimeSlotModal';
import { ENV } from '../config/env';

export const BookingTab = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showTimeSlot, setShowTimeSlot] = useState(false);
  const [bookedDates, setBookedDates] = useState<Date[]>([]);

  const databaseId = ENV.DATABASE_ID;
  const bookingsCollectionId = ENV.BOOKINGS_COLLECTION_ID;

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const startDayOfWeek = monthStart.getDay();
  const emptyDays = Array(startDayOfWeek).fill(null);

  useEffect(() => {
    fetchAllBookings();
  }, [currentMonth]); // 切换月份时重新拉取

  const fetchAllBookings = async () => {
    try {
      let allDocs: any[] = [];
      let offset = 0;
      const pageSize = 100;

      // 分页拉取全部数据，避免 Appwrite 默认 25 条限制
      while (true) {
        const response = await databases.listDocuments(
          databaseId,
          bookingsCollectionId,
          [
            Query.limit(pageSize),
            Query.offset(offset),
          ]
        );
        allDocs = allDocs.concat(response.documents);
        if (allDocs.length >= response.total || response.documents.length < pageSize) break;
        offset += pageSize;
      }

      // 仅统计非取消状态的有效预约
      const validDocs = allDocs.filter((doc: any) => doc.status !== 'cancelled');
      const dates = validDocs.map((doc: any) => {
        const date = new Date(doc.startTime);
        date.setHours(0, 0, 0, 0);
        return date;
      });
      const uniqueDates = dates.filter((date, index, self) =>
        index === self.findIndex(d => d.getTime() === date.getTime())
      );
      setBookedDates(uniqueDates);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
    }
  };

  const isBooked = (date: Date) =>
    bookedDates.some(d => isSameDay(date, d));

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setShowTimeSlot(true);
  };

  return (
    <div className="space-y-4">
      {/* 紧凑会议室信息条 */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />
        <div className="px-5 py-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm">
          <span className="font-semibold text-white flex items-center gap-2">
            <span className="text-amber-400">📍</span>Orion 协作空间
          </span>
          <span className="flex items-center gap-1.5 text-white/50 text-xs">
            <span className="text-yellow-400">⚠️</span>
            预约超过 2 小时需审批
          </span>
          <span className="flex items-center gap-1.5 text-white/50 text-xs">
            <span className="text-amber-400">📅</span>
            每月最后一天开放下个月的预约
          </span>
          <span className="ml-auto text-white/30 text-xs">8 人 · 电视投屏 · 视频会议</span>
        </div>
      </div>

      {/* 日历卡片 */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />
        <div className="p-5">
          {/* Month 导航 */}
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
              className="p-2 rounded-xl glass hover:bg-white/10 text-white/50 hover:text-white transition-all">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-lg font-bold text-white">
              {format(currentMonth, 'yyyy年 MM月', { locale: zhCN })}
            </h2>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 rounded-xl glass hover:bg-white/10 text-white/50 hover:text-white transition-all">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* 周头 */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {weekDays.map(d => (
              <div key={d} className="text-center text-xs font-medium text-white/30 py-1">{d}</div>
            ))}
          </div>

          {/* 日期格子 */}
          <div className="grid grid-cols-7 gap-1">
            {emptyDays.map((_, i) => <div key={`e-${i}`} className="aspect-square" />)}
            {days.map(day => {
              const isSelected = isSameDay(day, selectedDate);
              const isTodayDate = isToday(day);
              const hasBooking = isBooked(day);
              const inMonth = isSameMonth(day, currentMonth);

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => handleDateClick(day)}
                  disabled={!inMonth}
                  className={`
                    aspect-square rounded-xl text-sm font-medium transition-all relative flex items-center justify-center
                    ${!inMonth ? 'text-white/15 cursor-not-allowed' : 'hover:scale-105'}
                    ${isSelected
                      ? 'text-white'
                      : isTodayDate
                      ? 'text-emerald-200'
                      : inMonth
                      ? 'text-white/70 hover:text-white'
                      : ''
                    }
                  `}
                  style={
                    isSelected
                      ? { background: 'linear-gradient(135deg, #047857, #d97706)', boxShadow: '0 4px 16px rgba(4,120,87,0.5)' }
                      : isTodayDate && !isSelected
                      ? { background: 'rgba(37,99,235,0.2)', border: '1px solid rgba(59,130,246,0.4)' }
                      : {}
                  }
                >
                  {format(day, 'd')}
                  {hasBooking && !isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                      style={{ background: '#f59e0b' }} />
                  )}
                  {hasBooking && isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/80" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 图例 */}
          <div className="flex items-center justify-center gap-5 mt-4 pt-4 border-t border-white/8 text-xs text-white/40">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: 'linear-gradient(135deg, #047857, #d97706)' }} />
              已选
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-md" style={{ background: 'rgba(37,99,235,0.2)', border: '1px solid rgba(59,130,246,0.4)' }} />
              今天
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: '#f59e0b' }} />
              有预约
            </span>
          </div>
        </div>
      </div>

      {/* 时间槽弹窗 */}
      {showTimeSlot && (
        <TimeSlotModal
          selectedDate={selectedDate}
          onClose={() => setShowTimeSlot(false)}
          onRefresh={fetchAllBookings}
        />
      )}
    </div>
  );
};
