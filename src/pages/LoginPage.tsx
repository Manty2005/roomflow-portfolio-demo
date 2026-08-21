import { useAuth } from '../contexts/AuthContext';

export const LoginPage = () => {
  const { login } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* 背景光晕 */}
      <div className="absolute top-[-20%] left-[10%] w-[60vw] h-[60vw] max-w-[600px] max-h-[600px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.20) 0%, transparent 70%)', filter: 'blur(40px)' }} />
      <div className="absolute bottom-[-10%] right-[5%] w-[40vw] h-[40vw] max-w-[400px] max-h-[400px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.15) 0%, transparent 70%)', filter: 'blur(30px)' }} />

      <div className="w-full max-w-sm relative z-10">
        {/* 主卡片 */}
        <div className="glass-strong rounded-3xl overflow-hidden">
          {/* 顶部彩条 */}
          <div className="h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
          
          <div className="px-8 py-10">
            {/* Logo */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-5"
                style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.8), rgba(14,165,233,0.8))', boxShadow: '0 8px 32px rgba(37,99,235,0.4)' }}>
                <span className="text-4xl">📅</span>
              </div>
              <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">RoomFlow</h1>
              <p className="text-sm text-emerald-200/80">会议空间预约与审批 Demo</p>
            </div>

            {/* 登录按钮 */}
            <button
              onClick={() => login('employee')}
              className="w-full font-semibold py-4 px-6 rounded-2xl transition-all text-white mb-4 flex items-center justify-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #047857, #d97706)',
                boxShadow: '0 8px 24px rgba(4,120,87,0.5)',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 12px 32px rgba(4,120,87,0.7)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 8px 24px rgba(4,120,87,0.5)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)'; }}
            >
              <span>👤</span>
              <span>以普通用户体验</span>
            </button>
            <button
              onClick={() => login('admin')}
              className="w-full font-semibold py-3 px-6 rounded-2xl transition-all text-emerald-100 glass hover:bg-white/10 flex items-center justify-center gap-2 mb-4"
            >
              <span>🛡️</span>
              <span>以管理员体验</span>
            </button>

            <p className="text-center text-xs text-white/40 mb-6">无需账号，演示数据仅保存在当前浏览器</p>

            {/* 分隔线 */}
            <div className="h-px bg-white/8 mb-6" />

            {/* 预约规则 */}
            <div>
              <h3 className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span>📋</span> 预约规则
              </h3>
              <ul className="space-y-3">
                {[
                  '每月最后一天开放下个月的预约，其余时间仅可预约当月',
                  '预约时长超过 2 小时（不含 2 小时）需管理员审批，审批通过后方可使用',
                  '周一 14:00–20:00 / 周二 10:00–14:00 为不可预约时段',
                  '管理员可完成审批并查看流程留痕',
                ].map((rule, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs text-white/60">
                    <span className="shrink-0 mt-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold"
                      style={{ background: 'rgba(245,158,11,0.22)', color: '#fde68a' }}
                    >{i + 1}</span>
                    {rule}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="h-px bg-gradient-to-r from-transparent via-white/8 to-transparent" />
          <div className="px-8 py-3 text-center text-xs text-white/30">
            Portfolio Demo · React + TypeScript
          </div>
        </div>
      </div>
    </div>
  );
};
