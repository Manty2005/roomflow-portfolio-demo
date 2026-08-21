type DemoDocument = Record<string, unknown> & { $id: string; $createdAt?: string };
type QueryRule =
  | { type: 'equal'; field: string; value: unknown }
  | { type: 'orderDesc'; field: string }
  | { type: 'limit'; value: number }
  | { type: 'offset'; value: number };

const STORAGE_KEY = 'roomflow-demo-database-v2';

const isoAt = (daysFromToday: number, time: string) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const [hours, minutes] = time.split(':').map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
};

const createSeed = () => {
  const bookings: DemoDocument[] = [
    {
      $id: 'booking-design-sync', roomId: 'orion', roomName: 'Orion 协作空间',
      userId: 'demo-user', userName: '陈一诺', userEmail: 'employee@roomflow.demo',
      title: '产品设计同步会', description: '确认移动端预约流程与交互细节',
      startTime: isoAt(1, '10:00'), endTime: isoAt(1, '11:00'), duration: 60,
      status: 'confirmed', needsApproval: false, $createdAt: isoAt(-1, '14:20'),
    },
    {
      $id: 'booking-quarterly', roomId: 'orion', roomName: 'Orion 协作空间',
      userId: 'demo-user', userName: '陈一诺', userEmail: 'employee@roomflow.demo',
      title: '季度项目复盘', description: '跨团队复盘与下一阶段规划',
      startTime: isoAt(3, '14:00'), endTime: isoAt(3, '17:00'), duration: 180,
      status: 'pending', needsApproval: true, approvalId: 'approval-quarterly', $createdAt: isoAt(-1, '16:10'),
    },
    {
      $id: 'booking-interview', roomId: 'orion', roomName: 'Orion 协作空间',
      userId: 'demo-teammate', userName: '周明远', userEmail: 'teammate@roomflow.demo',
      title: '候选人面试', description: '业务二面',
      startTime: isoAt(2, '15:30'), endTime: isoAt(2, '16:30'), duration: 60,
      status: 'confirmed', needsApproval: false, $createdAt: isoAt(-2, '09:30'),
    },
    {
      $id: 'booking-retro', roomId: 'orion', roomName: 'Orion 协作空间',
      userId: 'demo-user', userName: '陈一诺', userEmail: 'employee@roomflow.demo',
      title: '迭代复盘', description: '已完成的历史预约示例',
      startTime: isoAt(-4, '11:00'), endTime: isoAt(-4, '12:00'), duration: 60,
      status: 'confirmed', needsApproval: false, $createdAt: isoAt(-8, '10:00'),
    },
  ];

  const approvals: DemoDocument[] = [
    {
      $id: 'approval-quarterly', bookingId: 'booking-quarterly',
      userId: 'demo-user', userName: '陈一诺', userEmail: 'employee@roomflow.demo',
      title: '季度项目复盘', startTime: isoAt(3, '14:00'), endTime: isoAt(3, '17:00'),
      duration: 180, reason: '需要完整时间完成多团队复盘与行动项确认', status: 'pending',
      $createdAt: isoAt(-1, '16:10'),
    },
    {
      $id: 'approval-workshop', bookingId: 'booking-workshop',
      userId: 'demo-teammate', userName: '周明远', userEmail: 'teammate@roomflow.demo',
      title: '用户研究工作坊', startTime: isoAt(-6, '09:00'), endTime: isoAt(-6, '12:00'),
      duration: 180, reason: '需要连续完成访谈材料整理与共创', status: 'approved',
      reviewerId: 'demo-admin', reviewerName: '林知夏', reviewerEmail: 'admin@roomflow.demo',
      reviewNote: '已确认当日无冲突，请按时结束。', reviewedAt: isoAt(-8, '17:30'),
      $createdAt: isoAt(-9, '10:20'),
    },
  ];

  return { bookings, approvals };
};

const readStore = (): Record<string, DemoDocument[]> => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) return JSON.parse(raw);
  const seed = createSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
};

const writeStore = (store: Record<string, DemoDocument[]>) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
};

export const Query = {
  equal: (field: string, value: unknown): QueryRule => ({ type: 'equal', field, value }),
  orderDesc: (field: string): QueryRule => ({ type: 'orderDesc', field }),
  limit: (value: number): QueryRule => ({ type: 'limit', value }),
  offset: (value: number): QueryRule => ({ type: 'offset', value }),
};

export const ID = {
  unique: () => `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
};

export const databases = {
  async listDocuments(_databaseId: string, collectionId: string, rules: QueryRule[] = []) {
    let documents = [...(readStore()[collectionId] ?? [])];
    for (const rule of rules) {
      if (rule.type === 'equal') documents = documents.filter(item => item[rule.field] === rule.value);
      if (rule.type === 'orderDesc') documents.sort((a, b) => String(b[rule.field] ?? '').localeCompare(String(a[rule.field] ?? '')));
    }
    const total = documents.length;
    const offset = rules.find(rule => rule.type === 'offset')?.value ?? 0;
    const limit = rules.find(rule => rule.type === 'limit')?.value ?? documents.length;
    return { documents: documents.slice(offset, offset + limit), total };
  },

  async createDocument(_databaseId: string, collectionId: string, documentId: string, data: Record<string, unknown>) {
    const store = readStore();
    const document = { ...data, $id: documentId, $createdAt: new Date().toISOString() } as DemoDocument;
    store[collectionId] = [...(store[collectionId] ?? []), document];
    writeStore(store);
    return document;
  },

  async updateDocument(_databaseId: string, collectionId: string, documentId: string, data: Record<string, unknown>) {
    const store = readStore();
    store[collectionId] = (store[collectionId] ?? []).map(document =>
      document.$id === documentId ? { ...document, ...data, $updatedAt: new Date().toISOString() } : document
    );
    writeStore(store);
    return store[collectionId].find(document => document.$id === documentId);
  },

  async deleteDocument(_databaseId: string, collectionId: string, documentId: string) {
    const store = readStore();
    store[collectionId] = (store[collectionId] ?? []).filter(document => document.$id !== documentId);
    writeStore(store);
  },
};

export const resetDemoData = () => localStorage.removeItem(STORAGE_KEY);
