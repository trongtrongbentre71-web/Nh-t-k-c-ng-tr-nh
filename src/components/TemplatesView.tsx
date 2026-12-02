import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FileUp,
  Table as TableIcon,
  Upload,
} from 'lucide-react';
import type {
  AcceptanceDocKind,
  DocumentTemplate,
  Project,
  TemplateFieldMapping,
  WorkItem,
} from '../types/construction';
import {
  type ExcelColumnMapping,
  mapExcelRowsToWorkItems,
} from '../utils/constructionRules';
import { authFetch } from '../services/firestoreRepo';

interface TemplatesViewProps {
  activeProject: Project | null;
  workItems: WorkItem[];
  templates: DocumentTemplate[];
  canWriteFieldData: boolean;
  canApproveInternal: boolean;
  currentUserName: string;
  onSaveTemplate: (tpl: DocumentTemplate, isNew: boolean) => Promise<void>;
  onImportWorkItems: (
    items: Array<Omit<WorkItem, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
}

const SYSTEM_FIELD_OPTIONS = [
  { value: 'project.name', label: 'Tên dự án / Công trình' },
  { value: 'project.code', label: 'Mã dự án' },
  { value: 'project.address', label: 'Địa chỉ công trình' },
  { value: 'project.investor', label: 'Chủ đầu tư' },
  { value: 'project.supervisor', label: 'Tư vấn giám sát' },
  { value: 'project.mainContractor', label: 'Nhà thầu thi công' },
  { value: 'project.packageName', label: 'Gói thầu' },
  { value: 'project.contractNo', label: 'Số hợp đồng' },
  { value: 'record.recordNo', label: 'Số biên bản' },
  { value: 'record.recordDate', label: 'Ngày lập biên bản' },
  { value: 'record.workName', label: 'Tên công việc nghiệm thu' },
  { value: 'record.zone', label: 'Vị trí (Khu / Tầng / Trục)' },
  { value: 'record.quantityText', label: 'Khối lượng thực tế' },
  { value: 'record.designReference', label: 'Hồ sơ thiết kế & chỉ dẫn KT' },
  { value: 'record.standardsApplied', label: 'Tiêu chuẩn áp dụng' },
  { value: 'record.inspectionResults', label: 'Kết quả kiểm tra, thí nghiệm' },
  { value: 'record.conclusion', label: 'Kết luận nghiệm thu' },
  { value: 'log.workDate', label: 'Ngày thi công (Nhật ký)' },
  { value: 'log.weather', label: 'Thời tiết (Nhật ký)' },
];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  activeProject,
  workItems,
  templates,
  canWriteFieldData,
  canApproveInternal,
  currentUserName,
  onSaveTemplate,
  onImportWorkItems,
}) => {
  const [subTab, setSubTab] = useState<'thu_vien' | 'nhap_excel' | 'mau_docx'>('thu_vien');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Excel Importer State
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [excelFileName, setExcelFileName] = useState('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headerRowIndex, setHeaderRowIndex] = useState(1); // 1-indexed for user clarity
  const [columnMapping, setColumnMapping] = useState<ExcelColumnMapping>({});
  const [importingExcel, setImportingExcel] = useState(false);

  // DOCX Template Studio State
  const [docxCode, setDocxCode] = useState('BM-CDT-01');
  const [docxName, setDocxName] = useState('');
  const [docxKind, setDocxKind] = useState<AcceptanceDocKind>('bb_nghiem_thu_cv');
  const [docxVersion, setDocxVersion] = useState('v1.0');
  const [docxUploadedUrl, setDocxUploadedUrl] = useState('');
  const [docxUploadedName, setDocxUploadedName] = useState('');
  const [docxWarning, setDocxWarning] = useState('');
  const [docxMappings, setDocxMappings] = useState<TemplateFieldMapping[]>([]);
  const [inspectingDocx, setInspectingDocx] = useState(false);

  // Parse selected sheet raw rows
  const { headers, rawDataRows } = useMemo(() => {
    if (!workbook || !selectedSheet) return { headers: [] as string[], rawDataRows: [] as Record<string, unknown>[] };
    const ws = workbook.Sheets[selectedSheet];
    if (!ws) return { headers: [], rawDataRows: [] };
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const hdrIdx = Math.max(0, headerRowIndex - 1);
    const hdrRow = Array.isArray(matrix[hdrIdx]) ? matrix[hdrIdx] : [];
    const cols = hdrRow
      .map((cell, i) => String(cell ?? '').trim() || `Cột_${i + 1}`)
      .filter(Boolean);
    const dataRows: Record<string, unknown>[] = [];
    for (let r = hdrIdx + 1; r < matrix.length; r++) {
      const rowArr = Array.isArray(matrix[r]) ? matrix[r] : [];
      const hasAnyValue = rowArr.some((v) => String(v ?? '').trim() !== '');
      if (!hasAnyValue) continue;
      const obj: Record<string, unknown> = {};
      cols.forEach((col, i) => {
        obj[col] = rowArr[i] ?? '';
      });
      dataRows.push(obj);
    }
    return { headers: cols, rawDataRows: dataRows };
  }, [workbook, selectedSheet, headerRowIndex]);

  const mappedExcelRows = useMemo(() => {
    if (rawDataRows.length === 0) return [];
    return mapExcelRowsToWorkItems({
      rows: rawDataRows,
      mapping: columnMapping,
      existingWorkItems: workItems,
    });
  }, [rawDataRows, columnMapping, workItems]);

  const validImportRows = mappedExcelRows.filter((r) => r.errors.length === 0 && !r.isDuplicate);

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: 'array' });
      setWorkbook(wb);
      setExcelFileName(file.name);
      setSheetNames(wb.SheetNames);
      setSelectedSheet(wb.SheetNames[0] || '');
      setHeaderRowIndex(1);
      setColumnMapping({});
    } catch {
      setFeedback({ type: 'err', text: 'Không thể đọc tệp Excel. Hãy kiểm tra định dạng .xlsx hoặc .xls.' });
    }
  };

  const handleImportExcelConfirm = async () => {
    if (validImportRows.length === 0) {
      setFeedback({ type: 'err', text: 'Chưa có dòng hợp lệ nào để nhập. Hãy ghép tối thiểu cột Hạng mục và Công tác.' });
      return;
    }
    setImportingExcel(true);
    try {
      await onImportWorkItems(
        validImportRows.map((r) => ({
          packageName: r.packageName || activeProject?.packageName || '',
          categoryGroup: r.categoryGroup || 'BTCT',
          categoryName: r.categoryName,
          workName: r.workName,
          zone: r.zone,
          floor: r.floor,
          axis: r.axis,
          contractor: r.contractor,
          assignee: r.assignee,
          unit: r.unit,
          plannedQty: r.plannedQty,
          actualQty: null,
          startDate: r.startDate,
          dueDate: r.dueDate,
          status: 'chua_bat_dau',
          checklist: [
            {
              id: `ck_imp_${Date.now()}_${r.rowIndex}`,
              docName: 'Ảnh hiện trường & Biên bản nghiệm thu công việc',
              sourceLabel: `Nhập từ Excel (${excelFileName})`,
              isMandatory: true,
              status: 'chua_co',
              assignee: r.assignee || 'Kỹ sư hiện trường',
              dueDate: r.dueDate,
            },
          ],
        })),
      );
      setFeedback({
        type: 'ok',
        text: `Đã nhập thành công ${validImportRows.length} công tác từ file "${excelFileName}" (tự động bỏ qua các dòng lỗi hoặc trùng lặp).`,
      });
    } finally {
      setImportingExcel(false);
    }
  };

  const handleDocxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProject) return;
    setInspectingDocx(true);
    setDocxWarning('');
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('projectId', activeProject.id);
      formData.append('file', file);
      const res = await authFetch('/api/templates/inspect-docx', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể đọc tệp biểu mẫu.');
      }
      setDocxUploadedName(file.name);
      setDocxUploadedUrl(data.docxUrl || '');
      setDocxWarning(data.warning || '');
      if (!docxName) {
        setDocxName(file.name.replace(/\.(docx|pdf)$/i, ''));
      }
      const detected: string[] = Array.isArray(data.placeholders) ? data.placeholders : [];
      setDocxMappings(
        detected.map((ph) => {
          const clean = ph.replace(/^\{\{|\}\}$/g, '').toLowerCase();
          let guess = 'project.name';
          if (clean.includes('so_bien_ban')) guess = 'record.recordNo';
          else if (clean.includes('ngay')) guess = 'record.recordDate';
          else if (clean.includes('cong_viec')) guess = 'record.workName';
          else if (clean.includes('vi_tri')) guess = 'record.zone';
          else if (clean.includes('khoi_luong')) guess = 'record.quantityText';
          else if (clean.includes('ket_qua')) guess = 'record.inspectionResults';
          else if (clean.includes('ket_luan')) guess = 'record.conclusion';
          else if (clean.includes('chu_dau_tu')) guess = 'project.investor';
          else if (clean.includes('giam_sat')) guess = 'project.supervisor';
          else if (clean.includes('nha_thau')) guess = 'project.mainContractor';
          return { placeholder: ph, systemField: guess, label: ph };
        }),
      );
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Đọc tệp biểu mẫu thất bại.',
      });
    } finally {
      setInspectingDocx(false);
    }
  };

  const handleSaveCustomDocxTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !docxName.trim()) return;
    const tpl: DocumentTemplate = {
      id: `tpl_${Date.now()}`,
      projectId: activeProject.id,
      code: docxCode.trim() || 'BM-CDT',
      name: docxName.trim(),
      docKind: docxKind,
      version: docxVersion.trim() || 'v1.0',
      effectiveDate: new Date().toISOString().slice(0, 10),
      approver: '',
      approvalNote: 'Biểu mẫu tùy chỉnh vừa tải lên — cần Chỉ huy trưởng/CĐT xác nhận duyệt.',
      isApproved: false,
      requiredFields: ['recordNo', 'recordDate', 'workName'],
      docxUrl: docxUploadedUrl || undefined,
      docxFileName: docxUploadedName || undefined,
      fieldMappings: docxMappings,
      ownerId: activeProject.ownerId,
      memberUids: activeProject.memberUids,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveTemplate(tpl, true);
    setFeedback({ type: 'ok', text: `Đã lưu biểu mẫu "${tpl.code} — ${tpl.name}" vào thư viện dự án.` });
    setSubTab('thu_vien');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Thư viện Biểu mẫu, Nhập Excel & Mẫu Word</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Chuyển dữ liệu từ file Excel SG-QT-N10-v5 hoặc tải mẫu Word DOCX của Chủ đầu tư để ghép trường tự động.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
          {[
            { id: 'thu_vien', label: `Thư viện mẫu (${templates.length})`, icon: FileText },
            { id: 'nhap_excel', label: 'Nhập Excel XLSX', icon: FileSpreadsheet },
            { id: 'mau_docx', label: 'Tải & Ghép mẫu DOCX', icon: FileUp },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  subTab === t.id ? 'bg-white text-[#0F294A] shadow-xs' : 'text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2 border ${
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

      {/* TAB 1: Template Library */}
      {subTab === 'thu_vien' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bộ biểu mẫu áp dụng cho dự án {activeProject?.code}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mỗi dự án có bộ mẫu riêng. Mẫu khởi tạo luôn ghi rõ cần duyệt trước khi áp dụng chính thức.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {templates.map((tpl) => (
              <div key={tpl.id} className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F294A]">{tpl.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-600">{tpl.version}</span>
                    <span aria-hidden="true">·</span>
                    <span className={tpl.isApproved ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
                      {tpl.isApproved ? `Đã duyệt (${tpl.approver})` : 'Mẫu khởi tạo — cần duyệt trước khi áp dụng'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{tpl.name}</p>
                  <p className="text-xs text-slate-600">
                    Ngày áp dụng: {tpl.effectiveDate || 'Chưa ấn định'} · Trường bắt buộc: {tpl.requiredFields.join(', ') || 'Chưa khai báo'}
                    {tpl.docxFileName ? ` · Tệp DOCX: ${tpl.docxFileName}` : ''}
                  </p>
                  {tpl.approvalNote && <p className="text-xs text-slate-500">{tpl.approvalNote}</p>}
                </div>

                {canApproveInternal && !tpl.isApproved && (
                  <button
                    type="button"
                    onClick={() =>
                      onSaveTemplate(
                        {
                          ...tpl,
                          isApproved: true,
                          approver: currentUserName,
                          approvalNote: `Đã duyệt áp dụng cho dự án ngày ${new Date().toISOString().slice(0, 10)}.`,
                          updatedAt: new Date().toISOString(),
                        },
                        false,
                      )
                    }
                    className="min-h-[38px] px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 whitespace-nowrap shrink-0"
                  >
                    Duyệt áp dụng mẫu này
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: XLSX Importer */}
      {subTab === 'nhap_excel' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Nhập danh mục thi công từ file Excel (.xlsx / .xls)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tải lên file <code className="font-mono bg-slate-100 px-1 rounded">BIC_Group_Quan_Ly_Thi_Cong_Theo_Quy_Trinh_SG-QT-N10-v5.xlsx</code> hoặc bất kỳ bảng theo dõi Excel nào. Bạn sẽ chọn đúng Sheet, dòng tiêu đề, ghép cột và xem trước lỗi/trùng lặp trước khi nhập vào dự án.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-xs font-semibold rounded-xl hover:bg-[#163B68] cursor-pointer">
              <Upload className="w-4 h-4" />
              Chọn tệp Excel (.xlsx, .xls)
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleExcelUpload}
                className="hidden"
              />
            </label>
            {excelFileName && (
              <span className="text-xs font-medium text-slate-700">
                Đã nạp: <strong>{excelFileName}</strong> ({sheetNames.length} sheet)
              </span>
            )}
          </div>

          {workbook && (
            <div className="space-y-5 border-t border-slate-200 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">1. Chọn Sheet cần nhập</label>
                  <select
                    value={selectedSheet}
                    onChange={(e) => {
                      setSelectedSheet(e.target.value);
                      setColumnMapping({});
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {sheetNames.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    2. Dòng chứa tiêu đề cột (số thứ tự dòng trong Excel)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={headerRowIndex}
                    onChange={(e) => setHeaderRowIndex(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Column Mapping Grid */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-800">
                  3. Ghép cột Excel sang trường dữ liệu BIC Construction Hub
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  {(
                    [
                      ['categoryGroup', 'Nhóm công tác (BTCT/Thép...)'],
                      ['categoryName', 'Tên hạng mục *'],
                      ['workName', 'Tên công tác *'],
                      ['zone', 'Khu vực / Vị trí'],
                      ['floor', 'Tầng / Cao độ'],
                      ['axis', 'Trục'],
                      ['contractor', 'Nhà thầu / Tổ đội'],
                      ['assignee', 'Người phụ trách'],
                      ['unit', 'Đơn vị tính'],
                      ['plannedQty', 'Khối lượng kế hoạch'],
                      ['startDate', 'Ngày bắt đầu'],
                      ['dueDate', 'Hạn hoàn thành'],
                    ] as Array<[keyof ExcelColumnMapping, string]>
                  ).map(([fieldKey, label]) => (
                    <div key={fieldKey}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">{label}</label>
                      <select
                        value={columnMapping[fieldKey] || ''}
                        onChange={(e) =>
                          setColumnMapping((prev) => ({
                            ...prev,
                            [fieldKey]: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="">-- Không ghép --</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Table */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <TableIcon className="w-4 h-4 text-[#0F294A]" />
                    4. Xem trước kết quả kiểm tra ({mappedExcelRows.length} dòng đọc được ·{' '}
                    <span className="text-emerald-700">{validImportRows.length} hợp lệ</span>)
                  </h3>
                  <button
                    type="button"
                    disabled={!canWriteFieldData || importingExcel || validImportRows.length === 0}
                    onClick={handleImportExcelConfirm}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68] disabled:opacity-50"
                  >
                    {importingExcel
                      ? 'Đang nhập dữ liệu...'
                      : `Nhập ${validImportRows.length} công tác hợp lệ vào dự án`}
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-80">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="p-2.5">Dòng</th>
                        <th className="p-2.5">Hạng mục</th>
                        <th className="p-2.5">Công tác</th>
                        <th className="p-2.5">Vị trí</th>
                        <th className="p-2.5">KL KH</th>
                        <th className="p-2.5">Kiểm tra lỗi / Trùng lặp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mappedExcelRows.slice(0, 30).map((r) => (
                        <tr key={r.rowIndex} className={r.errors.length > 0 || r.isDuplicate ? 'bg-amber-50/40' : ''}>
                          <td className="p-2.5 font-mono">{r.rowIndex}</td>
                          <td className="p-2.5">{r.categoryName || '—'}</td>
                          <td className="p-2.5 font-medium text-slate-900">{r.workName || '—'}</td>
                          <td className="p-2.5">{[r.zone, r.floor, r.axis].filter(Boolean).join(' / ') || '—'}</td>
                          <td className="p-2.5 font-mono tabular-nums">
                            {r.plannedQty != null ? `${r.plannedQty} ${r.unit}` : '—'}
                          </td>
                          <td className="p-2.5">
                            {r.isDuplicate ? (
                              <span className="text-amber-800 font-semibold">Trùng công tác đã có (bỏ qua)</span>
                            ) : r.errors.length > 0 ? (
                              <span className="text-red-700 font-medium">{r.errors.join(' ')}</span>
                            ) : (
                              <span className="text-emerald-700 font-semibold">Hợp lệ</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Custom DOCX Template Upload & Field Mapping */}
      {subTab === 'mau_docx' && (
        <form onSubmit={handleSaveCustomDocxTemplate} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Tải mẫu Word DOCX của Chủ đầu tư / Doanh nghiệp & Ghép trường dữ liệu
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Đặt thẻ <code className="font-mono bg-slate-100 px-1 rounded">{'{{ten_du_an}}'}</code>,{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{{so_bien_ban}}'}</code>,{' '}
              <code className="font-mono bg-slate-100 px-1 rounded">{'{{ten_cong_viec}}'}</code> trong file DOCX để hệ thống tự điền. Với PDF scan hoặc mẫu không có thẻ, hệ thống sẽ báo rõ giới hạn và cho cấu hình trường thủ công.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-xs font-semibold rounded-xl hover:bg-[#163B68] cursor-pointer">
              <FileUp className="w-4 h-4" />
              {inspectingDocx ? 'Đang quét trường...' : 'Tải lên mẫu (.docx hoặc .pdf)'}
              <input
                type="file"
                accept=".docx,.pdf"
                onChange={handleDocxUpload}
                className="hidden"
              />
            </label>
            {docxUploadedName && (
              <span className="text-xs font-medium text-slate-700">
                Tệp đã chọn: <strong>{docxUploadedName}</strong>
              </span>
            )}
          </div>

          {docxWarning && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs px-4 py-3 rounded-xl">
              {docxWarning}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã biểu mẫu *</label>
              <input
                type="text"
                required
                value={docxCode}
                onChange={(e) => setDocxCode(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Tên biểu mẫu *</label>
              <input
                type="text"
                required
                value={docxName}
                onChange={(e) => setDocxName(e.target.value)}
                placeholder="VD: Biên bản nghiệm thu công việc mẫu CĐT Long Hậu"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phiên bản</label>
              <input
                type="text"
                value={docxVersion}
                onChange={(e) => setDocxVersion(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Field Mapping Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">
                Bảng ghép trường dữ liệu ({docxMappings.length} trường)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDocxMappings((prev) => [
                    ...prev,
                    { placeholder: '{{truong_moi}}', systemField: 'project.name', label: 'Trường mới' },
                  ])
                }
                className="text-xs font-semibold text-[#0F294A] hover:underline"
              >
                + Thêm trường ghép thủ công
              </button>
            </div>

            {docxMappings.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                Tải file DOCX chứa thẻ {'{{...}}'} hoặc bấm "Thêm trường ghép thủ công" để cấu hình ghép dữ liệu và xem trước.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {docxMappings.map((m, idx) => (
                  <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center text-xs">
                    <input
                      type="text"
                      value={m.placeholder}
                      onChange={(e) =>
                        setDocxMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, placeholder: e.target.value } : row)),
                        )
                      }
                      className="px-2.5 py-1.5 font-mono border border-slate-300 rounded-lg"
                    />
                    <select
                      value={m.systemField}
                      onChange={(e) =>
                        setDocxMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, systemField: e.target.value } : row)),
                        )
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    >
                      {SYSTEM_FIELD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-500 truncate">
                      Xem trước:{' '}
                      <strong className="text-slate-800">
                        {m.systemField === 'project.name'
                          ? activeProject?.name
                          : m.systemField === 'project.investor'
                            ? activeProject?.investor
                            : m.systemField === 'project.supervisor'
                              ? activeProject?.supervisor
                              : m.systemField === 'project.mainContractor'
                                ? activeProject?.mainContractor
                                : `[Dữ liệu từ ${m.systemField}]`}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canWriteFieldData}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-xl hover:bg-[#163B68] disabled:opacity-50"
            >
              Lưu biểu mẫu vào thư viện dự án
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
