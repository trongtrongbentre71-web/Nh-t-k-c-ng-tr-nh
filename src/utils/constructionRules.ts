import type {
  AcceptanceRecord,
  DailyLog,
  DocWorkflowStatus,
  DocumentTemplate,
  MediaAsset,
  MediaDocType,
  Project,
  UserRole,
  WorkItem,
} from '../types/construction';

export const DEFAULT_CATEGORY_GROUPS = [
  'BTCT',
  'Kết cấu thép',
  'Khung kèo mái ngói',
  'Hoàn thiện',
] as const;

export const DOC_TYPE_LABELS: Record<MediaDocType, string> = {
  anh_truoc: 'Ảnh trước thi công',
  anh_trong: 'Ảnh trong thi công',
  anh_sau: 'Ảnh sau thi công',
  anh_van_de: 'Ảnh tồn tại - sự cố',
  ban_ve: 'Bản vẽ kỹ thuật',
  van_ban_ky_thuat: 'Văn bản kỹ thuật',
  ho_so_da_ky: 'Hồ sơ đã ký',
};

export const WORKFLOW_STATUS_LABELS: Record<DocWorkflowStatus, string> = {
  nhap: 'Nháp',
  gui_kiem_tra: 'Gửi kiểm tra',
  yeu_cau_sua: 'Yêu cầu sửa',
  duyet_noi_bo: 'Duyệt nội bộ',
  phat_hanh: 'Phát hành',
};

export const SIGNATURE_STATUS_LABELS = {
  chua_ky: 'Chưa ký',
  dang_thu_thap: 'Đang thu thập chữ ký',
  da_nhan_du_ban_ky: 'Đã nhận đủ bản ký',
} as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  quan_tri: 'Quản trị doanh nghiệp',
  quan_ly_du_an: 'Quản lý dự án / Chỉ huy trưởng',
  ky_su: 'Kỹ sư hiện trường',
  qa_qc: 'QA/QC',
  cdt_tvgs: 'Chủ đầu tư / TVGS',
  chi_xem: 'Người chỉ xem',
};

export const LEGAL_BASIS_LABELS = {
  phap_luat: 'Văn bản pháp luật',
  tieu_chuan: 'Quy chuẩn, tiêu chuẩn',
  thiet_ke: 'Hồ sơ thiết kế & chỉ dẫn KT',
  hop_dong: 'Điều khoản hợp đồng',
  noi_bo: 'Quy trình doanh nghiệp',
  chu_dau_tu: 'Yêu cầu bổ sung của CĐT',
} as const;

/**
 * Returns YYYY-MM-DD in Asia/Ho_Chi_Minh timezone.
 */
