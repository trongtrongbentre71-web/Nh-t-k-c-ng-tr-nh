import React from 'react';
import { Building2, HardHat, Lock, LogIn, PlayCircle, ShieldCheck, Layers, CheckCircle2 } from 'lucide-react';
import type { CompanySettings } from '../types/construction';

interface CdeLoginGateProps {
  settings: CompanySettings;
  authLoading: boolean;
  authError: string;
  onSignInGoogle: () => void;
  onEnterDemo: () => void;
}

export const CdeLoginGate: React.FC<CdeLoginGateProps> = ({
  settings,
  authLoading,
  authError,
  onSignInGoogle,
  onEnterDemo,
}) => {
  return (
    <div className="min-h-screen bg-stone-100 text-slate-900 flex flex-col justify-center px-4 py-10">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Left brand & CDE explanation */}
        <div className="lg:col-span-6 bg-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.appName}
                  className="w-11 h-11 rounded-lg object-cover bg-white p-1"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                  <HardHat className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <h1 className="text-lg font-bold tracking-tight leading-tight">{settings.appName}</h1>
                <p className="text-xs text-slate-300 mt-0.5">Môi trường Dữ liệu Chung (CDE) — ISO 19650</p>
              </div>
            </div>

            <h2 className="text-2xl font-bold leading-snug tracking-tight">
              Quản lý thi công, hồ sơ & phê duyệt hiện trường tập trung theo dự án
            </h2>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Chỉ huy trưởng khởi tạo dự án và cấp quyền truy cập trực tiếp bằng <strong className="text-white">Email</strong> cho Kỹ sư, QA/QC, TVGS và Chủ đầu tư. Mỗi thành viên đăng nhập đúng Email được phân quyền để xem và thao tác hồ sơ trong phạm vi dự án của mình.
            </p>

            <div className="mt-7 space-y-3">
              <div className="flex items-start gap-3">
                <Layers className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>4 vùng tài liệu ISO 19650</strong> (WIP · SHARED · PUBLISHED · ARCHIVED) kèm quản lý phiên bản tệp v1, v2, v3 không ghi đè.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Phê duyệt 4 bước chặt chẽ</strong> cho Nhật ký, Nghiệm thu & Tài liệu, tự động khóa bản phát hành chính thức và lưu nhật ký truy vết.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Xóa an toàn & Thùng rác 30 ngày</strong>, phân quyền chặt theo vai trò và quản lý Tồn tại / RFI gắn ảnh trước – sau khắc phục.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{settings.companyName || 'Quản lý thi công xây dựng chuyên nghiệp tại Việt Nam'}</span>
          </div>
        </div>

        {/* Right sign-in card */}
        <div className="lg:col-span-6 p-8 flex flex-col justify-center">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">
            <Lock className="w-3.5 h-3.5" />
            Cổng xác thực CDE bắt buộc
          </div>
          <h3 className="text-xl font-bold text-slate-900">Đăng nhập vào không gian dự án</h3>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Sử dụng tài khoản Google (Email đã được Chỉ huy trưởng thêm vào dự án) để đồng bộ dữ liệu thật theo thời gian thực.
          </p>

          {authError && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              {authError}
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignInGoogle}
              data-testid="cde-login-google-btn"
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {authLoading ? 'Đang kết nối xác thực...' : 'Đăng nhập bằng Email (Google)'}
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-500">Hoặc trải nghiệm nhanh</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onEnterDemo}
              data-testid="cde-enter-demo-btn"
              className="w-full py-3 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-800 border border-slate-300 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 text-amber-600" />
              Vào Chế độ Demo (Dữ liệu mẫu đầy đủ)
            </button>
          </div>

          <div className="mt-6 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <strong>Lưu ý cho thành viên mới:</strong> Sau khi đăng nhập Email, bạn sẽ chỉ thấy các dự án mà Chỉ huy trưởng / Quản lý dự án đã thêm Email của bạn vào danh sách thành viên (hoặc bạn có thể tự tạo dự án mới với vai trò Chỉ huy trưởng).
          </div>
        </div>
      </div>
    </div>
  );
};
