import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileWarning,
  FolderOpen,
} from 'lucide-react';
import type {
  AcceptanceRecord,
  ActiveNavSection,
  DailyLog,
  MediaAsset,
  Project,
  WorkItem,
} from '../types/construction';
import { computeDashboardMetrics, WORKFLOW_STATUS_LABELS } from '../utils/constructionRules';

interface DashboardViewProps {
  activeProject: Project | null;
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  acceptances: AcceptanceRecord[];
  media: MediaAsset[];
  offlineQueueCount: number;
  isDemoMode: boolean;
  onNavigate: (section: ActiveNavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activeProject,
  workItems,
  dailyLogs,
  acceptances,
  media,
  offlineQueueCount,
  isDemoMode,
  onNavigate,
}) => {
  if (!activeProject) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-xl mx-auto my-8 space-y-4">
        <FolderOpen className="w-10 h-10 text-[#0F294A] mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Chưa có dự án nào được chọn</h2>
        <p className="text-sm text-slate-600">
          Hãy tạo dự án đầu tiên hoặc nhập danh mục hạng mục từ file Excel công trình của bạn để bắt đầu ghi nhận ảnh và nhật ký thi công.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('du_an')}
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68]"
        >
          Tạo dự án đầu tiên
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const metrics = computeDashboardMetrics({
    workItems,
    dailyLogs,
    acceptances,
    media,
  });

  const openIssues = dailyLogs.flatMap((log) =>
    log.issues
      .filter((i) => !i.resolved)
      .map((i) => ({ ...i, workDate: log.workDate, logId: log.id })),
  );

  const recentPhotos = [...media]
    .sort((a, b) => (b.workDate + b.createdAt).localeCompare(a.workDate + a.createdAt))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Primary Hero Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-mono font-medium text-[#0F294A]">{activeProject.code}</span>
            <span aria-hidden="true">·</span>
            <span>{activeProject.packageName || 'Gói thầu chính'}</span>
            {isDemoMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-700">Dữ liệu Demo minh họa</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {activeProject.name}
          </h1>
          <p className="text-sm text-slate-600">
            {activeProject.address || 'Chưa cập nhật địa chỉ'} — CĐT: {activeProject.investor || 'Cần bổ sung'} · TVGS: {activeProject.supervisor || 'Cần bổ sung'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('cong_viec_hom_nay')}
            className="min-h-[48px] px-5 py-3 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            Ghi nhận hôm nay
          </button>
          <button
            type="button"
            onClick={() => onNavigate('nghiem_thu')}
            className="min-h-[48px] px-4 py-3 bg-white text-slate-800 border border-slate-300 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-4 h-4" />
            Lập biên bản
          </button>
        </div>
      </section>

      {offlineQueueCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Có <strong className="tabular-nums">{offlineQueueCount}</strong> bản ghi nháp / ảnh đang ở trạng thái <strong>Chưa đồng bộ</strong> trên thiết bị này.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cong_viec_hom_nay')}
            className="text-xs font-semibold text-[#0F294A] underline underline-offset-2"
          >
            Mở hàng đợi đồng bộ
          </button>
        </div>
      )}

      {/* Real Computed KPI Strip (5 real metrics from actual project state) */}
      <section aria-label="Chỉ số tổng quan công trình" className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('du_an')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Công việc quá hạn</span>
            <Clock className={`w-4 h-4 ${metrics.overdueWorkItems.length > 0 ? 'text-red-600' : 'text-emerald-600'}`} />
          </div>
          <div className={`text-2xl font-bold tabular-nums ${metrics.overdueWorkItems.length > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {metrics.overdueWorkItems.length}
          </div>
          <p className="text-xs text-slate-500">
            {metrics.overdueWorkItems.length > 0 ? 'Cần cập nhật tiến độ' : 'Không có hạng mục trễ'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nhat_ky')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Ngày thiếu nhật ký (7 ngày)</span>
            <FileWarning className={`w-4 h-4 ${metrics.missingLogDates.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
          </div>
          <div className={`text-2xl font-bold tabular-nums ${metrics.missingLogDates.length > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {metrics.missingLogDates.length}
          </div>
          <p className="text-xs text-slate-500 truncate">
            {metrics.missingLogDates.length > 0
              ? `Gần nhất: ${metrics.missingLogDates[0]}`
              : 'Đã đủ nhật ký 7 ngày'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nghiem_thu')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Hồ sơ checklist thiếu</span>
            <AlertCircle className={`w-4 h-4 ${metrics.incompleteChecklistCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
          </div>
          <div className={`text-2xl font-bold tabular-nums ${metrics.incompleteChecklistCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {metrics.incompleteChecklistCount}
          </div>
          <p className="text-xs text-slate-500">Chưa có hoặc cần chỉnh sửa</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nghiem_thu')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Biên bản chờ kiểm tra</span>
            <ClipboardCheck className="w-4 h-4 text-[#0F294A]" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900">
            {metrics.pendingReviewRecords.length}
          </div>
          <p className="text-xs text-slate-500">Đang chờ QA/QC & CHT duyệt</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nhat_ky')}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors space-y-2 col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tồn tại chưa xử lý</span>
            <AlertCircle className={`w-4 h-4 ${metrics.openIssuesCount > 0 ? 'text-red-600' : 'text-emerald-600'}`} />
          </div>
          <div className={`text-2xl font-bold tabular-nums ${metrics.openIssuesCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {metrics.openIssuesCount}
          </div>
          <p className="text-xs text-slate-500">
            {metrics.openIssuesCount > 0 ? 'Sự cố an toàn / chất lượng mở' : 'Không còn tồn tại mở'}
          </p>
        </button>
      </section>

      {/* Main 2-column operational grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Actionable Items & Issues */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Việc cần xử lý ưu tiên</h2>
              <button
                type="button"
                onClick={() => onNavigate('du_an')}
                className="text-xs font-semibold text-[#0F294A] hover:underline"
              >
                Xem toàn bộ công tác
              </button>
            </div>

            {metrics.overdueWorkItems.length === 0 && openIssues.length === 0 && metrics.pendingReviewRecords.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                <p>Hiện không có công việc quá hạn hay tồn tại hiện trường chưa xử lý.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {metrics.overdueWorkItems.map((wi) => (
                  <div key={wi.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{wi.workName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {wi.categoryName} · {wi.zone || wi.floor || 'Chưa rõ vị trí'} · Phụ trách: {wi.assignee || 'Chưa giao'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-red-700 whitespace-nowrap shrink-0 tabular-nums">
                      Quá hạn {wi.dueDate}
                    </span>
                  </div>
                ))}

                {openIssues.map((iss) => (
                  <div key={iss.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{iss.description}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Nhật ký ngày {iss.workDate} · Biện pháp: {iss.actionTaken || 'Cần bổ sung'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
                      Tồn tại mở
                    </span>
                  </div>
                ))}

                {metrics.pendingReviewRecords.map((rec) => (
                  <div key={rec.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {rec.recordNo} — {rec.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Ngày lập {rec.recordDate} · {rec.workName}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#0F294A] whitespace-nowrap shrink-0">
                      {WORKFLOW_STATUS_LABELS[rec.workflowStatus]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent daily logs */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Nhật ký thi công gần đây</h2>
              <button
                type="button"
                onClick={() => onNavigate('nhat_ky')}
                className="text-xs font-semibold text-[#0F294A] hover:underline"
              >
                Mở sổ nhật ký
              </button>
            </div>
            {dailyLogs.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Chưa có nhật ký thi công nào. Hãy bấm <strong>Ghi nhận hôm nay</strong> hoặc tạo nhật ký mới.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {[...dailyLogs]
                  .sort((a, b) => b.workDate.localeCompare(a.workDate))
                  .slice(0, 4)
                  .map((log) => (
                    <div key={log.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span className="font-mono tabular-nums">{log.workDate}</span>
                          <span className="text-slate-300">/</span>
                          <span className="truncate">{log.weather || 'Chưa ghi thời tiết'}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {log.entries.length} công việc · {log.photoIds.length} ảnh liên kết · Lập bởi {log.authorName || 'Chưa rõ'}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
                        {WORKFLOW_STATUS_LABELS[log.status]}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Recent Site Photos */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Ảnh hiện trường mới nhất</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Tổng cộng {metrics.totalPhotosCount} ảnh & tài liệu trong dự án
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('anh_tai_lieu')}
              className="text-xs font-semibold text-[#0F294A] hover:underline whitespace-nowrap"
            >
              Mở kho ảnh
            </button>
          </div>

          {recentPhotos.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 space-y-3">
              <Camera className="w-8 h-8 text-slate-400 mx-auto" />
              <p>Chưa có ảnh hiện trường nào cho dự án này.</p>
              <button
                type="button"
                onClick={() => onNavigate('cong_viec_hom_nay')}
                className="px-4 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-lg"
              >
                Tải ảnh đầu tiên
              </button>
            </div>
          ) : (
            <div className="p-4 grid grid-cols-2 gap-3">
              {recentPhotos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onNavigate('anh_tai_lieu')}
                  className="text-left group rounded-xl overflow-hidden border border-slate-200 hover:border-[#0F294A] transition-colors bg-slate-50"
                >
                  <div className="aspect-[4/3] bg-slate-200 overflow-hidden relative">
                    <img
                      src={photo.annotatedUrl || photo.previewUrl || photo.originalUrl}
                      alt={photo.caption || photo.originalFileName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                  </div>
                  <div className="p-2.5 space-y-1">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {photo.categoryName || 'Chưa phân loại'}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {photo.workDate}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