export function getTodayHoChiMinh(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Sanitize a folder path segment without breaking Vietnamese readability.
 */
export function sanitizeFolderSegment(segment: string): string {
  const cleaned = segment
    .replace(/[\\:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Chua_phan_loai';
}

/**
 * Builds the canonical folder path: Dự án / Hạng mục / YYYY-MM-DD / Loại tài liệu.
 */
export function buildCanonicalFolderPath(params: {
  projectCodeOrName: string;
  categoryName: string;
  workDate: string;
  docType: MediaDocType;
}): string {
  const p = sanitizeFolderSegment(params.projectCodeOrName);
  const c = sanitizeFolderSegment(params.categoryName || 'Hang_muc_chung');
  const d = /^\d{4}-\d{2}-\d{2}$/.test(params.workDate)
    ? params.workDate
    : getTodayHoChiMinh();
  const t = sanitizeFolderSegment(DOC_TYPE_LABELS[params.docType] || params.docType);
  return `${p}/${c}/${d}/${t}`;
}

export interface RolePermissions {
  canEditProject: boolean;
  canWriteFieldData: boolean;
  canApproveInternal: boolean;
  canIssueRecord: boolean;
  canDeleteDraft: boolean;
  canManageRoles: boolean;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'quan_tri':
      return {
        canEditProject: true,
        canWriteFieldData: true,
        canApproveInternal: true,
        canIssueRecord: true,
        canDeleteDraft: true,
        canManageRoles: true,
      };
    case 'quan_ly_du_an':
      return {
        canEditProject: true,
        canWriteFieldData: true,
        canApproveInternal: true,
        canIssueRecord: true,
        canDeleteDraft: true,
        canManageRoles: true,
      };
    case 'qa_qc':
      return {
        canEditProject: false,
        canWriteFieldData: true,
        canApproveInternal: true,
        canIssueRecord: true,
        canDeleteDraft: false,
        canManageRoles: false,
      };
    case 'ky_su':
      return {
        canEditProject: false,
        canWriteFieldData: true,
        canApproveInternal: false,
        canIssueRecord: false,
        canDeleteDraft: false,
        canManageRoles: false,
      };
    case 'cdt_tvgs':
    case 'chi_xem':
    default:
      return {
        canEditProject: false,
        canWriteFieldData: false,
        canApproveInternal: false,
        canIssueRecord: false,
        canDeleteDraft: false,
        canManageRoles: false,
      };
  }
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

/**
 * Validates an acceptance record before export or issuance:
 * checks missing required fields, date anomalies, duplicate record numbers,
 * and incomplete mandatory checklist documents on the linked work item.
 */
export function validateAcceptanceForExport(params: {
  record: AcceptanceRecord;
  allRecords: AcceptanceRecord[];
  project: Project;
  workItem?: WorkItem;
  template?: DocumentTemplate;
}): ValidationIssue[] {
  const { record, allRecords, project, workItem, template } = params;
  const issues: ValidationIssue[] = [];

  if (!record.recordNo.trim()) {
    issues.push({ severity: 'error', code: 'MISSING_RECORD_NO', message: 'Thiếu số biên bản.' });
  } else {
    const duplicate = allRecords.find(
      (r) =>
        r.id !== record.id &&
        r.projectId === record.projectId &&
        r.recordNo.trim().toLowerCase() === record.recordNo.trim().toLowerCase(),
    );
    if (duplicate) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_RECORD_NO',
        message: `Trùng số biên bản "${record.recordNo}" với hồ sơ "${duplicate.title}".`,
      });
    }
  }

  if (!record.title.trim()) {
    issues.push({ severity: 'error', code: 'MISSING_TITLE', message: 'Thiếu tiêu đề biên bản.' });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.recordDate)) {
    issues.push({ severity: 'error', code: 'INVALID_DATE', message: 'Ngày lập biên bản không hợp lệ (định dạng YYYY-MM-DD).' });
  } else {
    if (project.startDate && record.recordDate < project.startDate) {
      issues.push({
        severity: 'error',
        code: 'DATE_BEFORE_PROJECT_START',
        message: `Ngày biên bản (${record.recordDate}) sớm hơn ngày khởi công dự án (${project.startDate}).`,
      });
    }
    if (workItem?.startDate && record.recordDate < workItem.startDate) {
      issues.push({
        severity: 'warning',
        code: 'DATE_BEFORE_WORK_START',
        message: `Ngày biên bản (${record.recordDate}) sớm hơn ngày bắt đầu công tác (${workItem.startDate}).`,
      });
    }
  }

  if (!record.workName.trim()) {
    issues.push({ severity: 'error', code: 'MISSING_WORK_NAME', message: 'Chưa điền tên công việc / hạng mục.' });
  }
  if (!record.zone.trim()) {
    issues.push({ severity: 'warning', code: 'MISSING_ZONE', message: 'Chưa ghi rõ vị trí thi công (khu vực/tầng/trục).' });
  }
  if (!record.inspectionResults.trim()) {
    issues.push({ severity: 'error', code: 'MISSING_RESULTS', message: 'Chưa nhập kết quả kiểm tra thực tế (Cần bổ sung).' });
  }
  if (!record.conclusion.trim()) {
    issues.push({ severity: 'error', code: 'MISSING_CONCLUSION', message: 'Chưa có kết luận nghiệm thu.' });
  }
  if (!record.signers || record.signers.length === 0) {
    issues.push({ severity: 'error', code: 'MISSING_SIGNERS', message: 'Chưa khai báo thành phần tham gia ký biên bản.' });
  }

  if (template && !template.isApproved) {
    issues.push({
      severity: 'warning',
      code: 'UNAPPROVED_TEMPLATE',
      message: `Biểu mẫu "${template.code} (${template.version})" là mẫu khởi tạo, chưa được duyệt áp dụng chính thức.`,
    });
  }

  if (workItem) {
    const missingDocs = workItem.checklist.filter((c) => c.isMandatory && c.status !== 'da_co');
    for (const item of missingDocs) {
      issues.push({
        severity: 'warning',
        code: 'MISSING_CHECKLIST_DOC',
        message: `Thiếu hồ sơ bắt buộc theo checklist: "${item.docName}" (Nguồn: ${item.sourceLabel}).`,
      });
    }
  }

  return issues;
}

