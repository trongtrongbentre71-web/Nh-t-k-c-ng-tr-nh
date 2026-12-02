import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CloudOff,
  MapPin,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  MediaDocType,
  OfflineDraftItem,
  Project,
  WorkItem,
} from '../types/construction';
import {
  buildCanonicalFolderPath,
  DOC_TYPE_LABELS,
  getTodayHoChiMinh,
} from '../utils/constructionRules';

interface PendingPhotoItem {
  clientId: string;
  file: File;
  previewUrl: string;
  caption: string;
  docType: MediaDocType;
  sha256: string;
  progress: number;
  status: 'ready' | 'uploading' | 'done' | 'error';
  errorMsg?: string;
}

interface TodayCaptureViewProps {
  projects: Project[];
  activeProject: Project | null;
  workItems: WorkItem[];
  lastUsedWorkItemId: string;
  canWriteFieldData: boolean;
  offlineQueue: OfflineDraftItem[];
  isOnline: boolean;
  onSelectProject: (projectId: string) => void;
  onUploadAndLinkBatch: (params: {
    projectId: string;
    workItemId: string;
    categoryName: string;
    workItemName: string;
    workDate: string;
    zone: string;
    contractor: string;
    assignee: string;
    locationText: string;
    batchNote: string;
    saveAsDraftOnly: boolean;
    items: Array<{
      clientId: string;
      file: File;
      caption: string;
      docType: MediaDocType;
      sha256: string;
    }>;
    onProgress: (clientId: string, pct: number, status: 'uploading' | 'done' | 'error', err?: string) => void;
  }) => Promise<void>;
  onSaveOfflineDraft: (drafts: OfflineDraftItem[]) => void;
  onSyncOfflineQueue: () => Promise<void>;
  onRemoveOfflineItem: (localId: string) => void;
}

