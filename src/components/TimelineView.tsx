import { format } from 'date-fns';
import type { Booking } from '../types';
import { formatTime } from '../utils/roomConfig';

interface TimelineViewProps {
  selectedDate: Date;
  bookings: Booking[];
  unavailableSlots: { startTime: string; endTime: string }[];
}

export const TimelineView = ({ selectedDate, bookings, unavailableSlots }: TimelineViewProps) => {
  // 生成 00:00 到 24:00 的小时刻度
  const hours = Array.from({ length: 24 }, (_, i) => i);

  // 将时间字符串（HH:mm）转换为像素位置
  const timeToPosition = (time: string): number => {
    const [hours, minutes] = time.split(':').map(Number);
    return (hours * 60 + minutes) * (100 / 1440); // 1440 = 24 * 60 分钟
  };

  // 检查当前时间是否在不可用时段内
  const isTimeUnavailable = (hour: number): boolean => {
    return unavailableSlots.some(slot => {
      const [startHour, startMin] = slot.startTime.split(':').map(Number);
      const [endHour, endMin] = slot.endTime.split(':').map(Number);
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;
      const currentMinutes = hour * 60;
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    });
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6 border border-gray-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-900">
          {format(selectedDate, 'yyyy年MM月dd日')} - 时间轴
        </h2>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-500 rounded"></div>
            <span className="text-sm text-gray-600">空闲</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-red-500 rounded"></div>
            <span className="text-sm text-gray-600">已占用</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-gray-300 rounded"></div>
            <span className="text-sm text-gray-600">不可用</span>
          </div>
        </div>
      </div>

      <div className="relative">
        {/* 时间轴背景 */}
        <div className="relative h-96 border border-gray-200 rounded-lg overflow-hidden">
          {/* 小时刻度线和时间标签 */}
          {hours.map((hour) => {
            const isUnavailable = isTimeUnavailable(hour);
            return (
              <div
                key={hour}
                className="absolute left-0 right-0 border-t border-gray-200"
                style={{ top: `${(hour / 24) * 100}%` }}
              >
                {/* 时间标签 */}
                <div className="absolute -left-16 -top-2 text-sm text-gray-500 font-medium">
                  {String(hour).padStart(2, '0')}:00
                </div>
                
                {/* 不可用时段背景 */}
                {isUnavailable && (
                  <div
                    className="absolute left-0 right-0 bg-gray-100 opacity-50"
                    style={{
                      top: 0,
                      height: `${(1 / 24) * 100}%`,
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* 不可用时段标记 */}
          {unavailableSlots.map((slot, index) => {
            const top = timeToPosition(slot.startTime);
            const [startHour, startMin] = slot.startTime.split(':').map(Number);
            const [endHour, endMin] = slot.endTime.split(':').map(Number);
            const durationMinutes = (endHour * 60 + endMin) - (startHour * 60 + startMin);
            const height = (durationMinutes / 1440) * 100;

            return (
              <div
                key={`unavailable-${index}`}
                className="absolute left-0 right-0 bg-gray-300 opacity-40 pointer-events-none"
                style={{
                  top: `${top}%`,
                  height: `${height}%`,
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-sm font-medium text-gray-600">不可用时段</span>
                </div>
              </div>
            );
          })}

          {/* 预约记录 */}
          {bookings.map((booking) => {
            const startTime = new Date(booking.startTime);
            const startTimeStr = format(startTime, 'HH:mm');
            
            const top = timeToPosition(startTimeStr);
            const height = (booking.duration / 1440) * 100;

            const statusColors = {
              pending: 'bg-yellow-400 border-yellow-500',
              approved: 'bg-green-500 border-green-600',
              rejected: 'bg-red-400 border-red-500',
              confirmed: 'bg-emerald-500 border-emerald-600',
              cancelled: 'bg-gray-400 border-gray-500',
            } as Record<string, string>;

            return (
              <div
                key={booking.$id}
                className={`absolute left-0 right-0 border-2 rounded-lg cursor-pointer transition-all hover:shadow-lg ${statusColors[booking.status]}`}
                style={{
                  top: `${top}%`,
                  height: `${height}%`,
                  marginLeft: '4px',
                  marginRight: '4px',
                }}
                title={`${booking.title}\n${formatTime(booking.startTime)} - ${formatTime(booking.endTime)}\n${booking.userName}`}
              >
                <div className="p-2 text-white text-xs font-medium h-full overflow-hidden">
                  <div className="font-semibold truncate">{booking.title}</div>
                  <div className="opacity-90">{formatTime(booking.startTime)} - {formatTime(booking.endTime)}</div>
                  <div className="opacity-80 text-[10px]">{booking.userName}</div>
                  {booking.needsApproval && (
                    <div className="mt-1 inline-block bg-white bg-opacity-30 px-1 py-0.5 rounded text-[9px]">
                      需审批
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 当前时间线 */}
        {format(selectedDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') && (
          <div
            className="absolute left-0 right-0 border-t-2 border-red-500 pointer-events-none z-10"
            style={{
              top: `${timeToPosition(format(new Date(), 'HH:mm'))}%`,
            }}
          >
            <div className="absolute -left-2 -top-1 w-3 h-3 bg-red-500 rounded-full"></div>
            <div className="absolute right-2 -top-2 text-xs text-red-500 font-medium">
              当前时间
            </div>
          </div>
        )}
      </div>

      {/* 提示信息 */}
      <div className="mt-4 p-4 bg-emerald-50 rounded-lg">
        <p className="text-sm text-emerald-950">
          <span className="font-medium">提示：</span>
          点击空闲时段可以创建新预约。单次预约超过 2 小时需要管理员审批。
        </p>
      </div>
    </div>
  );
};