/**
 * Checks allowed workflow transitions.
 */
export function canTransitionWorkflow(
  from: DocWorkflowStatus,
  to: DocWorkflowStatus,
  role: UserRole,
): boolean {
  const perms = getRolePermissions(role);
  if (from === to) return false;
  if (from === 'nhap' && to === 'gui_kiem_tra') return perms.canWriteFieldData;
  if (from === 'gui_kiem_tra' && (to === 'yeu_cau_sua' || to === 'duyet_noi_bo')) {
    return perms.canApproveInternal;
  }
  if (from === 'yeu_cau_sua' && (to === 'nhap' || to === 'gui_kiem_tra')) {
    return perms.canWriteFieldData;
  }
  if (from === 'duyet_noi_bo' && (to === 'phat_hanh' || to === 'yeu_cau_sua')) {
    return perms.canIssueRecord;
  }
  // Re-opening an issued record requires creating a new version (to === 'nhap')
  if (from === 'phat_hanh' && to === 'nhap') {
    return perms.canApproveInternal;
  }
  return false;
}

/**
 * Computes real dashboard KPIs without any fabricated numbers.
 */
export interface DashboardMetrics {
  overdueWorkItems: WorkItem[];
  missingLogDates: string[];
  incompleteChecklistCount: number;
  pendingReviewRecords: AcceptanceRecord[];
  openIssuesCount: number;
  totalPhotosCount: number;
  duplicatePhotoGroups: number;
}

