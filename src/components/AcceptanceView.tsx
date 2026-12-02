import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type {
  AcceptanceDocKind,
  AcceptanceRecord,
  ChecklistStatus,
  DailyLog,
  DocWorkflowStatus,
  DocumentTemplate,
  MediaAsset,
  Project,
  SignatureStatus,
  UserRole,
  WorkItem,
} from '../types/construction';
import {
  canTransitionWorkflow,
  getTodayHoChiMinh,
  SIGNATURE_STATUS_LABELS,
  validateAcceptanceForExport,
  WORKFLOW_STATUS_LABELS,
} from '../utils/constructionRules';

interface AcceptanceViewProps {
  activeProject: Project | null;
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  acceptances: AcceptanceRecord[];
  media: MediaAsset[];
  templates: DocumentTemplate[];
  currentUserRole: UserRole;
  currentUserName: string;
  canWriteFieldData: boolean;
  onSaveAcceptance: (
    rec: AcceptanceRecord,
    isNew: boolean,
    action?: 'edit' | 'workflow' | 'reopen' | 'sign',
  ) => Promise<void>;
  onUploadSignedScan: (record: AcceptanceRecord, file: File) => Promise<void>;
  onUpdateChecklistItem: (
    workItemId: string,
    checklistId: string,
    status: ChecklistStatus,
  ) => Promise<void>;
  onExportRecord: (record: AcceptanceRecord, format: 'pdf' | 'docx' | 'xlsx') => Promise<void>;
}

const DOC_KIND_LABELS: Record<AcceptanceDocKind, string> = {
  bb_nghiem_thu_cv: 'Biên bản nghiệm thu công việc',
  phieu_yeu_cau_nt: 'Phiếu yêu cầu nghiệm thu',
  bb_nghiem_thu_vl: 'Nghiệm thu vật liệu / thiết bị đầu vào',
  bb_hien_truong: 'Biên bản hiện trường',
  bb_xu_ly_ton_tai: 'Biên bản xử lý tồn tại',
  phu_luc_anh: 'Phụ lục ảnh hiện trường',
  bao_cao: 'Báo cáo ngày / tuần / tháng',
  nhat_ky: 'Nhật ký thi công',
};

