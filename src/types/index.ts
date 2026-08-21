// 用户类型
export type User = {
  $id: string;
  name: string;
  email: string;
};

// 预约记录类型
export type Booking = {
  $id?: string;
  roomId: string;
  roomName: string;
  userId: string;
  userName: string;
  userEmail: string;
  title: string;
  description?: string;
  startTime: string; // ISO 8601 格式
  endTime: string;   // ISO 8601 格式
  duration: number;  // 分钟数
  status: 'pending' | 'approved' | 'rejected' | 'confirmed' | 'cancelled';
  needsApproval: boolean; // 是否需要审批（>2小时）
  approvalId?: string;
  createdAt?: string;
  updatedAt?: string;
};

// 审批记录类型
export type Approval = {
  $id?: string;
  bookingId: string;
  userId: string;
  userName: string;
  userEmail: string;
  title: string;
  startTime: string;
  endTime: string;
  duration: number;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewerId?: string;
  reviewerName?: string;
  reviewerEmail?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt?: string;
};

// 会议室配置
export type RoomConfig = {
  id: string;
  name: string;
  unavailableSlots: UnavailableSlot[];
  allowBookingDays: number; // 允许提前预约的天数（每月最后一天开放下月）
};

// 不可用时间段
export type UnavailableSlot = {
  dayOfWeek: number; // 0-6，0为周日
  startTime: string; // HH:mm 格式
  endTime: string;   // HH:mm 格式
};

// 时间槽类型（用于日历展示）
export type TimeSlot = {
  start: Date;
  end: Date;
  status: 'available' | 'booked' | 'unavailable';
  booking?: Booking;
};
