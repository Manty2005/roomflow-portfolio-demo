import type { RoomConfig } from '../types';

// Orion 协作空间配置
export const T2_506_CONFIG: RoomConfig = {
  id: 'orion',
  name: 'Orion 协作空间',
  unavailableSlots: [
    // 每周一下午 2:00-8:00 不可用
    {
      dayOfWeek: 1, // 周一
      startTime: '14:00',
      endTime: '20:00',
    },
    // 每周二上午 10:00-14:00 不可用
    {
      dayOfWeek: 2, // 周二
      startTime: '10:00',
      endTime: '14:00',
    },
  ],
  allowBookingDays: 30,
};

// 检查时间段是否在不可用时段内
export const isTimeSlotUnavailable = (
  date: Date,
  startTime: string,
  endTime: string
): boolean => {
  const dayOfWeek = date.getDay();
  const unavailableSlot = T2_506_CONFIG.unavailableSlots.find(
    (slot) => slot.dayOfWeek === dayOfWeek
  );

  if (!unavailableSlot) return false;

  const [slotStartHour, slotStartMin] = unavailableSlot.startTime.split(':').map(Number);
  const [slotEndHour, slotEndMin] = unavailableSlot.endTime.split(':').map(Number);
  const [reqStartHour, reqStartMin] = startTime.split(':').map(Number);
  const [reqEndHour, reqEndMin] = endTime.split(':').map(Number);

  const slotStart = slotStartHour * 60 + slotStartMin;
  const slotEnd = slotEndHour * 60 + slotEndMin;
  const reqStart = reqStartHour * 60 + reqStartMin;
  const reqEnd = reqEndHour * 60 + reqEndMin;

  return reqStart < slotEnd && reqEnd > slotStart;
};

// 检查是否可以预约指定日期
// 规则：不能预约过去；只有当月最后一天才开放下月预约
export const canBookDate = (targetDate: Date): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(targetDate);
  target.setHours(0, 0, 0, 0);

  // 不能预约过去（今天之前）
  if (target < today) return false;

  // 获取当月最后一天
  const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  lastDayOfMonth.setHours(0, 0, 0, 0);

  const isLastDayOfMonth = today.getTime() === lastDayOfMonth.getTime();

  if (isLastDayOfMonth) {
    // 今天是当月最后一天：可预约当月 + 下月的全部日期
    const endOfNextMonth = new Date(today.getFullYear(), today.getMonth() + 2, 0);
    endOfNextMonth.setHours(0, 0, 0, 0);
    return target <= endOfNextMonth;
  } else {
    // 平时：只能预约当月剩余日期
    const endOfCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    endOfCurrentMonth.setHours(0, 0, 0, 0);
    return target <= endOfCurrentMonth;
  }
};

// 判断日期是否是过去（今天之前）
export const isPastDate = (date: Date): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return target < today;
};

// 计算持续时间（分钟）
export const calculateDuration = (startTime: string, endTime: string): number => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  return Math.floor((end.getTime() - start.getTime()) / 60000);
};

// 检查是否需要审批（超过2小时）
export const needsApproval = (startTime: string, endTime: string): boolean => {
  const duration = calculateDuration(startTime, endTime);
  return duration > 120;
};

// 格式化日期时间
export const formatDateTime = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// 格式化时间
export const formatTime = (dateTimeStr: string): string => {
  const date = new Date(dateTimeStr);
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

// 格式化持续时间
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}分钟`;
  if (mins === 0) return `${hours}小时`;
  return `${hours}小时${mins}分钟`;
};

// 生成时间选项（以15分钟为间隔）
export const generateTimeOptions = (): string[] => {
  const options: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 15) {
      const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      options.push(timeStr);
    }
  }
  return options;
};

// 将 HH:mm 转换为分钟数
export const timeToMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