export function computeDashboardMetrics(params: {
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  acceptances: AcceptanceRecord[];
  media: MediaAsset[];
  todayStr?: string;
}): DashboardMetrics {
  const today = params.todayStr || getTodayHoChiMinh();

  const overdueWorkItems = params.workItems.filter(
    (item) => item.status !== 'hoan_thanh' && item.dueDate && item.dueDate < today,
  );

  // Check last 7 calendar days ending today for missing daily logs
  const loggedDates = new Set(params.dailyLogs.map((l) => l.workDate));
  const missingLogDates: string[] = [];
  const baseDate = new Date(`${today}T00:00:00Z`);
  for (let i = 0; i < 7; i++) {
    const d = new Date(baseDate.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    if (!loggedDates.has(iso)) {
      missingLogDates.push(iso);
    }
  }

  let incompleteChecklistCount = 0;
  for (const item of params.workItems) {
    incompleteChecklistCount += item.checklist.filter((c) => c.status !== 'da_co').length;
  }

  const pendingReviewRecords = params.acceptances.filter(
    (r) => r.workflowStatus === 'gui_kiem_tra' || r.workflowStatus === 'yeu_cau_sua',
  );

  let openIssuesCount = 0;
  for (const log of params.dailyLogs) {
    openIssuesCount += log.issues.filter((iss) => !iss.resolved).length;
  }

  const hashCount = new Map<string, number>();
  for (const m of params.media) {
    if (m.sha256) {
      hashCount.set(m.sha256, (hashCount.get(m.sha256) || 0) + 1);
    }
  }
  let duplicatePhotoGroups = 0;
  for (const count of hashCount.values()) {
    if (count > 1) duplicatePhotoGroups++;
  }

  return {
    overdueWorkItems,
    missingLogDates,
    incompleteChecklistCount,
    pendingReviewRecords,
    openIssuesCount,
    totalPhotosCount: params.media.length,
    duplicatePhotoGroups,
  };
}

/**
 * Maps Excel rows to WorkItem candidates with validation & duplicate detection.
 */
export interface ExcelColumnMapping {
  categoryGroup?: string;
  categoryName?: string;
  workName?: string;
  packageName?: string;
  zone?: string;
  floor?: string;
  axis?: string;
  contractor?: string;
  assignee?: string;
  unit?: string;
  plannedQty?: string;
  startDate?: string;
  dueDate?: string;
}

export interface ExcelMappedRow {
  rowIndex: number;
  categoryGroup: string;
  categoryName: string;
  workName: string;
  packageName: string;
  zone: string;
  floor: string;
  axis: string;
  contractor: string;
  assignee: string;
  unit: string;
  plannedQty: number | null;
  startDate: string;
  dueDate: string;
  errors: string[];
  isDuplicate: boolean;
}

export function normalizeExcelDate(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25569) {
    // Excel serial date
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
}

export function mapExcelRowsToWorkItems(params: {
  rows: Record<string, unknown>[];
  mapping: ExcelColumnMapping;
  existingWorkItems: WorkItem[];
}): ExcelMappedRow[] {
  const { rows, mapping, existingWorkItems } = params;
  const existingKeys = new Set(
    existingWorkItems.map(
      (w) => `${w.categoryName.trim().toLowerCase()}|${w.workName.trim().toLowerCase()}|${w.zone.trim().toLowerCase()}`,
    ),
  );
  const seenInBatch = new Set<string>();

  return rows.map((row, idx) => {
    const pick = (col?: string) => (col && row[col] != null ? String(row[col]).trim() : '');
    const categoryGroup = pick(mapping.categoryGroup) || 'BTCT';
    const categoryName = pick(mapping.categoryName);
    const workName = pick(mapping.workName);
    const packageName = pick(mapping.packageName);
    const zone = pick(mapping.zone);
    const floor = pick(mapping.floor);
    const axis = pick(mapping.axis);
    const contractor = pick(mapping.contractor);
    const assignee = pick(mapping.assignee);
    const unit = pick(mapping.unit);

    const rawQty = mapping.plannedQty ? row[mapping.plannedQty] : undefined;
    let plannedQty: number | null = null;
    const errors: string[] = [];

    if (rawQty != null && String(rawQty).trim() !== '') {
      const parsed = Number(String(rawQty).replace(/,/g, '.'));
      if (Number.isFinite(parsed) && parsed >= 0) {
        plannedQty = parsed;
      } else {
        errors.push(`Khối lượng không hợp lệ: "${String(rawQty)}"`);
      }
    }

    const startDate = mapping.startDate ? normalizeExcelDate(row[mapping.startDate]) : '';
    const dueDate = mapping.dueDate ? normalizeExcelDate(row[mapping.dueDate]) : '';

    if (startDate && dueDate && dueDate < startDate) {
      errors.push('Hạn hoàn thành sớm hơn ngày bắt đầu.');
    }
    if (!workName) {
      errors.push('Thiếu tên công tác.');
    }
    if (!categoryName) {
      errors.push('Thiếu tên hạng mục.');
    }

    const dedupKey = `${categoryName.toLowerCase()}|${workName.toLowerCase()}|${zone.toLowerCase()}`;
    const isDuplicate =
      workName !== '' && (existingKeys.has(dedupKey) || seenInBatch.has(dedupKey));
    if (workName) {
      seenInBatch.add(dedupKey);
    }

    return {
      rowIndex: idx + 1,
      categoryGroup,
      categoryName,
      workName,
      packageName,
      zone,
      floor,
      axis,
      contractor,
      assignee,
      unit,
      plannedQty,
      startDate,
      dueDate,
      errors,
      isDuplicate,
    };
  });
}

/**
 * Deduplicates incoming photo uploads by sha256 hash or stable id.
 */
export function findDuplicateMedia(
  mediaList: MediaAsset[],
  sha256: string,
  excludeId?: string,
): MediaAsset | undefined {
  if (!sha256) return undefined;
  return mediaList.find((m) => m.sha256 === sha256 && m.id !== excludeId);
}