export const AcceptanceView: React.FC<AcceptanceViewProps> = ({
  activeProject,
  workItems,
  dailyLogs,
  acceptances,
  media,
  templates,
  currentUserRole,
  currentUserName,
  canWriteFieldData,
  onSaveAcceptance,
  onUploadSignedScan,
  onUpdateChecklistItem,
  onExportRecord,
}) => {
  const [subTab, setSubTab] = useState<'bien_ban' | 'checklist'>('bien_ban');
  const [selectedId, setSelectedId] = useState(acceptances[0]?.id || '');
  const [creating, setCreating] = useState(false);
  const [exportingFmt, setExportingFmt] = useState<string>('');
  const [feedback, setFeedback] = useState('');

  // Draft creation form
  const [draftKind, setDraftKind] = useState<AcceptanceDocKind>('bb_nghiem_thu_cv');
  const [draftNo, setDraftNo] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDate, setDraftDate] = useState(getTodayHoChiMinh());
  const [draftWorkItemId, setDraftWorkItemId] = useState(workItems[0]?.id || '');
  const [draftLogId, setDraftLogId] = useState(dailyLogs[0]?.id || '');
  const [draftTemplateId, setDraftTemplateId] = useState(templates[0]?.id || '');
  const [draftDesignRef, setDraftDesignRef] = useState('');
  const [draftStandards, setDraftStandards] = useState('');
  const [draftResults, setDraftResults] = useState('');
  const [draftConclusion, setDraftConclusion] = useState('');
  const [draftPhotoIds, setDraftPhotoIds] = useState<string[]>([]);

  const activeRecord =
    acceptances.find((r) => r.id === selectedId) || acceptances[0] || null;

  const activeWorkItem = activeRecord
    ? workItems.find((w) => w.id === activeRecord.workItemId)
    : undefined;
  const activeTemplate = activeRecord
    ? templates.find((t) => t.id === activeRecord.templateId)
    : undefined;

  const validationIssues = useMemo(() => {
    if (!activeRecord || !activeProject) return [];
    return validateAcceptanceForExport({
      record: activeRecord,
      allRecords: acceptances,
      project: activeProject,
      workItem: activeWorkItem,
      template: activeTemplate,
    });
  }, [activeRecord, acceptances, activeProject, activeWorkItem, activeTemplate]);

  const errorCount = validationIssues.filter((i) => i.severity === 'error').length;

  const prefillFromLog = (logId: string) => {
    setDraftLogId(logId);
    const log = dailyLogs.find((l) => l.id === logId);
    if (!log) return;
    setDraftDate(log.workDate);
    setDraftPhotoIds(log.photoIds);
    const firstEntry = log.entries[0];
    if (firstEntry) {
      setDraftWorkItemId(firstEntry.workItemId || draftWorkItemId);
      setDraftTitle(`Nghiệm thu ${firstEntry.workName}`);
      setDraftResults(
        `Kiểm tra hiện trường ngày ${log.workDate} tại ${[firstEntry.zone, firstEntry.floor, firstEntry.axis].filter(Boolean).join(' / ')}. ${firstEntry.notes || ''}`.trim(),
      );
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    const wi = workItems.find((w) => w.id === draftWorkItemId);
    const tpl = templates.find((t) => t.id === draftTemplateId);
    const newRec: AcceptanceRecord = {
      id: `acc_${Date.now()}`,
      projectId: activeProject.id,
      recordNo: draftNo.trim() || `BB-${Date.now().toString().slice(-4)}`,
      docKind: draftKind,
      title: draftTitle.trim() || `${DOC_KIND_LABELS[draftKind]} — ${wi?.workName || 'Công tác'}`,
      recordDate: draftDate,
      templateId: tpl?.id || '',
      templateVersion: tpl?.version || 'v1.0-khoi-tao',
      workItemId: wi?.id || '',
      workName: wi?.workName || '',
      zone: wi ? [wi.zone, wi.floor, wi.axis].filter(Boolean).join(' / ') : '',
      quantityText: wi?.actualQty != null ? `${wi.actualQty} ${wi.unit}` : '',
      designReference: draftDesignRef.trim(),
      standardsApplied: draftStandards.trim(),
      inspectionResults: draftResults.trim(),
      conclusion: draftConclusion.trim(),
      signers: [
        { roleLabel: 'Nhà thầu thi công', fullName: currentUserName, organization: activeProject.mainContractor },
        { roleLabel: 'Tư vấn giám sát', fullName: '', organization: activeProject.supervisor },
      ],
      photoIds: draftPhotoIds,
      linkedLogId: draftLogId,
      workflowStatus: 'nhap',
      signatureStatus: 'chua_ky',
      version: 1,
      revisionHistory: [
        {
          version: 1,
          at: new Date().toISOString(),
          by: currentUserName,
          action: 'Tạo dự thảo biên bản từ dữ liệu dự án',
        },
      ],
      authorId: activeProject.ownerId,
      memberUids: activeProject.memberUids,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveAcceptance(newRec, true);
    setSelectedId(newRec.id);
    setCreating(false);
    setDraftNo('');
    setDraftTitle('');
    setDraftResults('');
    setDraftConclusion('');
    setFeedback('Đã tạo dự thảo biên bản nghiệm thu thành công.');
  };

  const handleWorkflowTransition = async (target: DocWorkflowStatus) => {
    if (!activeRecord) return;
    if (target === 'phat_hanh' && errorCount > 0) {
      setFeedback('Không thể phát hành vì còn lỗi kiểm tra bắt buộc (xem mục Kiểm tra trước xuất).');
      return;
    }

    const isReopen = activeRecord.workflowStatus === 'phat_hanh' && target === 'nhap';
    const nextVersion = isReopen ? activeRecord.version + 1 : activeRecord.version;
    const issuedSnapshot =
      target === 'phat_hanh'
        ? {
            issuedAt: new Date().toISOString(),
            issuedBy: currentUserName,
            templateVersion: activeRecord.templateVersion || 'v1.0',
            recordNo: activeRecord.recordNo,
            title: activeRecord.title,
            recordDate: activeRecord.recordDate,
            workName: activeRecord.workName,
            zone: activeRecord.zone,
            quantityText: activeRecord.quantityText,
            designReference: activeRecord.designReference,
            standardsApplied: activeRecord.standardsApplied,
            inspectionResults: activeRecord.inspectionResults,
            conclusion: activeRecord.conclusion,
            signers: activeRecord.signers,
            photoIds: activeRecord.photoIds,
          }
        : activeRecord.issuedSnapshot;

    const updated: AcceptanceRecord = {
      ...activeRecord,
      workflowStatus: target,
      version: nextVersion,
      issuedSnapshot,
      revisionHistory: [
        ...activeRecord.revisionHistory,
        {
          version: nextVersion,
          at: new Date().toISOString(),
          by: currentUserName,
          action: isReopen
            ? `Mở phiên bản chỉnh sửa mới v${nextVersion} (giữ nguyên lịch sử bản đã phát hành)`
            : `Chuyển trạng thái sang: ${WORKFLOW_STATUS_LABELS[target]}`,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    await onSaveAcceptance(updated, false, isReopen ? 'reopen' : 'workflow');
    setFeedback(
      target === 'phat_hanh'
        ? `Đã phát hành biên bản v${nextVersion} và khóa bản chụp dữ liệu bất biến.`
        : `Đã chuyển trạng thái hồ sơ sang "${WORKFLOW_STATUS_LABELS[target]}".`,
    );
  };

  const handleSignatureStatusChange = async (sigStatus: SignatureStatus) => {
    if (!activeRecord) return;
    const updated: AcceptanceRecord = {
      ...activeRecord,
      signatureStatus: sigStatus,
      revisionHistory: [
        ...activeRecord.revisionHistory,
        {
          version: activeRecord.version,
          at: new Date().toISOString(),
          by: currentUserName,
          action: `Cập nhật trạng thái ký: ${SIGNATURE_STATUS_LABELS[sigStatus]}`,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    await onSaveAcceptance(updated, false, 'sign');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nghiệm thu, Kiểm duyệt & Checklist hồ sơ</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Tự điền từ cùng nguồn dữ liệu dự án, kiểm tra thiếu trường trước khi xuất, tách biệt duyệt nội bộ và ký pháp lý.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('bien_ban')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === 'bien_ban' ? 'bg-white text-[#0F294A] shadow-xs' : 'text-slate-600'
              }`}
            >
              Hồ sơ biên bản ({acceptances.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('checklist')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === 'checklist' ? 'bg-white text-[#0F294A] shadow-xs' : 'text-slate-600'
              }`}
            >
              Checklist công tác
            </button>
          </div>

          {canWriteFieldData && subTab === 'bien_ban' && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] text-white text-xs font-semibold rounded-xl hover:bg-[#163B68] whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tạo biên bản
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl">
          {feedback}
        </div>
      )}

      {subTab === 'checklist' ? (
        <div className="space-y-4">
          {workItems.map((wi) => (
            <div key={wi.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                <div>
                  <span className="text-xs text-slate-500">{wi.categoryGroup} · {wi.categoryName}</span>
                  <h2 className="text-sm font-bold text-slate-900">{wi.workName}</h2>
                </div>
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {wi.checklist.filter((c) => c.status === 'da_co').length}/{wi.checklist.length} hồ sơ đã có
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {wi.checklist.map((item) => (
                  <div key={item.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-slate-900">
                        {item.docName} {item.isMandatory ? <span className="text-red-600">*</span> : null}
                      </p>
                      <p className="text-xs text-slate-500">
                        Nguồn yêu cầu: <strong>{item.sourceLabel}</strong> · Phụ trách: {item.assignee || 'Chưa giao'} · Hạn: {item.dueDate || '—'}
                      </p>
                    </div>
                    <select
                      aria-label={`Trạng thái tài liệu ${item.docName}`}
                      disabled={!canWriteFieldData}
                      value={item.status}
                      onChange={(e) =>
                        onUpdateChecklistItem(wi.id, item.id, e.target.value as ChecklistStatus)
                      }
                      className={`text-xs font-semibold px-3 py-1.5 rounded-lg border bg-white ${
                        item.status === 'da_co'
                          ? 'border-emerald-300 text-emerald-800'
                          : item.status === 'can_sua'
                            ? 'border-amber-300 text-amber-800'
                            : 'border-red-300 text-red-800'
                      }`}
                    >
                      <option value="da_co">Đã có</option>
                      <option value="chua_co">Chưa có</option>
                      <option value="can_sua">Cần sửa</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Record List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-bold text-slate-700">
              Danh sách hồ sơ nghiệm thu ({acceptances.length})
            </div>
            {acceptances.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">Chưa có biên bản nào.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {acceptances.map((rec) => {
                  const isSel = !creating && activeRecord?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setSelectedId(rec.id);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        isSel ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0F294A]">{rec.recordNo}</span>
                        <span className="text-slate-600">
                          {WORKFLOW_STATUS_LABELS[rec.workflowStatus]} · v{rec.version}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-1 line-clamp-2">{rec.title}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {rec.recordDate} · Ký: {SIGNATURE_STATUS_LABELS[rec.signatureStatus]}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Detail or Create Form */}
          <div className="lg:col-span-8">
            {creating ? (
              <form
                onSubmit={handleCreateSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-lg font-bold text-slate-900">Tạo dự thảo biên bản từ Nhật ký & Ảnh</h2>
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="text-xs text-slate-500"
                  >
                    Đóng
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Loại biểu mẫu</label>
                    <select
                      value={draftKind}
                      onChange={(e) => setDraftKind(e.target.value as AcceptanceDocKind)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {(Object.keys(DOC_KIND_LABELS) as AcceptanceDocKind[]).map((k) => (
                        <option key={k} value={k}>
                          {DOC_KIND_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Biểu mẫu áp dụng của dự án</label>
                    <select
                      value={draftTemplateId}
                      onChange={(e) => setDraftTemplateId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} — {t.name} ({t.version})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Lấy sẵn từ Nhật ký thi công</label>
                    <select
                      value={draftLogId}
                      onChange={(e) => prefillFromLog(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- Không liên kết / Nhập thủ công --</option>
                      {dailyLogs.map((l) => (
                        <option key={l.id} value={l.id}>
                          Nhật ký ngày {l.workDate} ({l.entries.length} công tác, {l.photoIds.length} ảnh)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Công tác nghiệm thu</label>
                    <select
                      value={draftWorkItemId}
                      onChange={(e) => setDraftWorkItemId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {workItems.map((wi) => (
                        <option key={wi.id} value={wi.id}>
                          [{wi.categoryName}] {wi.workName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Số biên bản *</label>
                    <input
                      type="text"
                      required
                      value={draftNo}
                      onChange={(e) => setDraftNo(e.target.value)}
                      placeholder="VD: BB-NTCV-LH-015"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Ngày lập biên bản *</label>
                    <input
                      type="date"
                      required
                      value={draftDate}
                      onChange={(e) => setDraftDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tiêu đề biên bản *</label>
                    <input
                      type="text"
                      required
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hồ sơ thiết kế & chỉ dẫn KT</label>
                    <input
                      type="text"
                      value={draftDesignRef}
                      onChange={(e) => setDraftDesignRef(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tiêu chuẩn áp dụng</label>
                    <input
                      type="text"
                      value={draftStandards}
                      onChange={(e) => setDraftStandards(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kết quả kiểm tra, thí nghiệm thực tế</label>
                    <textarea
                      rows={3}
                      value={draftResults}
                      onChange={(e) => setDraftResults(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kết luận nghiệm thu</label>
                    <textarea
                      rows={2}
                      value={draftConclusion}
                      onChange={(e) => setDraftConclusion(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="px-4 py-2 text-sm border border-slate-300 rounded-xl"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-xl"
                  >
                    Lưu dự thảo biên bản
                  </button>
                </div>
              </form>
            ) : activeRecord ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                {/* Header & Export Actions */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-[#0F294A]">{activeRecord.recordNo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{DOC_KIND_LABELS[activeRecord.docKind]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        {WORKFLOW_STATUS_LABELS[activeRecord.workflowStatus]} (v{activeRecord.version})
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 mt-1">{activeRecord.title}</h2>
                    {activeRecord.issuedSnapshot && (
                      <p className="text-xs text-emerald-800 flex items-center gap-1.5 mt-1">
                        <Lock className="w-3.5 h-3.5" />
                        Bản chụp phát hành cố định lúc {activeRecord.issuedSnapshot.issuedAt.slice(0, 16).replace('T', ' ')} (Mẫu {activeRecord.issuedSnapshot.templateVersion}) — sửa nhật ký hay biểu mẫu sau này không làm đổi bản đã phát hành.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(exportingFmt)}
                      onClick={async () => {
                        setExportingFmt('docx');
                        try {
                          await onExportRecord(activeRecord, 'docx');
                        } finally {
                          setExportingFmt('');
                        }
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#0F294A]" />
                      {exportingFmt === 'docx' ? 'Đang xuất...' : 'Xuất DOCX'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingFmt)}
                      onClick={async () => {
                        setExportingFmt('pdf');
                        try {
                          await onExportRecord(activeRecord, 'pdf');
                        } finally {
                          setExportingFmt('');
                        }
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exportingFmt === 'pdf' ? 'Đang xuất...' : 'Xuất PDF A4'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exportingFmt)}
                      onClick={async () => {
                        setExportingFmt('xlsx');
                        try {
                          await onExportRecord(activeRecord, 'xlsx');
                        } finally {
                          setExportingFmt('');
                        }
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                      XLSX
                    </button>
                  </div>
                </div>

                {/* Pre-Export Validation Panel */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-800">
                      Kiểm tra tự động trước khi duyệt / xuất hồ sơ
                    </h3>
                    <span className={`text-xs font-semibold ${errorCount > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      {validationIssues.length === 0
                        ? 'Đủ trường dữ liệu cơ bản'
                        : `${errorCount} lỗi bắt buộc · ${validationIssues.length - errorCount} cảnh báo`}
                    </span>
                  </div>
                  {validationIssues.length > 0 && (
                    <ul className="space-y-1.5 text-xs">
                      {validationIssues.map((iss, idx) => (
                        <li
                          key={idx}
                          className={`flex items-start gap-2 ${
                            iss.severity === 'error' ? 'text-red-800' : 'text-amber-800'
                          }`}
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{iss.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-slate-500 pt-1">
                    Lưu ý: Việc điền đủ trường dữ liệu không đồng nghĩa với tuyên bố "đúng toàn bộ quy định pháp luật".
                  </p>
                </div>

                {/* Approval Workflow Controls */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-800">
                      Quy trình kiểm tra & phê duyệt nội bộ
                    </h3>
                    <span className="text-xs text-slate-500">
                      (Duyệt trong ứng dụng không phải chữ ký pháp lý)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['gui_kiem_tra', 'yeu_cau_sua', 'duyet_noi_bo', 'phat_hanh'] as DocWorkflowStatus[]).map(
                      (target) => {
                        if (!canTransitionWorkflow(activeRecord.workflowStatus, target, currentUserRole)) {
                          return null;
                        }
                        return (
                          <button
                            key={target}
                            type="button"
                            onClick={() => handleWorkflowTransition(target)}
                            className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-lg ${
                              target === 'phat_hanh' || target === 'duyet_noi_bo'
                                ? 'bg-[#0F294A] text-white hover:bg-[#163B68]'
                                : target === 'yeu_cau_sua'
                                  ? 'bg-amber-50 text-amber-900 border border-amber-300'
                                  : 'bg-white text-slate-800 border border-slate-300'
                            }`}
                          >
                            Chuyển sang: {WORKFLOW_STATUS_LABELS[target]}
                          </button>
                        );
                      },
                    )}

                    {activeRecord.workflowStatus === 'phat_hanh' &&
                      canTransitionWorkflow('phat_hanh', 'nhap', currentUserRole) && (
                        <button
                          type="button"
                          onClick={() => handleWorkflowTransition('nhap')}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Tạo phiên bản sửa mới (v{activeRecord.version + 1})
                        </button>
                      )}
                  </div>
                </div>

                {/* Separate Physical Signature Tracking & Signed Scan Upload */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-800">
                      Theo dõi ký tay / ký số pháp lý (tách riêng với duyệt nội bộ)
                    </h3>
                    <select
                      aria-label="Trạng thái ký biên bản"
                      disabled={!canWriteFieldData}
                      value={activeRecord.signatureStatus}
                      onChange={(e) => handleSignatureStatusChange(e.target.value as SignatureStatus)}
                      className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                    >
                      <option value="chua_ky">Chưa ký</option>
                      <option value="dang_thu_thap">Đang thu thập chữ ký</option>
                      <option value="da_nhan_du_ban_ky">Đã nhận đủ bản ký</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    {activeRecord.signedFileUrl ? (
                      <a
                        href={activeRecord.signedFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold underline"
                      >
                        <FileCheck2 className="w-4 h-4" />
                        Bản đã ký đính kèm: {activeRecord.signedFileName} (gắn với phiên bản v{activeRecord.signedVersion || activeRecord.version})
                      </a>
                    ) : (
                      <span className="text-slate-500">Chưa tải bản scan / PDF đã ký đầy đủ chữ ký các bên.</span>
                    )}

                    {canWriteFieldData && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Tải bản đã ký (PDF/Ảnh)
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              await onUploadSignedScan(activeRecord, f);
                              setFeedback(`Đã đính kèm bản ký "${f.name}" cho phiên bản v${activeRecord.version}.`);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Record Content Summary */}
                <dl className="divide-y divide-slate-100 text-sm">
                  {[
                    ['Ngày lập biên bản', activeRecord.recordDate],
                    ['Công việc nghiệm thu', activeRecord.workName || 'Cần bổ sung'],
                    ['Vị trí thi công', activeRecord.zone || 'Cần bổ sung'],
                    ['Khối lượng', activeRecord.quantityText || 'Cần bổ sung'],
                    ['Hồ sơ thiết kế & chỉ dẫn KT', activeRecord.designReference || 'Cần bổ sung'],
                    ['Tiêu chuẩn áp dụng', activeRecord.standardsApplied || 'Cần bổ sung'],
                    ['Kết quả kiểm tra, thí nghiệm', activeRecord.inspectionResults || 'Cần bổ sung'],
                    ['Kết luận nghiệm thu', activeRecord.conclusion || 'Cần bổ sung'],
                  ].map(([k, v]) => (
                    <div key={k} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <dt className="text-xs font-medium text-slate-500">{k}</dt>
                      <dd className="sm:col-span-2 text-slate-900">{v}</dd>
                    </div>
                  ))}
                </dl>

                {/* Linked Photos */}
                {activeRecord.photoIds.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">
                      Ảnh hiện trường đính kèm ({activeRecord.photoIds.length})
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {activeRecord.photoIds.map((pid) => {
                        const p = media.find((m) => m.id === pid);
                        if (!p) return null;
                        return (
                          <div key={p.id} className="border border-slate-200 rounded-xl overflow-hidden">
                            <img
                              src={p.annotatedUrl || p.previewUrl || p.originalUrl}
                              alt={p.originalFileName}
                              referrerPolicy="no-referrer"
                              className="w-full h-28 object-cover"
                            />
                            <p className="p-2 text-[11px] text-slate-600 truncate">{p.caption || p.originalFileName}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Revision History */}
                <div className="border-t border-slate-100 pt-3">
                  <h4 className="text-xs font-bold text-slate-500 mb-2">Lịch sử phiên bản & kiểm duyệt</h4>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {activeRecord.revisionHistory.map((h, i) => (
                      <li key={i} className="font-mono">
                        v{h.version} · {h.at.slice(0, 16).replace('T', ' ')} · {h.by} — {h.action}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                <ClipboardCheck className="w-9 h-9 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-600">Chọn một biên bản ở cột trái hoặc tạo dự thảo mới.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
