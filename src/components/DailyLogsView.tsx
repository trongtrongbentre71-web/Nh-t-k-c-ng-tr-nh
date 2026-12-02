import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DailyLog,
  DailyLogEntry,
  DocumentTemplate,
  MediaAsset,
  Project,
  SiteIssue,
  WorkItem,
} from '../types/construction';
import { getTodayHoChiMinh, WORKFLOW_STATUS_LABELS } from '../utils/constructionRules';

interface DailyLogsViewProps {
  companyName: string;
  activeProject: Project | null;
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  media: MediaAsset[];
  templates: DocumentTemplate[];
  canWriteFieldData: boolean;
  currentUserName: string;
  onSaveDailyLog: (log: DailyLog, isNew: boolean) => Promise<void>;
  onExportLogPdf: (log: DailyLog) => Promise<void>;
  onDraftWithAi: (params: { notes: string; photoIds: string[]; workDate: string }) => Promise<string>;
}

export const DailyLogsView: React.FC<DailyLogsViewProps> = ({
  activeProject,
  workItems,
  dailyLogs,
  media,
  canWriteFieldData,
  currentUserName,
  onSaveDailyLog,
  onExportLogPdf,
  onDraftWithAi,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLogId, setSelectedLogId] = useState<string>(dailyLogs[0]?.id || '');
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiShortNote, setAiShortNote] = useState('');
  const [aiDraftResult, setAiDraftResult] = useState('');
  const [feedback, setFeedback] = useState('');

  // Form state for create/edit
  const [formLog, setFormLog] = useState<DailyLog | null>(null);
  const [isNewLog, setIsNewLog] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...dailyLogs]
      .sort((a, b) => b.workDate.localeCompare(a.workDate))
      .filter((l) => {
        if (!q) return true;
        return (
          l.workDate.includes(q) ||
          l.weather.toLowerCase().includes(q) ||
          l.stakeholderNotes.toLowerCase().includes(q) ||
          l.entries.some((e) => e.workName.toLowerCase().includes(q) || e.categoryName.toLowerCase().includes(q))
        );
      });
  }, [dailyLogs, searchQuery]);

  const activeLog =
    filteredLogs.find((l) => l.id === selectedLogId) || filteredLogs[0] || null;

  const startNewLog = () => {
    if (!activeProject) return;
    const today = getTodayHoChiMinh();
    const draft: DailyLog = {
      id: `log_${Date.now()}`,
      projectId: activeProject.id,
      workDate: today,
      packageName: activeProject.packageName || '',
      categoryScope:
        activeProject.logScope === 'gop_goi_thau' ? 'Gộp theo gói thầu' : 'Tách theo hạng mục',
      weather: '',
      temperature: '',
      siteCondition: '',
      entries: [],
      acceptanceIds: [],
      issues: [],
      stakeholderNotes: '',
      photoIds: [],
      authorId: activeProject.ownerId,
      authorName: currentUserName,
      reviewerName: '',
      memberUids: activeProject.memberUids,
      status: 'nhap',
      version: 1,
      revisionHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setFormLog(draft);
    setIsNewLog(true);
    setEditing(true);
    setAiDraftResult('');
  };

  const startEditLog = (log: DailyLog) => {
    setFormLog(JSON.parse(JSON.stringify(log)));
    setIsNewLog(false);
    setEditing(true);
    setAiDraftResult('');
  };

  const addEntryRow = () => {
    if (!formLog) return;
    const firstItem = workItems[0];
    const row: DailyLogEntry = {
      id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      workItemId: firstItem?.id || '',
      categoryName: firstItem?.categoryName || '',
      workName: firstItem?.workName || '',
      zone: firstItem?.zone || '',
      floor: firstItem?.floor || '',
      axis: firstItem?.axis || '',
      actualQty: null, // Never fabricated
      unit: firstItem?.unit || '',
      plannedEstimateQty: null,
      estimateSource: '',
      laborCount: null, // Never fabricated
      teamName: firstItem?.contractor || '',
      equipment: '',
      materials: '',
      notes: '',
    };
    setFormLog({ ...formLog, entries: [...formLog.entries, row] });
  };

  const addIssueRow = () => {
    if (!formLog) return;
    const iss: SiteIssue = {
      id: `iss_${Date.now()}`,
      severity: 'trung_binh',
      category: 'chat_luong',
      description: '',
      actionTaken: '',
      resolved: false,
    };
    setFormLog({ ...formLog, issues: [...formLog.issues, iss] });
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formLog) return;
    const updated: DailyLog = {
      ...formLog,
      updatedAt: new Date().toISOString(),
      revisionHistory: [
        ...formLog.revisionHistory,
        {
          version: formLog.version,
          at: new Date().toISOString(),
          by: currentUserName,
          action: isNewLog ? 'Tạo nhật ký thi công' : 'Cập nhật nhật ký thi công',
        },
      ],
    };
    await onSaveDailyLog(updated, isNewLog);
    setSelectedLogId(updated.id);
    setEditing(false);
    setFormLog(null);
    setFeedback('Đã lưu nhật ký thi công thành công.');
  };

  const togglePhotoRef = (photoId: string) => {
    if (!formLog) return;
    const exists = formLog.photoIds.includes(photoId);
    setFormLog({
      ...formLog,
      photoIds: exists
        ? formLog.photoIds.filter((id) => id !== photoId)
        : [...formLog.photoIds, photoId],
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Nhật ký thi công</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Ghi nhận thực tế theo ngày thi công (Asia/Ho_Chi_Minh). Hệ thống không tự điền số liệu chưa có.
          </p>
        </div>
        {canWriteFieldData && (
          <button
            type="button"
            onClick={startNewLog}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tạo nhật ký ngày mới
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List Column */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo ngày, công tác, thời tiết..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Chưa có nhật ký nào phù hợp.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {filteredLogs.map((log) => {
                const isSel = !editing && activeLog?.id === log.id;
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setSelectedLogId(log.id);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      isSel ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[#0F294A] tabular-nums">
                        {log.workDate}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        {WORKFLOW_STATUS_LABELS[log.status]} · v{log.version}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 truncate">
                      {log.weather || 'Chưa ghi thời tiết'} · {log.entries.length} công tác · {log.photoIds.length} ảnh
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail / Editor Column */}
        <div className="lg:col-span-8">
          {editing && formLog ? (
            <form
              onSubmit={handleSaveForm}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">
                  {isNewLog ? 'Lập nhật ký thi công mới' : `Chỉnh sửa nhật ký ngày ${formLog.workDate}`}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Đóng trình sửa
                </button>
              </div>

              {/* AI Draft Helper */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                  <Sparkles className="w-4 h-4" />
                  Trợ lý AI soạn dự thảo từ ghi chú ngắn (giữ đúng dữ kiện, chỗ thiếu đánh dấu "Cần bổ sung")
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiShortNote}
                    onChange={(e) => setAiShortNote(e.target.value)}
                    placeholder="VD: Sáng nay nắng nhẹ, đội Minh Phát buộc thép dầm sàn T2 trục A-D, 14 công nhân..."
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={aiDrafting || !aiShortNote.trim()}
                    onClick={async () => {
                      setAiDrafting(true);
                      setAiDraftResult('');
                      try {
                        const txt = await onDraftWithAi({
                          notes: aiShortNote,
                          photoIds: formLog.photoIds,
                          workDate: formLog.workDate,
                        });
                        setAiDraftResult(txt);
                      } catch (err) {
                        setAiDraftResult(
                          err instanceof Error ? err.message : 'Không thể gọi AI soạn dự thảo.',
                        );
                      } finally {
                        setAiDrafting(false);
                      }
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163B68] disabled:opacity-50 whitespace-nowrap"
                  >
                    {aiDrafting ? 'Đang soạn...' : 'Soạn dự thảo AI'}
                  </button>
                </div>
                {aiDraftResult && (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                    <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                      {aiDraftResult}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        setFormLog({
                          ...formLog,
                          stakeholderNotes: formLog.stakeholderNotes
                            ? `${formLog.stakeholderNotes}\n\n[Dự thảo AI đã kiểm tra]:\n${aiDraftResult}`
                            : `[Dự thảo AI đã kiểm tra]:\n${aiDraftResult}`,
                        })
                      }
                      className="text-xs font-semibold text-[#0F294A] underline"
                    >
                      Chèn dự thảo vào ghi chú nhật ký để chỉnh sửa tiếp
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ngày thi công *</label>
                  <input
                    type="date"
                    required
                    value={formLog.workDate}
                    onChange={(e) => setFormLog({ ...formLog, workDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Thời tiết (để trống nếu chưa ghi)</label>
                  <input
                    type="text"
                    value={formLog.weather}
                    onChange={(e) => setFormLog({ ...formLog, weather: e.target.value })}
                    placeholder="VD: Nắng ráo, chiều mưa nhẹ"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nhiệt độ</label>
                  <input
                    type="text"
                    value={formLog.temperature}
                    onChange={(e) => setFormLog({ ...formLog, temperature: e.target.value })}
                    placeholder="VD: 31°C"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Điều kiện thi công mặt bằng</label>
                <input
                  type="text"
                  value={formLog.siteCondition}
                  onChange={(e) => setFormLog({ ...formLog, siteCondition: e.target.value })}
                  placeholder="VD: Mặt bằng khô ráo, đảm bảo điện nước thi công"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {/* Work Entries */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Công việc thực hiện trong ngày</h3>
                  <button
                    type="button"
                    onClick={addEntryRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm dòng công việc
                  </button>
                </div>

                {formLog.entries.map((entry, idx) => (
                  <div key={entry.id} className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/50">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={entry.workItemId}
                        onChange={(e) => {
                          const wi = workItems.find((w) => w.id === e.target.value);
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((row) =>
                              row.id === entry.id
                                ? {
                                    ...row,
                                    workItemId: wi?.id || '',
                                    categoryName: wi?.categoryName || row.categoryName,
                                    workName: wi?.workName || row.workName,
                                    zone: wi?.zone || row.zone,
                                    floor: wi?.floor || row.floor,
                                    axis: wi?.axis || row.axis,
                                    unit: wi?.unit || row.unit,
                                    teamName: wi?.contractor || row.teamName,
                                  }
                                : row,
                            ),
                          });
                        }}
                        className="flex-1 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="">-- Chọn công tác từ danh mục dự án --</option>
                        {workItems.map((wi) => (
                          <option key={wi.id} value={wi.id}>
                            [{wi.categoryName}] {wi.workName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Xóa dòng công việc ${idx + 1}`}
                        onClick={() =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.filter((r) => r.id !== entry.id),
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={entry.workName}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, workName: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="Tên công việc thực hiện *"
                        className="sm:col-span-2 px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={entry.zone}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, zone: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="Vị trí (Khu/Tầng/Trục)"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="number"
                        step="any"
                        value={entry.actualQty ?? ''}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id
                                ? { ...r, actualQty: e.target.value === '' ? null : Number(e.target.value) }
                                : r,
                            ),
                          })
                        }
                        placeholder="KL thực tế (để trống nếu chưa đo)"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={entry.unit}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, unit: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="ĐVT (m², m³, tấn...)"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="number"
                        value={entry.laborCount ?? ''}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id
                                ? { ...r, laborCount: e.target.value === '' ? null : Number(e.target.value) }
                                : r,
                            ),
                          })
                        }
                        placeholder="Số nhân công thực tế"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={entry.teamName}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, teamName: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="Tổ đội / Nhà thầu"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={entry.equipment}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, equipment: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="Máy móc, thiết bị"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={entry.materials}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            entries: formLog.entries.map((r) =>
                              r.id === entry.id ? { ...r, materials: e.target.value } : r,
                            ),
                          })
                        }
                        placeholder="Vật liệu liên quan"
                        className="px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Issues */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Sự cố, an toàn & biện pháp xử lý</h3>
                  <button
                    type="button"
                    onClick={addIssueRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm ghi nhận sự cố
                  </button>
                </div>
                {formLog.issues.map((iss) => (
                  <div key={iss.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-200 rounded-xl p-3">
                    <input
                      type="text"
                      value={iss.description}
                      onChange={(e) =>
                        setFormLog({
                          ...formLog,
                          issues: formLog.issues.map((i) =>
                            i.id === iss.id ? { ...i, description: e.target.value } : i,
                          ),
                        })
                      }
                      placeholder="Mô tả sự cố / vấn đề an toàn / tồn tại..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={iss.actionTaken}
                      onChange={(e) =>
                        setFormLog({
                          ...formLog,
                          issues: formLog.issues.map((i) =>
                            i.id === iss.id ? { ...i, actionTaken: e.target.value } : i,
                          ),
                        })
                      }
                      placeholder="Biện pháp xử lý..."
                      className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={iss.resolved}
                        onChange={(e) =>
                          setFormLog({
                            ...formLog,
                            issues: formLog.issues.map((i) =>
                              i.id === iss.id ? { ...i, resolved: e.target.checked } : i,
                            ),
                          })
                        }
                      />
                      Đã khắc phục xong
                    </label>
                  </div>
                ))}
              </div>

              {/* Linked Project Photos (by stable ID — no re-upload!) */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Liên kết ảnh đã lưu trong dự án (không cần tải lại — dùng ID ổn định)
                </h3>
                {media.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có ảnh nào trong kho dự án.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {media.map((m) => {
                      const checked = formLog.photoIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => togglePhotoRef(m.id)}
                          className={`text-left rounded-xl overflow-hidden border-2 transition-colors ${
                            checked ? 'border-[#0F294A] bg-[#0F294A]/5' : 'border-slate-200'
                          }`}
                        >
                          <img
                            src={m.annotatedUrl || m.previewUrl || m.originalUrl}
                            alt={m.originalFileName}
                            referrerPolicy="no-referrer"
                            className="w-full h-20 object-cover"
                          />
                          <div className="p-1.5 text-[11px] truncate font-medium text-slate-700">
                            {checked ? '✓ ' : ''}{m.workDate} · {m.originalFileName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kiến nghị của các bên & Ý kiến giải quyết
                </label>
                <textarea
                  rows={3}
                  value={formLog.stakeholderNotes}
                  onChange={(e) => setFormLog({ ...formLog, stakeholderNotes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2.5 text-sm border border-slate-300 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68]"
                >
                  Lưu nhật ký
                </button>
              </div>
            </form>
          ) : activeLog ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-[#0F294A] tabular-nums">
                      Ngày {activeLog.workDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{WORKFLOW_STATUS_LABELS[activeLog.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span>Phiên bản v{activeLog.version}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">
                    {activeLog.packageName || activeProject?.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Người lập: {activeLog.authorName || 'Cần bổ sung'} · Người kiểm tra: {activeLog.reviewerName || 'Chưa kiểm tra'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canWriteFieldData && activeLog.status !== 'phat_hanh' && (
                    <button
                      type="button"
                      onClick={() => startEditLog(activeLog)}
                      className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      Chỉnh sửa
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={async () => {
                      setExporting(true);
                      try {
                        await onExportLogPdf(activeLog);
                      } finally {
                        setExporting(false);
                      }
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68] disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {exporting ? 'Đang xuất PDF...' : 'Xuất PDF A4'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="text-xs text-slate-500 block">Thời tiết</span>
                  <span className="font-medium text-slate-900">{activeLog.weather || 'Cần bổ sung'}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Nhiệt độ</span>
                  <span className="font-medium text-slate-900">{activeLog.temperature || 'Cần bổ sung'}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Điều kiện mặt bằng</span>
                  <span className="font-medium text-slate-900">{activeLog.siteCondition || 'Cần bổ sung'}</span>
                </div>
              </div>

              {/* Entries */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">1. Công việc, khối lượng, nhân lực & thiết bị</h3>
                {activeLog.entries.length === 0 ? (
                  <p className="text-sm text-slate-500">Chưa ghi nhận công việc nào trong ngày (Cần bổ sung).</p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                    {activeLog.entries.map((e) => (
                      <div key={e.id} className="p-4 space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{e.workName}</span>
                          <span className="font-mono text-xs font-semibold text-[#0F294A] tabular-nums">
                            KL thực tế: {e.actualQty != null ? `${e.actualQty} ${e.unit}` : 'Cần bổ sung'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {e.categoryName} · Vị trí: {[e.zone, e.floor, e.axis].filter(Boolean).join(' / ') || 'Cần bổ sung'}
                        </p>
                        <p className="text-xs text-slate-600">
                          Nhân lực: {e.laborCount != null ? `${e.laborCount} người` : 'Cần bổ sung'} ({e.teamName || 'Chưa rõ tổ đội'}) · Thiết bị: {e.equipment || 'Cần bổ sung'}
                        </p>
                        <p className="text-xs text-slate-600">Vật liệu: {e.materials || 'Cần bổ sung'}</p>
                        {e.plannedEstimateQty != null && (
                          <p className="text-xs text-slate-500 italic">
                            Ước tính/Kế hoạch tham khảo riêng: {e.plannedEstimateQty} {e.unit} ({e.estimateSource})
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Issues */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">2. Sự cố, an toàn & biện pháp xử lý</h3>
                {activeLog.issues.length === 0 ? (
                  <p className="text-sm text-slate-500">Không có sự cố phát sinh.</p>
                ) : (
                  <div className="space-y-2">
                    {activeLog.issues.map((iss) => (
                      <div key={iss.id} className="border border-slate-200 rounded-xl p-3.5 flex items-start gap-2.5">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${iss.resolved ? 'text-emerald-600' : 'text-amber-600'}`}
                        />
                        <div className="text-xs space-y-1">
                          <p className="font-semibold text-slate-900">
                            [{iss.resolved ? 'Đã xử lý' : 'Chưa xử lý'}] {iss.description}
                          </p>
                          <p className="text-slate-600">Biện pháp: {iss.actionTaken || 'Cần bổ sung'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Stakeholder notes */}
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900">3. Kiến nghị của các bên & Ý kiến giải quyết</h3>
                <p className="text-sm text-slate-700 whitespace-pre-wrap bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  {activeLog.stakeholderNotes || 'Chưa ghi nhận kiến nghị.'}
                </p>
              </div>

              {/* Attached photos */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#0F294A]" />
                  4. Ảnh hiện trường liên kết ({activeLog.photoIds.length})
                </h3>
                {activeLog.photoIds.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa gắn ảnh vào nhật ký này.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {activeLog.photoIds.map((pid) => {
                      const p = media.find((m) => m.id === pid);
                      if (!p) return null;
                      return (
                        <div key={p.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                          <img
                            src={p.annotatedUrl || p.previewUrl || p.originalUrl}
                            alt={p.caption || p.originalFileName}
                            referrerPolicy="no-referrer"
                            className="w-full h-32 object-cover"
                          />
                          <div className="p-2 text-xs">
                            <p className="font-semibold text-slate-900 truncate">{p.originalFileName}</p>
                            <p className="text-slate-600 line-clamp-2 mt-0.5">{p.caption || 'Chưa có chú thích'}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Revision history */}
              {activeLog.revisionHistory.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">Lịch sử chỉnh sửa</h4>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {activeLog.revisionHistory.map((h, i) => (
                      <li key={i} className="font-mono">
                        v{h.version} · {h.at.slice(0, 16).replace('T', ' ')} · {h.by} — {h.action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <FileText className="w-9 h-9 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">Chưa có nhật ký thi công nào cho dự án này.</p>
              {canWriteFieldData && (
                <button
                  type="button"
                  onClick={startNewLog}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-lg"
                >
                  Tạo nhật ký đầu tiên
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