async function computeFileSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (crypto?.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback_${file.name}_${file.size}_${file.lastModified}`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const TodayCaptureView: React.FC<TodayCaptureViewProps> = ({
  projects,
  activeProject,
  workItems,
  lastUsedWorkItemId,
  canWriteFieldData,
  offlineQueue,
  isOnline,
  onSelectProject,
  onUploadAndLinkBatch,
  onSaveOfflineDraft,
  onSyncOfflineQueue,
  onRemoveOfflineItem,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedWorkItemId, setSelectedWorkItemId] = useState(lastUsedWorkItemId || '');
  const [workDate, setWorkDate] = useState(getTodayHoChiMinh());
  const [defaultDocType, setDefaultDocType] = useState<MediaDocType>('anh_trong');
  const [zone, setZone] = useState('');
  const [contractor, setContractor] = useState('');
  const [assignee, setAssignee] = useState('');
  const [locationText, setLocationText] = useState('');
  const [batchNote, setBatchNote] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhotoItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (workItems.length === 0) {
      setSelectedWorkItemId('');
      return;
    }
    const found = workItems.find((w) => w.id === selectedWorkItemId || w.id === lastUsedWorkItemId);
    if (found) {
      setSelectedWorkItemId(found.id);
    } else {
      setSelectedWorkItemId(workItems[0].id);
    }
  }, [workItems, lastUsedWorkItemId]);

  const activeWorkItem = workItems.find((w) => w.id === selectedWorkItemId) || null;

  useEffect(() => {
    if (activeWorkItem) {
      setZone([activeWorkItem.zone, activeWorkItem.floor, activeWorkItem.axis].filter(Boolean).join(' / '));
      setContractor(activeWorkItem.contractor || '');
      setAssignee(activeWorkItem.assignee || '');
    }
  }, [activeWorkItem?.id]);

  const previewFolder = activeProject
    ? buildCanonicalFolderPath({
        projectCodeOrName: activeProject.code || activeProject.name,
        categoryName: activeWorkItem?.categoryName || 'Chưa chọn hạng mục',
        workDate,
        docType: defaultDocType,
      })
    : '';

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added: PendingPhotoItem[] = [];
    for (const file of files) {
      const sha256 = await computeFileSha256(file);
      const previewUrl = URL.createObjectURL(file);
      added.push({
        clientId: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        caption: '',
        docType: defaultDocType,
        sha256,
        progress: 0,
        status: 'ready',
      });
    }
    setPendingPhotos((prev) => [...prev, ...added]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setFeedback({ type: 'err', text: 'Trình duyệt không hỗ trợ định vị GPS.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationText(
          `${pos.coords.latitude.toFixed(5)}° N, ${pos.coords.longitude.toFixed(5)}° E`,
        );
      },
      () => {
        setFeedback({ type: 'err', text: 'Không lấy được vị trí GPS (người dùng từ chối hoặc không có tín hiệu).' });
      },
      { timeout: 8000 },
    );
  };

  const handleSave = async (saveAsDraftOnly: boolean) => {
    if (!activeProject) {
      setFeedback({ type: 'err', text: 'Vui lòng chọn dự án trước khi lưu.' });
      return;
    }
    if (!canWriteFieldData) {
      setFeedback({ type: 'err', text: 'Vai trò hiện tại chỉ có quyền xem, không thể ghi nhận ảnh.' });
      return;
    }
    if (pendingPhotos.length === 0 && !batchNote.trim()) {
      setFeedback({ type: 'err', text: 'Hãy chọn ít nhất 1 ảnh hiện trường hoặc nhập ghi chú công việc.' });
      return;
    }

    setFeedback(null);

    // Offline path: save to local device queue with explicit "Chưa đồng bộ" status
    if (!isOnline) {
      const drafts: OfflineDraftItem[] = [];
      for (const p of pendingPhotos) {
        const dataUrl = await fileToDataUrl(p.file);
        drafts.push({
          localId: p.clientId,
          projectId: activeProject.id,
          workDate,
          categoryName: activeWorkItem?.categoryName || 'Hạng mục chung',
          workItemId: activeWorkItem?.id || '',
          workItemName: activeWorkItem?.workName || '',
          docType: p.docType,
          zone,
          contractor,
          assignee,
          batchNote,
          caption: p.caption,
          originalFileName: p.file.name,
          dataUrl,
          sha256: p.sha256,
          createdAt: new Date().toISOString(),
          retryCount: 0,
        });
      }
      onSaveOfflineDraft(drafts);
      setPendingPhotos([]);
      setBatchNote('');
      setFeedback({
        type: 'ok',
        text: `Đang mất mạng: đã lưu ${drafts.length} mục vào hàng đợi thiết bị (trạng thái "Chưa đồng bộ"). Hệ thống sẽ đồng bộ khi có mạng.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const itemsToSend = pendingPhotos.filter((p) => p.status !== 'done');
      await onUploadAndLinkBatch({
        projectId: activeProject.id,
        workItemId: activeWorkItem?.id || '',
        categoryName: activeWorkItem?.categoryName || 'Hạng mục chung',
        workItemName: activeWorkItem?.workName || '',
        workDate,
        zone,
        contractor,
        assignee,
        locationText,
        batchNote,
        saveAsDraftOnly,
        items: itemsToSend.map((p) => ({
          clientId: p.clientId,
          file: p.file,
          caption: p.caption,
          docType: p.docType,
          sha256: p.sha256,
        })),
        onProgress: (clientId, pct, status, err) => {
          setPendingPhotos((prev) =>
            prev.map((item) =>
              item.clientId === clientId ? { ...item, progress: pct, status, errorMsg: err } : item,
            ),
          );
        },
      });

      setPendingPhotos((prev) => {
        const failed = prev.filter((p) => p.status === 'error');
        if (failed.length === 0) {
          setBatchNote('');
          setFeedback({
            type: 'ok',
            text: saveAsDraftOnly
              ? 'Đã lưu nháp ảnh và phân loại tự động vào thư mục. Bạn có thể bổ sung chi tiết sau.'
              : 'Đã tải ảnh thành công, tự sắp xếp vào đúng thư mục ngày thi công và liên kết vào nhật ký.',
          });
        } else {
          setFeedback({
            type: 'err',
            text: `Có ${failed.length} ảnh tải lỗi. Bấm "Thử lại ảnh lỗi" — hệ thống dùng ID ổn định nên sẽ không tạo bản ghi trùng.`,
          });
        }
        return failed;
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lưu ghi nhận thất bại.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ghi nhận hiện trường hôm nay</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Chọn dự án → hạng mục → chụp/chọn nhiều ảnh → ghi chú → lưu tự động vào thư mục & nhật ký.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-600 tabular-nums">
          Múi giờ nghiệp vụ: Asia/Ho_Chi_Minh
        </div>
      </div>

      {/* Clear Confirmation Banner of Remembered Project & Work Item */}
      {activeProject && (
        <div className="bg-[#0F294A] text-white rounded-2xl p-4 sm:p-5 space-y-1.5">
          <div className="text-xs text-sky-200 font-medium">
            Đang ghi nhận vào dự án & hạng mục (vui lòng kiểm tra trước khi lưu)
          </div>
          <div className="text-base font-bold">
            {activeProject.code} — {activeProject.name}
          </div>
          <div className="text-xs text-slate-200">
            Hạng mục: <strong>{activeWorkItem ? `${activeWorkItem.categoryName} / ${activeWorkItem.workName}` : 'Chưa chọn công tác'}</strong>
          </div>
          <div className="text-xs font-mono text-sky-200 pt-1 break-all">
            Thư mục tự động: {previewFolder}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2.5 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Capture Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="today-project" className="block text-xs font-semibold text-slate-700 mb-1.5">
              1. Dự án công trình
            </label>
            <select
              id="today-project"
              value={activeProject?.id || ''}
              onChange={(e) => onSelectProject(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="today-workitem" className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. Hạng mục / Công tác
            </label>
            <select
              id="today-workitem"
              value={selectedWorkItemId}
              onChange={(e) => setSelectedWorkItemId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            >
              {workItems.length === 0 ? (
                <option value="">Chưa có công tác — sẽ lưu vào Hạng mục chung</option>
              ) : (
                workItems.map((wi) => (
                  <option key={wi.id} value={wi.id}>
                    [{wi.categoryGroup}] {wi.categoryName} — {wi.workName}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="today-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              3. Ngày thi công xác nhận (không tự đồng nhất với ngày tải lên)
            </label>
            <input
              id="today-date"
              type="date"
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl"
            />
          </div>

          <div>
            <label htmlFor="today-doctype" className="block text-xs font-semibold text-slate-700 mb-1.5">
              4. Phân loại ảnh mặc định cho đợt tải
            </label>
            <select
              id="today-doctype"
              value={defaultDocType}
              onChange={(e) => setDefaultDocType(e.target.value as MediaDocType)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
            >
              {(['anh_truoc', 'anh_trong', 'anh_sau', 'anh_van_de'] as MediaDocType[]).map((dt) => (
                <option key={dt} value={dt}>
                  {DOC_TYPE_LABELS[dt]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Context metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Vị trí (Khu / Tầng / Trục)</label>
            <input
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="VD: Tầng 2 — Trục A-D"
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nhà thầu / Tổ đội</label>
            <input
              type="text"
              value={contractor}
              onChange={(e) => setContractor(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Người phụ trách</label>
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleGetLocation}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <MapPin className="w-4 h-4 text-[#0F294A]" />
            Gắn tọa độ GPS (nếu cho phép)
          </button>
          {locationText && (
            <span className="text-xs font-mono text-slate-600">Vị trí: {locationText}</span>
          )}
        </div>

        {/* Multi-photo upload zone */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              5. Chọn nhiều ảnh hiện trường (hỗ trợ chụp trực tiếp trên điện thoại)
            </label>
            <span className="text-xs text-slate-500">Giữ nguyên ảnh gốc · Tự phát hiện file trùng SHA-256</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleSelectFiles}
            className="hidden"
            id="field-photo-upload"
          />
          <button
            type="button"
            disabled={!canWriteFieldData}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[112px] border-2 border-dashed border-slate-300 hover:border-[#0F294A] rounded-2xl bg-slate-50/70 flex flex-col items-center justify-center gap-2 p-5 transition-colors disabled:opacity-50"
          >
            <Camera className="w-7 h-7 text-[#0F294A]" />
            <span className="text-sm font-semibold text-slate-900">
              Chạm để chụp ảnh hoặc chọn nhiều ảnh từ máy
            </span>
            <span className="text-xs text-slate-500">
              Hỗ trợ JPG, PNG, WEBP (tối đa 20MB / ảnh)
            </span>
          </button>

          {pendingPhotos.length > 0 && (
            <div className="space-y-3 pt-1">
              {pendingPhotos.map((item) => (
                <div
                  key={item.clientId}
                  className="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-3 bg-white"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-full sm:w-28 h-24 object-cover rounded-lg border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {item.file.name} ({Math.round(item.file.size / 1024)} KB)
                      </p>
                      <button
                        type="button"
                        aria-label={`Xóa ảnh ${item.file.name}`}
                        onClick={() =>
                          setPendingPhotos((prev) => prev.filter((p) => p.clientId !== item.clientId))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={item.docType}
                        onChange={(e) =>
                          setPendingPhotos((prev) =>
                            prev.map((p) =>
                              p.clientId === item.clientId
                                ? { ...p, docType: e.target.value as MediaDocType }
                                : p,
                            ),
                          )
                        }
                        className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {(['anh_truoc', 'anh_trong', 'anh_sau', 'anh_van_de'] as MediaDocType[]).map(
                          (dt) => (
                            <option key={dt} value={dt}>
                              {DOC_TYPE_LABELS[dt]}
                            </option>
                          ),
                        )}
                      </select>
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) =>
                          setPendingPhotos((prev) =>
                            prev.map((p) =>
                              p.clientId === item.clientId ? { ...p, caption: e.target.value } : p,
                            ),
                          )
                        }
                        placeholder="Chú thích riêng cho ảnh này..."
                        className="sm:col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    {item.status === 'uploading' && (
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-[#0F294A] h-full transition-all"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}
                    {item.status === 'error' && (
                      <p className="text-xs text-red-700">Lỗi tải lên: {item.errorMsg}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Batch note */}
        <div>
          <label htmlFor="today-batch-note" className="block text-xs font-semibold text-slate-700 mb-1.5">
            6. Ghi chú chung cho cả đợt tải (tự động đưa vào bản nháp nhật ký ngày {workDate})
          </label>
          <textarea
            id="today-batch-note"
            rows={3}
            value={batchNote}
            onChange={(e) => setBatchNote(e.target.value)}
            placeholder="VD: Hoàn thiện buộc cốt thép lớp trên sàn T2 trục A-C, đang vệ sinh mặt sàn trước khi mời TVGS nghiệm thu..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
          />
        </div>

        {/* Primary CTA Buttons (Large touch targets >= 48px) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={submitting || !canWriteFieldData}
            onClick={() => handleSave(true)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            Lưu nháp bổ sung sau
          </button>
          <button
            type="button"
            disabled={submitting || !canWriteFieldData}
            onClick={() => handleSave(false)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68] disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {submitting
              ? 'Đang tải & phân loại...'
              : pendingPhotos.some((p) => p.status === 'error')
                ? 'Thử lại ảnh lỗi (không trùng)'
                : isOnline
                  ? 'Lưu & Liên kết nhật ký'
                  : 'Lưu hàng đợi Offline'}
          </button>
        </div>
      </div>

      {/* Offline Queue Section */}
      {offlineQueue.length > 0 && (
        <div className="bg-white border border-amber-300 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CloudOff className="w-5 h-5 text-amber-700" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Hàng đợi trên thiết bị — Trạng thái: Chưa đồng bộ ({offlineQueue.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Lưu ý: Trình duyệt không đảm bảo tải nền khi đóng ứng dụng. Hãy bấm đồng bộ khi có mạng.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!isOnline || syncing}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncOfflineQueue();
                } finally {
                  setSyncing(false);
                }
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-xl disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {offlineQueue.map((q) => (
              <div key={q.localId} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{q.originalFileName}</p>
                  <p className="text-slate-500">
                    Ngày {q.workDate} · {q.categoryName} · Trạng thái: <strong className="text-amber-700">Chưa đồng bộ</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveOfflineItem(q.localId)}
                  className="text-slate-400 hover:text-red-600 p-2"
                  aria-label={`Xóa mục chờ đồng bộ ${q.originalFileName}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
