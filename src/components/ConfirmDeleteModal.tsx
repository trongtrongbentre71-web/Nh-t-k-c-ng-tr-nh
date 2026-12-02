import React, { useState, useEffect } from 'react';
import { AlertTriangle, Trash2, X, XCircle } from 'lucide-react';

export interface CascadeDeleteWarning {
  workItems?: number;
  dailyLogs?: number;
  media?: number;
  acceptances?: number;
  issues?: number;
  templates?: number;
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  itemName: string;
  mode: 'soft' | 'permanent';
  warningCounts?: CascadeDeleteWarning;
  extraMessage?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  itemName,
  mode,
  warningCounts,
  extraMessage,
  busy,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  const hasLinkedCounts =
    warningCounts &&
    ((warningCounts.workItems || 0) > 0 ||
      (warningCounts.dailyLogs || 0) > 0 ||
      (warningCounts.media || 0) > 0 ||
      (warningCounts.acceptances || 0) > 0 ||
      (warningCounts.issues || 0) > 0 ||
      (warningCounts.templates || 0) > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-testid="confirm-delete-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-red-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              {mode === 'permanent' ? <AlertTriangle className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
            </div>
            <h3 className="font-bold text-slate-900 text-sm">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-sm text-slate-700">
          <p className="leading-relaxed">
            Bạn có chắc chắn muốn {mode === 'permanent' ? 'xóa vĩnh viễn' : 'chuyển vào Thùng rác'}{' '}
            <strong className="text-slate-900">“{itemName}”</strong>?
          </p>

          {mode === 'soft' ? (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong>Xóa an toàn (Thùng rác 30 ngày):</strong> Đối tượng sẽ được ẩn khỏi danh sách làm việc và giữ trong <strong>Thùng rác</strong> suốt 30 ngày. Chỉ huy trưởng / Quản lý dự án có thể khôi phục bất kỳ lúc nào.
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              <strong>Cảnh báo không thể hoàn tác:</strong> Dữ liệu bản ghi và các tệp đính kèm vật lý (nếu có) sẽ bị xóa hoàn toàn khỏi hệ thống và không thể khôi phục.
            </div>
          )}

          {hasLinkedCounts && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Dữ liệu liên kết đang tham chiếu đối tượng này:
              </div>
              <ul className="grid grid-cols-2 gap-1 text-slate-600 pl-1">
                {(warningCounts?.workItems || 0) > 0 && <li>• Hạng mục/Công tác: <strong>{warningCounts?.workItems}</strong></li>}
                {(warningCounts?.dailyLogs || 0) > 0 && <li>• Nhật ký thi công: <strong>{warningCounts?.dailyLogs}</strong></li>}
                {(warningCounts?.media || 0) > 0 && <li>• Ảnh & tài liệu: <strong>{warningCounts?.media}</strong></li>}
                {(warningCounts?.acceptances || 0) > 0 && <li>• Biên bản nghiệm thu: <strong>{warningCounts?.acceptances}</strong></li>}
                {(warningCounts?.issues || 0) > 0 && <li>• Tồn tại & RFI: <strong>{warningCounts?.issues}</strong></li>}
                {(warningCounts?.templates || 0) > 0 && <li>• Biểu mẫu: <strong>{warningCounts?.templates}</strong></li>}
              </ul>
            </div>
          )}

          {extraMessage && <p className="text-xs text-slate-600">{extraMessage}</p>}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            data-testid="confirm-delete-submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {busy
              ? 'Đang xử lý...'
              : mode === 'permanent'
                ? 'Xóa vĩnh viễn'
                : 'Chuyển vào Thùng rác'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface RejectionReasonModalProps {
  open: boolean;
  title: string;
  targetName: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export const RejectionReasonModal: React.FC<RejectionReasonModalProps> = ({
  open,
  title,
  targetName,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-testid="rejection-reason-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-rose-50">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-600" />
            <h3 className="font-bold text-slate-900 text-sm">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-slate-600">
            Hồ sơ: <strong className="text-slate-900">{targetName}</strong>
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lý do yêu cầu chỉnh sửa / từ chối <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Thiếu số liệu kiểm tra độ sụt bê tông, chưa đính kèm ảnh chụp cốt thép lớp trên..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
              data-testid="rejection-reason-input"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!reason.trim()}
            onClick={() => onConfirm(reason.trim())}
            data-testid="rejection-reason-submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            Gửi yêu cầu chỉnh sửa
          </button>
        </div>
      </div>
    </div>
  );
};
