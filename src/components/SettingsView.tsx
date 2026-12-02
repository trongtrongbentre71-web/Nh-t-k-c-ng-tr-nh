import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  Download,
  LogIn,
  LogOut,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { CompanySettings, UserRole } from '../types/construction';
import { ROLE_LABELS } from '../utils/constructionRules';

interface HealthStatus {
  serverStorage: boolean;
  firebaseConfigured: boolean;
  firebaseProjectId: string | null;
  geminiConfigured: boolean;
  geminiModel: string;
  vietnamesePdfFonts: boolean;
}

interface SettingsViewProps {
  settings: CompanySettings;
  health: HealthStatus | null;
  firestoreStatus: { connected: boolean; message: string };
  isDemoMode: boolean;
  authUser: { uid: string; email: string | null; displayName: string | null } | null;
  currentRole: UserRole;
  onChangeDemoRole: (role: UserRole) => void;
  onSaveSettings: (next: CompanySettings) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onExportBackupJson: () => void;
  onRestoreBackupJson: (file: File) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  health,
  firestoreStatus,
  isDemoMode,
  authUser,
  currentRole,
  onChangeDemoRole,
  onSaveSettings,
  onSignInGoogle,
  onSignOut,
  onExportBackupJson,
  onRestoreBackupJson,
}) => {
  const [appName, setAppName] = useState(settings.appName);
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [reminderTime, setReminderTime] = useState(settings.reminderTime || '17:30');
  const [reminderEnabled, setReminderEnabled] = useState(settings.reminderEnabled);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setNotice('Vui lòng chọn ảnh logo nhỏ hơn 300KB để tải nhanh trên điện thoại.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await onSaveSettings({
        ...settings,
        appName: appName.trim() || 'BIC Construction Hub',
        companyName: companyName.trim() || 'BIC Construction',
        logoUrl,
        reminderTime,
        reminderEnabled,
      });
      setNotice('Đã lưu cài đặt thương hiệu và nhắc việc.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cài đặt hệ thống & Thương hiệu</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Đổi tên ứng dụng, thay logo doanh nghiệp, kiểm tra kết nối Firebase/AI và sao lưu dữ liệu.
        </p>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{notice}</span>
        </div>
      )}

      {/* Account & Mode Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Tài khoản & Chế độ dữ liệu</h2>
            {authUser ? (
              <p className="text-sm text-slate-700">
                Đang đăng nhập dữ liệu thật: <strong>{authUser.displayName || authUser.email}</strong> ({authUser.email})
              </p>
            ) : (
              <p className="text-sm text-amber-800">
                Đang ở <strong>Chế độ Demo minh họa</strong> (tách riêng hoàn toàn khỏi dữ liệu thật). Đăng nhập Google để lưu dữ liệu lâu dài trên Firestore giữa máy tính và điện thoại.
              </p>
            )}
          </div>

          {authUser ? (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68]"
            >
              <LogIn className="w-4 h-4" />
              Đăng nhập Google (Lưu dữ liệu thật)
            </button>
          )}
        </div>

        {/* Role simulator strictly for Demo Mode verification */}
        {isDemoMode && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-900">Kiểm thử phân quyền trong Chế độ Demo</p>
                <p>Chuyển thử sang vai trò "Người chỉ xem" hoặc "Kỹ sư" để kiểm chứng giới hạn nút sửa/duyệt.</p>
              </div>
            </div>
            <select
              aria-label="Chọn vai trò kiểm thử Demo"
              value={currentRole}
              onChange={(e) => onChangeDemoRole(e.target.value as UserRole)}
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Brand Rename & Logo Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Tên ứng dụng, Logo & Nhắc việc cuối ngày</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-appname" className="block text-xs font-semibold text-slate-700 mb-1">
              Tên ứng dụng hiển thị
            </label>
            <input
              id="set-appname"
              type="text"
              required
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label htmlFor="set-company" className="block text-xs font-semibold text-slate-700 mb-1">
              Tên doanh nghiệp (hiển thị trên tiêu đề PDF/DOCX)
            </label>
            <input
              id="set-company"
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-slate-700">Logo doanh nghiệp</span>
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Logo doanh nghiệp"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-400">
                  Mặc định
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Tải logo mới
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="text-xs text-slate-500 hover:text-red-600"
                >
                  Dùng logo mặc định
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Bell className="w-4 h-4 text-[#0F294A]" />
            Nhắc việc lập nhật ký & tải ảnh cuối ngày (Asia/Ho_Chi_Minh)
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
              />
              Bật nhắc cuối ngày lúc:
            </label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Ghi chú kỹ thuật: Thông báo trên trình duyệt hoạt động khi ứng dụng đang mở; nếu cần gửi nhắc tự động ngay cả khi đóng ứng dụng, cần kích hoạt tác vụ định kỳ phía máy chủ (Cloud Scheduler / FCM).
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68]"
          >
            {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
          </button>
        </div>
      </form>

      {/* Infrastructure Status */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#0F294A]" />
          <h2 className="text-base font-bold text-slate-900">Trạng thái dịch vụ lưu trữ & AI</h2>
        </div>
        <dl className="divide-y divide-slate-100 text-xs">
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <dt className="text-slate-600">Firebase Authentication & Firestore</dt>
            <dd className={`font-semibold ${firestoreStatus.connected ? 'text-emerald-700' : 'text-amber-700'}`}>
              {firestoreStatus.connected ? 'Đã kết nối' : 'Chưa kết nối'} — {firestoreStatus.message}
            </dd>
          </div>
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <dt className="text-slate-600">Kho lưu trữ tệp phía máy chủ (/api/files)</dt>
            <dd className="font-semibold text-emerald-700">
              {health?.serverStorage ? 'Đang hoạt động (giữ nguyên tệp gốc + bản sao chú thích)' : 'Đang kiểm tra...'}
            </dd>
          </div>
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <dt className="text-slate-600">Gemini Multimodal AI (phía máy chủ)</dt>
            <dd className={`font-semibold ${health?.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
              {health?.geminiConfigured
                ? `Đã kết nối (${health.geminiModel})`
                : 'Chưa kết nối — hãy cấu hình GEMINI_API_KEY trong Settings > Secrets của AI Studio'}
            </dd>
          </div>
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <dt className="text-slate-600">Bộ font Unicode tiếng Việt xuất PDF A4</dt>
            <dd className="font-semibold text-emerald-700">
              {health?.vietnamesePdfFonts ? 'Đã sẵn sàng (DejaVuSans Unicode)' : 'Đang kiểm tra...'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Backup & Restore */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Sao lưu & Khôi phục dữ liệu dự án</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Tải toàn bộ dữ liệu dự án hiện tại ra tệp JSON để lưu dự phòng hoặc khôi phục lại khi cần.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportBackupJson}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Tải bản sao lưu JSON
          </button>
          <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Khôi phục JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  await onRestoreBackupJson(f);
                  setNotice(`Đã khôi phục dữ liệu từ "${f.name}".`);
                }
              }}
            />
          </label>
        </div>
      </section>
    </div>
  );
};
