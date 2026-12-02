import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar as CalendarIcon,
  Copy,
  Edit3,
  Folder,
  FolderPlus,
  Grid,
  List,
  MoveRight,
  PenTool,
  Search,
  Clock,
} from 'lucide-react';
import type { CustomFolder, MediaAsset, MediaDocType, Project } from '../types/construction';
import { DOC_TYPE_LABELS } from '../utils/constructionRules';
import { PhotoAnnotatorModal } from './PhotoAnnotatorModal';

interface MediaLibraryViewProps {
  activeProject: Project | null;
  media: MediaAsset[];
  customFolders: CustomFolder[];
  canWriteFieldData: boolean;
  onCreateFolder: (path: string) => Promise<void>;
  onRenameFolder: (oldPath: string, newPath: string) => Promise<void>;
  onMoveMedia: (mediaId: string, newFolderPath: string) => Promise<void>;
  onSaveAnnotatedCopy: (mediaId: string, dataUrl: string) => Promise<void>;
  onExportZip: (filteredMedia: MediaAsset[]) => Promise<void>;
}

type ViewMode = 'tree' | 'album' | 'list' | 'timeline' | 'calendar';

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  activeProject,
  media,
  customFolders,
  canWriteFieldData,
  onCreateFolder,
  onRenameFolder,
  onMoveMedia,
  onSaveAnnotatedCopy,
  onExportZip,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('tree');
  const [search, setSearch] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<string>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState('');
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState('');
  const [movingMedia, setMovingMedia] = useState<MediaAsset | null>(null);
  const [moveTargetFolder, setMoveTargetFolder] = useState('');
  const [annotatingMedia, setAnnotatingMedia] = useState<MediaAsset | null>(null);
  const [exportingZip, setExportingZip] = useState(false);

  // Collect all unique folder paths (canonical + user-created)
  const allFolders = useMemo(() => {
    const set = new Set<string>();
    for (const f of customFolders) set.add(f.path);
    for (const m of media) set.add(m.folderPath);
    return Array.from(set).sort();
  }, [customFolders, media]);

  // Duplicate detection by sha256
  const duplicateHashes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of media) {
      if (m.sha256) counts.set(m.sha256, (counts.get(m.sha256) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [h, c] of counts.entries()) {
      if (c > 1) dups.add(h);
    }
    return dups;
  }, [media]);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (selectedFolder !== 'all' && m.folderPath !== selectedFolder) return false;
      if (docTypeFilter !== 'all' && m.docType !== docTypeFilter) return false;
      if (showDuplicatesOnly && !duplicateHashes.has(m.sha256)) return false;
      if (!q) return true;
      return (
        m.originalFileName.toLowerCase().includes(q) ||
        m.caption.toLowerCase().includes(q) ||
        m.categoryName.toLowerCase().includes(q) ||
        m.workItemName.toLowerCase().includes(q) ||
        m.workDate.includes(q) ||
        m.folderPath.toLowerCase().includes(q)
      );
    });
  }, [media, selectedFolder, docTypeFilter, showDuplicatesOnly, duplicateHashes, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, MediaAsset[]>();
    for (const m of filteredMedia) {
      const list = map.get(m.workDate) || [];
      list.push(m);
      map.set(m.workDate, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredMedia]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ảnh hiện trường & Kho thư mục</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Cây thư mục chuẩn: Dự án / Hạng mục / YYYY-MM-DD / Loại tài liệu. Đổi tên hay di chuyển không làm mất liên kết nhật ký/biên bản.
          </p>
        </div>

        <button
          type="button"
          disabled={exportingZip || filteredMedia.length === 0}
          onClick={async () => {
            setExportingZip(true);
            try {
              await onExportZip(filteredMedia);
            } finally {
              setExportingZip(false);
            }
          }}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Archive className="w-4 h-4" />
          {exportingZip ? 'Đang nén ZIP...' : `Tải hồ sơ ZIP (${filteredMedia.length})`}
        </button>
      </div>

      {/* Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên tệp, hạng mục, ngày thi công, chú thích..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          <select
            aria-label="Lọc loại tài liệu"
            value={docTypeFilter}
            onChange={(e) => setDocTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="all">Tất cả loại tài liệu</option>
            {(Object.keys(DOC_TYPE_LABELS) as MediaDocType[]).map((k) => (
              <option key={k} value={k}>
                {DOC_TYPE_LABELS[k]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowDuplicatesOnly((v) => !v)}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border ${
              showDuplicatesOnly
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
            File trùng ({duplicateHashes.size})
          </button>

          {/* View Mode Segmented Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {[
              { id: 'tree', label: 'Thư mục', icon: Folder },
              { id: 'album', label: 'Album', icon: Grid },
              { id: 'timeline', label: 'Dòng thời gian', icon: Clock },
              { id: 'calendar', label: 'Lịch', icon: CalendarIcon },
              { id: 'list', label: 'Danh sách', icon: List },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id as ViewMode)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                    viewMode === m.id ? 'bg-white text-[#0F294A] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Create new folder */}
        {canWriteFieldData && activeProject && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
            <FolderPlus className="w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={newFolderInput}
              onChange={(e) => setNewFolderInput(e.target.value)}
              placeholder={`Tạo thư mục mới (VD: ${activeProject.code}/Thí nghiệm vật liệu/2026-03)`}
              className="flex-1 min-w-[240px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newFolderInput.trim()) return;
                await onCreateFolder(newFolderInput.trim());
                setNewFolderInput('');
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F294A] rounded-lg"
            >
              Tạo thư mục
            </button>
          </div>
        )}
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Folder Tree when in tree mode (or always visible on lg) */}
        {viewMode === 'tree' && (
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Cây thư mục ({allFolders.length})</span>
              <button
                type="button"
                onClick={() => setSelectedFolder('all')}
                className="text-xs font-semibold text-[#0F294A] hover:underline"
              >
                Hiện tất cả
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {allFolders.map((folderPath) => {
                const count = media.filter((m) => m.folderPath === folderPath).length;
                const isSel = selectedFolder === folderPath;
                return (
                  <div
                    key={folderPath}
                    className={`px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                      isSel ? 'bg-[#0F294A]/5 font-semibold text-[#0F294A]' : 'text-slate-700'
                    }`}
                  >
                    {renamingFolder === folderPath ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameTarget}
                          onChange={(e) => setRenameTarget(e.target.value)}
                          className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (renameTarget.trim() && renameTarget.trim() !== folderPath) {
                              await onRenameFolder(folderPath, renameTarget.trim());
                            }
                            setRenamingFolder(null);
                          }}
                          className="px-2 py-1 bg-[#0F294A] text-white rounded text-[11px]"
                        >
                          Lưu
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedFolder(folderPath)}
                          className="text-left flex-1 min-w-0 truncate flex items-center gap-2"
                        >
                          <Folder className="w-3.5 h-3.5 text-[#0F294A] shrink-0" />
                          <span className="truncate">{folderPath}</span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">{count}</span>
                          {canWriteFieldData && (
                            <button
                              type="button"
                              aria-label={`Đổi tên thư mục ${folderPath}`}
                              onClick={() => {
                                setRenamingFolder(folderPath);
                                setRenameTarget(folderPath);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Right Media Display */}
        <div className={viewMode === 'tree' ? 'lg:col-span-8' : 'lg:col-span-12'}>
          {filteredMedia.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              Không có ảnh hoặc tài liệu nào khớp bộ lọc hiện tại.
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="p-3">Ảnh / Tên tệp gốc</th>
                    <th className="p-3">Ngày thi công / Ngày chụp</th>
                    <th className="p-3">Thư mục & Hạng mục</th>
                    <th className="p-3">Người tải</th>
                    <th className="p-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMedia.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={m.annotatedUrl || m.previewUrl || m.originalUrl}
                            alt={m.originalFileName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 object-cover rounded border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate max-w-[200px]">
                              {m.originalFileName}
                            </p>
                            <p className="text-slate-500 truncate max-w-[220px]">{m.caption || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-mono tabular-nums text-slate-700">
                        <div>TC: {m.workDate}</div>
                        <div className="text-slate-400">
                          Chụp: {m.capturedAt ? m.capturedAt.slice(0, 16) : 'Không có EXIF'}
                        </div>
                      </td>
                      <td className="p-3 text-slate-600 max-w-[260px]">
                        <div className="truncate">{m.folderPath}</div>
                        <div className="text-slate-400">{DOC_TYPE_LABELS[m.docType]}</div>
                      </td>
                      <td className="p-3 text-slate-600">{m.uploadedByName}</td>
                      <td className="p-3 text-right whitespace-nowrap">
                        {canWriteFieldData && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAnnotatingMedia(m)}
                              className="px-2 py-1 border border-slate-300 rounded text-slate-700 hover:bg-slate-100"
                            >
                              Chú thích
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMovingMedia(m);
                                setMoveTargetFolder(m.folderPath);
                              }}
                              className="px-2 py-1 border border-slate-300 rounded text-slate-700 hover:bg-slate-100"
                            >
                              Di chuyển
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : viewMode === 'timeline' || viewMode === 'calendar' ? (
            <div className="space-y-5">
              {groupedByDate.map(([dateKey, items]) => (
                <div key={dateKey} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="font-mono font-bold text-sm text-[#0F294A] tabular-nums">
                      Ngày thi công: {dateKey}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">{items.length} ảnh / tài liệu</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {items.map((m) => (
                      <div key={m.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                        <img
                          src={m.annotatedUrl || m.previewUrl || m.originalUrl}
                          alt={m.caption || m.originalFileName}
                          referrerPolicy="no-referrer"
                          className="w-full h-40 object-cover"
                        />
                        <div className="p-3 space-y-1 text-xs">
                          <div className="font-semibold text-slate-900 truncate">{m.originalFileName}</div>
                          <div className="text-slate-600">{m.categoryName} · {DOC_TYPE_LABELS[m.docType]}</div>
                          <p className="text-slate-600 line-clamp-2">{m.caption || 'Không có chú thích'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredMedia.map((m) => {
                const isDup = duplicateHashes.has(m.sha256);
                return (
                  <div key={m.id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={m.annotatedUrl || m.previewUrl || m.originalUrl}
                        alt={m.caption || m.originalFileName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono tabular-nums font-semibold text-[#0F294A]">{m.workDate}</span>
                        <span>{DOC_TYPE_LABELS[m.docType]}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 truncate">{m.originalFileName}</p>
                      <p className="text-xs text-slate-600 line-clamp-2 flex-1">
                        {m.caption || m.batchNote || 'Chưa có chú thích'}
                      </p>
                      <div className="text-[11px] text-slate-500 space-y-0.5 pt-1 border-t border-slate-100">
                        <div className="truncate">Thư mục: {m.folderPath}</div>
                        <div>
                          Chụp: {m.capturedAt ? m.capturedAt.slice(0, 16) : 'Trống (không có metadata)'}
                          {m.annotatedUrl ? ' · Có bản sao chú thích' : ''}
                          {isDup ? ' · Trùng file SHA-256' : ''}
                        </div>
                      </div>
                      {canWriteFieldData && (
                        <div className="flex items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setAnnotatingMedia(m)}
                            className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            Khoanh vùng / Dấu ngày
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMovingMedia(m);
                              setMoveTargetFolder(m.folderPath);
                            }}
                            className="min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                          >
                            <MoveRight className="w-3.5 h-3.5" />
                            Chuyển
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Move File Modal */}
      {movingMedia && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-slate-900">Di chuyển tệp sang thư mục khác</h3>
            <p className="text-xs text-slate-600">
              Tệp <strong>{movingMedia.originalFileName}</strong> giữ nguyên ID ổn định ({movingMedia.id}) nên mọi liên kết trong nhật ký và biên bản đều không bị ảnh hưởng.
            </p>
            <input
              type="text"
              value={moveTargetFolder}
              onChange={(e) => setMoveTargetFolder(e.target.value)}
              list="existing-folder-paths"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <datalist id="existing-folder-paths">
              {allFolders.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovingMedia(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 rounded-lg"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (moveTargetFolder.trim()) {
                    await onMoveMedia(movingMedia.id, moveTargetFolder.trim());
                  }
                  setMovingMedia(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-lg"
              >
                Xác nhận di chuyển
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-destructive Photo Annotator Modal */}
      {annotatingMedia && (
        <PhotoAnnotatorModal
          media={annotatingMedia}
          onClose={() => setAnnotatingMedia(null)}
          onSaveAnnotated={onSaveAnnotatedCopy}
        />
      )}
    </div>
  );
};
