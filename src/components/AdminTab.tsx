import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { databases, Query } from '../lib/demoStore';
import type { Approval } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { formatDuration } from '../utils/roomConfig';
import { ENV } from '../config/env';

export const AdminTab = () => {
  const { user } = useAuth();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const databaseId = ENV.DATABASE_ID;
  const approvalsCollectionId = ENV.APPROVALS_COLLECTION_ID;
  const bookingsCollectionId = ENV.BOOKINGS_COLLECTION_ID;

  useEffect(() => {
    fetchApprovals();
  }, []);

  const fetchApprovals = async () => {
    try {
      setLoading(true);
      const response = await databases.listDocuments(
        databaseId,
        approvalsCollectionId,
        [
          Query.orderDesc('$createdAt'),
          Query.limit(100)
        ]
      );
      setApprovals(response.documents as unknown as Approval[]);
    } catch (error) {
      console.error('Failed to fetch approvals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (approval: Approval, approved: boolean) => {
    if (!user) return;

    const action = approved ? '批准' : '拒绝';
    const reviewNote = prompt(`请输入${action}理由（可选）：`);
    if (reviewNote === null) return;

    try {
      setProcessingId(approval.$id!);

      // 更新审批记录
      await databases.updateDocument(
        databaseId,
        approvalsCollectionId,
        approval.$id!,
        {
          status: approved ? 'approved' : 'rejected',
          reviewerId: user.$id,
          reviewerName: user.name,
          reviewerEmail: user.email,
          reviewNote: reviewNote || undefined,
          reviewedAt: new Date().toISOString(),
        }
      );

      // 更新预约状态
      await databases.updateDocument(
        databaseId,
        bookingsCollectionId,
        approval.bookingId,
        {
          status: approved ? 'approved' : 'rejected',
        }
      );

      // 更新本地状态
      setApprovals(approvals.map(a =>
        a.$id === approval.$id
          ? {
              ...a,
              status: approved ? 'approved' : 'rejected',
              reviewerId: user.$id,
              reviewerName: user.name,
              reviewerEmail: user.email,
              reviewNote: reviewNote || undefined,
              reviewedAt: new Date().toISOString(),
            }
          : a
      ));

      alert(`已${action}该预约申请`);
    } catch {
      alert(`${action}失败`);
    } finally {
      setProcessingId(null);
    }
  };

  const filteredApprovals = approvals.filter(approval => {
    if (filter === 'pending') {
      return approval.status === 'pending';
    }
    return true;
  });

  const pendingCount = approvals.filter(a => a.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Stats Card */}
      <div className="glass-card rounded-2xl p-6">
        <div className="h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent -mx-6 -mt-6 mb-6" />
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white mb-1">审批管理</h2>
            <p className="text-emerald-200/60 text-sm">及时处理预约审批，保障会议室高效使用</p>
          </div>
          {pendingCount > 0 && (
            <div className="text-center px-5 py-3 rounded-2xl" style={{background:'rgba(239,68,68,0.12)',border:'1px solid rgba(239,68,68,0.25)'}}>
              <div className="text-4xl font-bold text-red-400">{pendingCount}</div>
              <div className="text-red-300/70 text-sm">待处理</div>
            </div>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-3">
        <button
          onClick={() => setFilter('pending')}
          className={`px-6 py-3 rounded-xl font-medium transition-all relative ${
            filter === 'pending'
              ? 'text-white'
              : 'glass text-emerald-200 hover:text-white'
          }`}
          style={filter === 'pending' ? {background:'linear-gradient(135deg,#047857,#d97706)',boxShadow:'0 4px 16px rgba(4,120,87,0.4)'} : {}}
        >
          待审批
          {pendingCount > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setFilter('all')}
          className={`px-6 py-3 rounded-xl font-medium transition-all ${
            filter === 'all'
              ? 'text-white'
              : 'glass text-emerald-200 hover:text-white'
          }`}
          style={filter === 'all' ? {background:'linear-gradient(135deg,#047857,#d97706)',boxShadow:'0 4px 16px rgba(4,120,87,0.4)'} : {}}
        >
          全部记录
        </button>
      </div>

      {/* Approvals List */}
      {loading ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-emerald-200">加载中...</p>
        </div>
      ) : filteredApprovals.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-amber-400/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-emerald-200">
            {filter === 'pending' ? '暂无待审批的预约' : '暂无审批记录'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredApprovals.map((approval) => {
            const isProcessing = processingId === approval.$id;
            const isPending = approval.status === 'pending';
            const statusColors = {
              pending: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50',
              approved: 'bg-green-500/20 text-green-300 border-green-500/50',
              rejected: 'bg-red-500/20 text-red-300 border-red-500/50',
            };
            const statusLabels = {
              pending: '待审批',
              approved: '已批准',
              rejected: '已拒绝',
            };

            return (
              <div
                key={approval.$id}
                className="glass-card rounded-2xl p-6 hover:brightness-110 transition-all"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-white mb-2">{approval.title}</h3>
                    <div className="flex items-center gap-2 text-sm text-emerald-100">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <span>{approval.userName}</span>
                      <span className="text-amber-400/50">•</span>
                      <span>{approval.userEmail}</span>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-xs font-medium border ${statusColors[approval.status]}`}>
                    {statusLabels[approval.status]}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
                  <div className="flex items-center gap-2 text-emerald-100">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {format(new Date(approval.startTime), 'yyyy-MM-dd')}
                  </div>
                  <div className="flex items-center gap-2 text-emerald-100">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {format(new Date(approval.startTime), 'HH:mm')} - {format(new Date(approval.endTime), 'HH:mm')}
                  </div>
                  <div className="flex items-center gap-2 text-orange-300 font-medium">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    {formatDuration(approval.duration)}
                  </div>
                </div>

                {approval.reason && (
                  <div className="mb-4 p-3 rounded-xl glass border border-emerald-500/20">
                    <p className="text-sm font-medium text-emerald-200 mb-1">申请理由：</p>
                    <p className="text-sm text-emerald-100">{approval.reason}</p>
                  </div>
                )}

                {approval.reviewNote && (
                  <div className="mb-4 p-3 rounded-xl glass">
                    <p className="text-sm font-medium text-white mb-1">审批意见：</p>
                    <p className="text-sm text-emerald-100">{approval.reviewNote}</p>
                    <p className="text-xs text-amber-400/70 mt-2">
                      审批人：{approval.reviewerName} • {format(new Date(approval.reviewedAt!), 'yyyy-MM-dd HH:mm')}
                    </p>
                  </div>
                )}

                {isPending && (
                  <div className="pt-4 border-t border-emerald-500/20 flex gap-3">
                    <button
                      onClick={() => handleApprove(approval, true)}
                      disabled={isProcessing}
                      className="flex-1 px-4 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-medium rounded-lg transition-all shadow-lg shadow-green-500/30 disabled:opacity-50"
                    >
                      {isProcessing ? '处理中...' : '✓ 批准'}
                    </button>
                    <button
                      onClick={() => handleApprove(approval, false)}
                      disabled={isProcessing}
                      className="flex-1 px-4 py-3 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-medium rounded-lg transition-all shadow-lg shadow-red-500/30 disabled:opacity-50"
                    >
                      {isProcessing ? '处理中...' : '✗ 拒绝'}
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
