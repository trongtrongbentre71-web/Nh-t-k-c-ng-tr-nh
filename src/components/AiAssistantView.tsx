import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AcceptanceRecord,
  AiChatMessage,
  DailyLog,
  MediaAsset,
  Project,
  WorkItem,
} from '../types/construction';
import { authFetch } from '../services/firestoreRepo';

interface AiAssistantViewProps {
  activeProject: Project | null;
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  acceptances: AcceptanceRecord[];
  media: MediaAsset[];
  geminiConfigured: boolean;
  canWriteFieldData: boolean;
  onCreateDraftLogFromAi: (aiText: string, photoIds: string[]) => Promise<void>;
}

const QUICK_PROMPTS = [
  'Mô tả công việc đang thấy trong các ảnh đã chọn và liệt kê thông tin còn thiếu cần bổ sung.',
  'Soạn dự thảo nhật ký thi công từ các ảnh và dữ liệu dự án hôm nay (đánh dấu "Cần bổ sung" chỗ thiếu).',
  'Kiểm tra hồ sơ nghiệm thu các công tác trong dự án còn thiếu tài liệu nào theo checklist?',
  'Tổng hợp các tồn tại chưa xử lý và công việc quá hạn cần ưu tiên ngay.',
];

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  activeProject,
  workItems,
  dailyLogs,
  acceptances,
  media,
  geminiConfigured,
  canWriteFieldData,
  onCreateDraftLogFromAi,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [uploadedImages, setUploadedImages] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImages((prev) => [
          ...prev.slice(0, 2),
          { name: file.name, dataUrl: String(reader.result || '') },
        ]);
      };
      reader.readAsDataURL(file);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSend = async (customPrompt?: string) => {
    const text = (customPrompt ?? input).trim();
    if (!text || !activeProject) return;
    setError('');
    setSavedNotice('');

    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      attachedPhotoIds: [...selectedPhotoIds],
      uploadedImages: uploadedImages.map((u) => ({ name: u.name, previewUrl: u.dataUrl })),
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const attachedPhotos = media.filter((m) => selectedPhotoIds.includes(m.id));
      const res = await authFetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: activeProject.id,
          prompt: text,
          projectPhotos: attachedPhotos.map((p) => ({
            id: p.id,
            originalFileName: p.originalFileName,
            originalUrl: p.originalUrl,
            annotatedUrl: p.annotatedUrl,
            workDate: p.workDate,
            categoryName: p.categoryName,
            caption: p.caption,
          })),
          uploadedImages,
          projectContext: {
            project: {
              code: activeProject.code,
              name: activeProject.name,
              packageName: activeProject.packageName,
              investor: activeProject.investor,
              supervisor: activeProject.supervisor,
            },
            workItems: workItems.map((w) => ({
              categoryName: w.categoryName,
              workName: w.workName,
              zone: w.zone,
              dueDate: w.dueDate,
              status: w.status,
              missingChecklist: w.checklist
                .filter((c) => c.status !== 'da_co')
                .map((c) => `${c.docName} (${c.sourceLabel}, trạng thái: ${c.status})`),
            })),
            dailyLogs: dailyLogs.slice(0, 6).map((l) => ({
              workDate: l.workDate,
              weather: l.weather,
              entriesCount: l.entries.length,
              openIssues: l.issues.filter((i) => !i.resolved).map((i) => i.description),
              stakeholderNotes: l.stakeholderNotes,
            })),
            acceptances: acceptances.map((a) => ({
              recordNo: a.recordNo,
              title: a.title,
              recordDate: a.recordDate,
              workflowStatus: a.workflowStatus,
              signatureStatus: a.signatureStatus,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể kết nối trợ lý AI.');
      }

      const aiMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.text || 'Không có phản hồi.',
        attachedPhotoIds: [...selectedPhotoIds],
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
      setUploadedImages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi gọi trợ lý AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Trợ lý AI hiện trường (Hỏi đáp kèm ảnh)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Giới hạn chặt trong dữ liệu dự án <strong>{activeProject?.code}</strong>. AI không tự kết luận đạt nghiệm thu hay tự sửa hồ sơ đã phát hành.
          </p>
        </div>
        <span className={`text-xs font-semibold ${geminiConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
          {geminiConfigured ? 'Gemini API phía máy chủ: Đã sẵn sàng' : 'Gemini API: Chưa kết nối'}
        </span>
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 text-sm px-4 py-3 rounded-xl flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Project Photos Picker */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-800">
              Chọn ảnh từ dự án để hỏi AI ({selectedPhotoIds.length}/4)
            </h2>
            {selectedPhotoIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPhotoIds([])}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Bỏ chọn
              </button>
            )}
          </div>

          {media.length === 0 ? (
            <p className="text-xs text-slate-500">Dự án chưa có ảnh hiện trường.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto">
              {media.map((m) => {
                const picked = selectedPhotoIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedPhotoIds((prev) =>
                        picked ? prev.filter((id) => id !== m.id) : prev.length < 4 ? [...prev, m.id] : prev,
                      );
                    }}
                    className={`text-left rounded-xl overflow-hidden border-2 transition-colors ${
                      picked ? 'border-[#0F294A] bg-[#0F294A]/5' : 'border-slate-200'
                    }`}
                  >
                    <img
                      src={m.annotatedUrl || m.previewUrl || m.originalUrl}
                      alt={m.originalFileName}
                      referrerPolicy="no-referrer"
                      className="w-full h-20 object-cover"
                    />
                    <div className="p-1.5 text-[11px] truncate text-slate-700">
                      {picked ? '✓ ' : ''}{m.workDate} · {m.categoryName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-700">Nguyên tắc an toàn kỹ thuật:</p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              AI phân tách rõ điều nhìn thấy trên ảnh, dữ liệu người dùng cung cấp và gợi ý; không suy diễn kích thước, mác bê tông, hay kết luận đạt nghiệm thu chỉ từ một bức ảnh.
            </p>
          </div>
        </div>

        {/* Right: Chat Thread & Input */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[540px] overflow-hidden">
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="space-y-4 py-4">
                <div className="flex items-center gap-2 text-[#0F294A]">
                  <Sparkles className="w-5 h-5" />
                  <h2 className="text-base font-bold">Gợi ý câu hỏi nhanh cho công trường</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="text-left p-3.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:border-[#0F294A] transition-colors leading-relaxed"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#0F294A] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                    {msg.attachedPhotoIds.length > 0 && (
                      <p className={`text-[11px] mt-2 ${msg.role === 'user' ? 'text-sky-200' : 'text-slate-500'}`}>
                        Tham chiếu {msg.attachedPhotoIds.length} ảnh dự án
                      </p>
                    )}
                    {msg.role === 'assistant' && canWriteFieldData && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">
                          Nội dung dự thảo — cần kỹ sư kiểm tra trước khi lưu chính thức
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onCreateDraftLogFromAi(msg.text, msg.attachedPhotoIds);
                            setSavedNotice('Đã chuyển dự thảo sang bản nháp Nhật ký thi công hôm nay để bạn rà soát.');
                          }}
                          className="text-xs font-semibold text-[#0F294A] underline whitespace-nowrap"
                        >
                          Chuyển thành bản nháp nhật ký
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="text-xs text-slate-500 animate-pulse">
                Đang phân tích dữ liệu dự án và ảnh hiện trường...
              </div>
            )}
          </div>

          {/* Uploaded ad-hoc image previews */}
          {uploadedImages.length > 0 && (
            <div className="px-4 py-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto bg-slate-50">
              {uploadedImages.map((img, i) => (
                <div key={i} className="relative shrink-0">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="w-14 h-14 object-cover rounded-lg border border-slate-300"
                  />
                  <button
                    type="button"
                    aria-label={`Bỏ ảnh ${img.name}`}
                    onClick={() => setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-slate-900 text-white rounded-full flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 border-t border-slate-200 flex items-center gap-2 bg-white"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleUploadImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Tải ảnh lên để hỏi AI"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về ảnh hiện trường, soạn dự thảo nhật ký, rà soát hồ sơ thiếu..."
              className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-slate-300 rounded-xl"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68] disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              Gửi
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
