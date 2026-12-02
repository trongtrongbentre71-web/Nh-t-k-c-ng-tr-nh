import type {
  AcceptanceRecord,
  AuditEntry,
  CdeZone,
  DailyLog,
  DocWorkflowStatus,
  DocumentTemplate,
  FileVersionEntry,
  IssueCategory,
  IssuePriority,
  IssueWorkflowStatus,
  MediaAsset,
  MediaDocType,
  Project,
  ProjectIssue,
  UserRole,
  WorkItem,
} from '../types/construction';

export const DEFAULT_CATEGORY_GROUPS = [
  'BTCT',
  'Kết cấu thép',
  'Khung kèo mái ngói',
  'Hoàn thiện',
] as const;

export const CDE_ZONE_ORDER: CdeZone[] = ['wip', 'shared', 'published', 'archived'];

export const CDE_ZONE_META: Record<
  CdeZone,
  { code: string; label: string; shortLabel: string; description: string; badgeText?: string }
> = {
  wip: {
    code: 'WIP',
    label: 'WIP - Đang thực hiện',
    shortLabel: 'WIP',
    description: 'Bản vẽ, nhật ký, hồ sơ nội bộ đang soạn thảo.',
  },
  shared: {
    code: 'SHARED',
    label: 'SHARED - Đã chia sẻ',
    shortLabel: 'SHARED',
    description: 'Hồ sơ đã kiểm tra nội bộ, chia sẻ cho các bên liên quan phối hợp.',
  },
  published: {
    code: 'PUBLISHED',
    label: 'PUBLISHED - Phát hành thi công',
    shortLabel: 'PUBLISHED',
    description: 'Hồ sơ chính thức đã được phê duyệt để dùng ngoài hiện trường.',
    badgeText: 'Bản phát hành chính thức',
  },
  archived: {
    code: 'ARCHIVED',
    label: 'ARCHIVED - Lưu trữ',
    shortLabel: 'ARCHIVED',
    description: 'Các phiên bản cũ hoặc hồ sơ đã đóng.',
  },
};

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
  nhap: 'Nháp (WIP)',
  gui_kiem_tra: 'Chờ kiểm tra (QA/QC)',
  cho_duyet: 'Chờ duyệt (CHT / TVGS)',
  duyet_noi_bo: 'Chờ duyệt (CHT / TVGS)',
  yeu_cau_sua: 'Yêu cầu chỉnh sửa',
  phat_hanh: 'Đã phát hành (Published)',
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

export const ISSUE_CATEGORY_LABELS: Record<IssueCategory, string> = {
  an_toan: 'An toàn',
  chat_luong: 'Chất lượng',
  thiet_ke_rfi: 'Thiết kế / RFI',
  tien_do: 'Tiến độ',
};

export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  thap: 'Thấp',
  trung_binh: 'Trung bình',
  cao: 'Cao',
  khan_cap: 'Khẩn cấp',
};

export const ISSUE_STATUS_LABELS: Record<IssueWorkflowStatus, string> = {
  mo: 'Mở',
  da_khac_phuc: 'Đã khắc phục',
  da_dong: 'Đã nghiệm thu đóng',
};

export const TRASH_RETENTION_DAYS = 30;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function emailToMemberDocId(email: string): string {
  const norm = normalizeEmail(email);
  return `m_${norm.replace(/[^a-z0-9]/g, '_').slice(0, 110)}`;
}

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

/**
 * Maps workflow status to corresponding ISO 19650 CDE zone.
 */
export function workflowStatusToCdeZone(status: DocWorkflowStatus): CdeZone {
  switch (status) {
    case 'phat_hanh':
      return 'published';
    case 'gui_kiem_tra':
    case 'cho_duyet':
    case 'duyet_noi_bo':
      return 'shared';
    case 'nhap':
    case 'yeu_cau_sua':
    default:
      return 'wip';
  }
}

export interface RolePermissions {
  canEditProject: boolean;
  canWriteFieldData: boolean;
  canReviewQaQc: boolean;
  canApproveInternal: boolean;
  canIssueRecord: boolean;
  canSoftDeleteDraft: boolean;
  canSoftDeleteAny: boolean;
  canRestoreTrash: boolean;
  canPermanentDelete: boolean;
  canManageRoles: boolean;
  canCloseIssue: boolean;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'quan_tri':
    case 'quan_ly_du_an':
      return {
        canEditProject: true,
        canWriteFieldData: true,
        canReviewQaQc: true,
        canApproveInternal: true,
        canIssueRecord: true,
        canSoftDeleteDraft: true,
        canSoftDeleteAny: true,
        canRestoreTrash: true,
        canPermanentDelete: true,
        canManageRoles: true,
        canCloseIssue: true,
      };
    case 'qa_qc':
      return {
        canEditProject: false,
        canWriteFieldData: true,
        canReviewQaQc: true,
        canApproveInternal: true,
        canIssueRecord: false, // Only CHT/QLDA can Approve & Publish
        canSoftDeleteDraft: true,
        canSoftDeleteAny: false,
        canRestoreTrash: false,
        canPermanentDelete: false,
        canManageRoles: false,
        canCloseIssue: true,
      };
    case 'ky_su':
      return {
        canEditProject: false,
        canWriteFieldData: true,
        canReviewQaQc: false,
        canApproveInternal: false,
        canIssueRecord: false,
        canSoftDeleteDraft: true,
        canSoftDeleteAny: false,
        canRestoreTrash: false,
        canPermanentDelete: false,
        canManageRoles: false,
        canCloseIssue: false,
      };
    case 'cdt_tvgs':
      return {
        canEditProject: false,
        canWriteFieldData: false,
        canReviewQaQc: false,
        canApproveInternal: false,
        canIssueRecord: false,
        canSoftDeleteDraft: false,
        canSoftDeleteAny: false,
        canRestoreTrash: false,
        canPermanentDelete: false,
        canManageRoles: false,
        canCloseIssue: true,
      };
    case 'chi_xem':
    default:
      return {
        canEditProject: false,
        canWriteFieldData: false,
        canReviewQaQc: false,
        canApproveInternal: false,
        canIssueRecord: false,
        canSoftDeleteDraft: false,
        canSoftDeleteAny: false,
        canRestoreTrash: false,
        canPermanentDelete: false,
        canManageRoles: false,
        canCloseIssue: false,
      };
  }
}

/**
 * Strict ACC / ISO 19650 approval workflow transition check:
 * Nháp (WIP) -> Chờ kiểm tra (QA/QC) -> Chờ duyệt (CHT/TVGS) -> Đã phát hành (Published)
 * or Yêu cầu chỉnh sửa (with mandatory reason).
 * Only Quản lý dự án / Chỉ huy trưởng (and quan_tri) can click "Phê duyệt & Phát hành".
 */
export function canTransitionWorkflow(
  current: DocWorkflowStatus,
  target: DocWorkflowStatus,
  role: UserRole,
): boolean {
  const perms = getRolePermissions(role);
  const normalizedCurrent: DocWorkflowStatus =
    current === 'duyet_noi_bo' ? 'cho_duyet' : current;

  if (normalizedCurrent === 'nhap' || normalizedCurrent === 'yeu_cau_sua') {
    return target === 'gui_kiem_tra' && perms.canWriteFieldData;
  }
  if (normalizedCurrent === 'gui_kiem_tra') {
    if (target === 'cho_duyet' || target === 'yeu_cau_sua') {
      return perms.canReviewQaQc;
    }
    return false;
  }
  if (normalizedCurrent === 'cho_duyet') {
    if (target === 'phat_hanh') return perms.canIssueRecord;
    if (target === 'yeu_cau_sua') return perms.canIssueRecord || role === 'cdt_tvgs';
    return false;
  }
  if (normalizedCurrent === 'phat_hanh') {
    // Published records are locked; only creating a new draft version (v+1) is allowed
    return target === 'nhap' && (perms.canIssueRecord || perms.canReviewQaQc);
  }
  return false;
}

export function canDeleteRecordByStatus(
  status: DocWorkflowStatus | undefined,
  role: UserRole,
): boolean {
  const perms = getRolePermissions(role);
  if (perms.canSoftDeleteAny) return true;
  if (!perms.canSoftDeleteDraft) return false;
  return !status || status === 'nhap' || status === 'yeu_cau_sua';
}

export function createAuditEntry(params: {
  actorName: string;
  actorEmail?: string;
  actorRole: UserRole;
  action: string;
  detail?: string;
  fromStatus?: string;
  toStatus?: string;
  version?: number;
  now?: Date;
}): AuditEntry {
  const ts = (params.now || new Date()).toISOString();
  return {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: ts,
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: params.action,
    detail: params.detail,
    fromStatus: params.fromStatus,
    toStatus: params.toStatus,
    version: params.version,
  };
}

/**
 * Pure helper: creates a new version on an existing MediaAsset without overwriting old versions.
 */
export function appendMediaVersion(params: {
  existing: MediaAsset;
  newFileUrl: string;
  newFileName: string;
  sizeBytes: number;
  sha256: string;
  changeNote: string;
  actorName: string;
  actorEmail?: string;
  actorRole: UserRole;
  now?: Date;
}): MediaAsset {
  const now = params.now || new Date();
  const iso = now.toISOString();
  const currentVersion = params.existing.version || 1;
  const existingHistory: FileVersionEntry[] =
    params.existing.versionHistory && params.existing.versionHistory.length > 0
      ? params.existing.versionHistory
      : [
          {
            version: currentVersion,
            fileName: params.existing.originalFileName,
            fileUrl: params.existing.originalUrl,
            previewUrl: params.existing.previewUrl,
            sizeBytes: params.existing.sizeBytes,
            sha256: params.existing.sha256,
            uploadedBy: params.existing.uploadedByName || 'Người dùng',
            uploadedAt: params.existing.createdAt || iso,
            changeNote: 'Phiên bản tải lên ban đầu',
            cdeZone: params.existing.cdeZone || 'wip',
          },
        ];

  const nextVersion = currentVersion + 1;
  const newEntry: FileVersionEntry = {
    version: nextVersion,
    fileName: params.newFileName,
    fileUrl: params.newFileUrl,
    previewUrl: params.newFileUrl,
    sizeBytes: params.sizeBytes,
    sha256: params.sha256,
    uploadedBy: params.actorName,
    uploadedAt: iso,
    changeNote: params.changeNote.trim() || `Cập nhật phiên bản v${nextVersion}`,
    cdeZone: 'wip',
  };

  const audit = createAuditEntry({
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: `Tải lên phiên bản mới v${nextVersion}`,
    detail: newEntry.changeNote,
    fromStatus: params.existing.workflowStatus,
    toStatus: 'nhap',
    version: nextVersion,
    now,
  });

  return {
    ...params.existing,
    originalFileName: params.newFileName,
    originalUrl: params.newFileUrl,
    previewUrl: params.newFileUrl,
    sha256: params.sha256,
    sizeBytes: params.sizeBytes,
    version: nextVersion,
    cdeZone: 'wip',
    workflowStatus: 'nhap',
    rejectionReason: '',
    versionHistory: [...existingHistory, newEntry],
    auditTrail: [...(params.existing.auditTrail || []), audit],
    updatedAt: iso,
  };
}

/**
 * Pure helper: creates a new version on an existing DocumentTemplate without overwriting old versions.
 */
export function appendTemplateVersion(params: {
  existing: DocumentTemplate;
  newDocxUrl?: string | null;
  newDocxFileName?: string | null;
  changeNote: string;
  actorName: string;
  actorEmail?: string;
  actorRole: UserRole;
  now?: Date;
}): DocumentTemplate {
  const now = params.now || new Date();
  const iso = now.toISOString();
  const currentNum = params.existing.versionNumber || 1;
  const existingHistory: FileVersionEntry[] =
    params.existing.versionHistory && params.existing.versionHistory.length > 0
      ? params.existing.versionHistory
      : [
          {
            version: currentNum,
            fileName: params.existing.docxFileName || `${params.existing.code}.docx`,
            fileUrl: params.existing.docxUrl || '',
            sizeBytes: 0,
            sha256: '',
            uploadedBy: params.existing.approver || 'Hệ thống',
            uploadedAt: params.existing.createdAt || iso,
            changeNote: params.existing.approvalNote || 'Phiên bản khởi tạo',
            cdeZone: params.existing.cdeZone || 'wip',
          },
        ];

  const nextNum = currentNum + 1;
  const nextLabel = `v${nextNum}.0`;
  const newEntry: FileVersionEntry = {
    version: nextNum,
    fileName: params.newDocxFileName || params.existing.docxFileName || `${params.existing.code}_${nextLabel}.docx`,
    fileUrl: params.newDocxUrl ?? params.existing.docxUrl ?? '',
    sizeBytes: 0,
    sha256: '',
    uploadedBy: params.actorName,
    uploadedAt: iso,
    changeNote: params.changeNote.trim() || `Cập nhật biểu mẫu ${nextLabel}`,
    cdeZone: 'wip',
  };

  const audit = createAuditEntry({
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: `Tạo phiên bản biểu mẫu ${nextLabel}`,
    detail: newEntry.changeNote,
    version: nextNum,
    now,
  });

  return {
    ...params.existing,
    version: nextLabel,
    versionNumber: nextNum,
    cdeZone: 'wip',
    isApproved: false,
    docxUrl: params.newDocxUrl ?? params.existing.docxUrl ?? null,
    docxFileName: params.newDocxFileName ?? params.existing.docxFileName ?? null,
    approvalNote: newEntry.changeNote,
    versionHistory: [...existingHistory, newEntry],
    auditTrail: [...(params.existing.auditTrail || []), audit],
    updatedAt: iso,
  };
}

export function createSoftDeleteMetadata(
  actorId: string,
  actorName: string,
  now: Date = new Date(),
): {
  deletedAt: string;
  deletedBy: string;
  deletedByName: string;
  deleteExpiresAt: string;
} {
  const expires = new Date(now.getTime() + TRASH_RETENTION_DAYS * 86400000);
  return {
    deletedAt: now.toISOString(),
    deletedBy: actorId,
    deletedByName: actorName,
    deleteExpiresAt: expires.toISOString(),
  };
}

export function getTrashDaysRemaining(deleteExpiresAt?: string | null, now: Date = new Date()): number {
  if (!deleteExpiresAt) return TRASH_RETENTION_DAYS;
  const diff = new Date(deleteExpiresAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / 86400000));
}

export function isNotDeleted<T extends { deletedAt?: string | null }>(item: T): boolean {
  return !item.deletedAt;
}

export interface CascadeImpact {
  workItemsCount: number;
  dailyLogsCount: number;
  mediaCount: number;
  acceptancesCount: number;
  issuesCount: number;
  templatesCount: number;
  totalLinked: number;
}

export function computeProjectDeleteImpact(params: {
  projectId: string;
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  media: MediaAsset[];
  acceptances: AcceptanceRecord[];
  issues: ProjectIssue[];
  templates: DocumentTemplate[];
}): CascadeImpact {
  const workItemsCount = params.workItems.filter((w) => w.projectId === params.projectId && isNotDeleted(w)).length;
  const dailyLogsCount = params.dailyLogs.filter((l) => l.projectId === params.projectId && isNotDeleted(l)).length;
  const mediaCount = params.media.filter((m) => m.projectId === params.projectId && isNotDeleted(m)).length;
  const acceptancesCount = params.acceptances.filter((a) => a.projectId === params.projectId && isNotDeleted(a)).length;
  const issuesCount = params.issues.filter((i) => i.projectId === params.projectId && isNotDeleted(i)).length;
  const templatesCount = params.templates.filter((t) => t.projectId === params.projectId && isNotDeleted(t)).length;
  return {
    workItemsCount,
    dailyLogsCount,
    mediaCount,
    acceptancesCount,
    issuesCount,
    templatesCount,
    totalLinked: workItemsCount + dailyLogsCount + mediaCount + acceptancesCount + issuesCount + templatesCount,
  };
}

export function computeWorkItemDeleteImpact(params: {
  workItemId: string;
  dailyLogs: DailyLog[];
  media: MediaAsset[];
  acceptances: AcceptanceRecord[];
  issues: ProjectIssue[];
}): CascadeImpact {
  const dailyLogsCount = params.dailyLogs.filter(
    (l) => isNotDeleted(l) && l.entries.some((e) => e.workItemId === params.workItemId),
  ).length;
  const mediaCount = params.media.filter(
    (m) => isNotDeleted(m) && m.workItemId === params.workItemId,
  ).length;
  const acceptancesCount = params.acceptances.filter(
    (a) => isNotDeleted(a) && a.workItemId === params.workItemId,
  ).length;
  const issuesCount = params.issues.filter(
    (i) => isNotDeleted(i) && i.workItemId === params.workItemId,
  ).length;
  return {
    workItemsCount: 0,
    dailyLogsCount,
    mediaCount,
    acceptancesCount,
    issuesCount,
    templatesCount: 0,
    totalLinked: dailyLogsCount + mediaCount + acceptancesCount + issuesCount,
  };
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  field: string;
  message: string;
}

/**
 * Automated pre-export & pre-approval checker for acceptance records.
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
    issues.push({ severity: 'error', field: 'recordNo', message: 'Thiếu số biên bản / mã hồ sơ.' });
  } else {
    const dup = allRecords.find(
      (r) =>
        isNotDeleted(r) &&
        r.id !== record.id &&
        r.projectId === record.projectId &&
        r.recordNo.trim().toLowerCase() === record.recordNo.trim().toLowerCase(),
    );
    if (dup) {
      issues.push({
        severity: 'error',
        field: 'recordNo',
        message: `Trùng số biên bản "${record.recordNo}" với hồ sơ "${dup.title}".`,
      });
    }
  }

  if (!record.title.trim()) {
    issues.push({ severity: 'error', field: 'title', message: 'Thiếu tiêu đề biên bản.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.recordDate)) {
    issues.push({ severity: 'error', field: 'recordDate', message: 'Ngày lập biên bản không hợp lệ.' });
  } else {
    if (project.startDate && record.recordDate < project.startDate) {
      issues.push({
        severity: 'warning',
        field: 'recordDate',
        message: `Ngày biên bản (${record.recordDate}) sớm hơn ngày khởi công dự án (${project.startDate}).`,
      });
    }
    if (workItem?.startDate && record.recordDate < workItem.startDate) {
      issues.push({
        severity: 'warning',
        field: 'recordDate',
        message: `Ngày biên bản (${record.recordDate}) sớm hơn ngày bắt đầu công tác (${workItem.startDate}).`,
      });
    }
  }

  if (!record.workName.trim()) {
    issues.push({ severity: 'error', field: 'workName', message: 'Thiếu tên công việc / hạng mục nghiệm thu.' });
  }
  if (!record.inspectionResults.trim()) {
    issues.push({
      severity: 'error',
      field: 'inspectionResults',
      message: 'Thiếu kết quả kiểm tra, thí nghiệm thực tế.',
    });
  }
  if (!record.conclusion.trim()) {
    issues.push({ severity: 'error', field: 'conclusion', message: 'Thiếu kết luận nghiệm thu.' });
  }
  if (!record.signers || record.signers.length < 2) {
    issues.push({
      severity: 'warning',
      field: 'signers',
      message: 'Cần tối thiểu 2 thành phần ký (Nhà thầu và Tư vấn giám sát / Chủ đầu tư).',
    });
  }
  if (template && !template.isApproved) {
    issues.push({
      severity: 'warning',
      field: 'templateId',
      message: `Biểu mẫu "${template.code} (${template.version})" chưa ở trạng thái Phát hành chính thức (Published).`,
    });
  }
  if (workItem) {
    const missingMandatory = workItem.checklist.filter(
      (c) => c.isMandatory && c.status !== 'da_co',
    );
    for (const item of missingMandatory) {
      issues.push({
        severity: 'warning',
        field: 'checklist',
        message: `Thiếu hồ sơ bắt buộc theo checklist: "${item.docName}" (Nguồn: ${item.sourceLabel}).`,
      });
    }
  }

  return issues;
}

export interface DashboardMetrics {
  overdueWorkItems: WorkItem[];
  missingLogDates: string[];
  incompleteChecklistCount: number;
  pendingReviewRecords: AcceptanceRecord[];
  openIssuesCount: number;
  totalPhotosCount: number;
  publishedDocsCount: number;
}

/**
 * Computes truthful KPI metrics strictly from actual active (non-deleted) project records.
 */
export function computeDashboardMetrics(params: {
  workItems: WorkItem[];
  dailyLogs: DailyLog[];
  acceptances: AcceptanceRecord[];
  media: MediaAsset[];
  projectIssues?: ProjectIssue[];
  todayStr?: string;
}): DashboardMetrics {
  const today = params.todayStr || getTodayHoChiMinh();
  const activeWorkItems = params.workItems.filter(isNotDeleted);
  const activeLogs = params.dailyLogs.filter(isNotDeleted);
  const activeAcceptances = params.acceptances.filter(isNotDeleted);
  const activeMedia = params.media.filter(isNotDeleted);
  const activeProjectIssues = (params.projectIssues || []).filter(isNotDeleted);

  const overdueWorkItems = activeWorkItems.filter(
    (w) =>
      w.status !== 'hoan_thanh' &&
      ((w.dueDate && w.dueDate < today) || w.status === 'qua_han'),
  );

  // Check missing daily logs over the last 7 calendar days ending yesterday
  const existingDates = new Set(activeLogs.map((l) => l.workDate));
  const missingLogDates: string[] = [];
  const baseDate = new Date(`${today}T00:00:00Z`);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(baseDate.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    if (!existingDates.has(iso)) {
      missingLogDates.push(iso);
    }
  }

  const incompleteChecklistCount = activeWorkItems.reduce(
    (acc, w) => acc + w.checklist.filter((c) => c.status !== 'da_co').length,
    0,
  );

  const pendingReviewRecords = activeAcceptances.filter(
    (a) =>
      a.workflowStatus === 'gui_kiem_tra' ||
      a.workflowStatus === 'cho_duyet' ||
      a.workflowStatus === 'duyet_noi_bo' ||
      a.workflowStatus === 'yeu_cau_sua',
  );

  const openProjectIssues = activeProjectIssues.filter((i) => i.status !== 'da_dong').length;
  const openLegacyLogIssues = activeLogs.reduce(
    (acc, l) => acc + l.issues.filter((iss) => !iss.resolved).length,
    0,
  );

  const publishedDocsCount =
    activeMedia.filter((m) => m.cdeZone === 'published').length +
    activeAcceptances.filter((a) => a.workflowStatus === 'phat_hanh').length +
    activeLogs.filter((l) => l.status === 'phat_hanh').length;

  return {
    overdueWorkItems,
    missingLogDates,
    incompleteChecklistCount,
    pendingReviewRecords,
    openIssuesCount: openProjectIssues + openLegacyLogIssues,
    totalPhotosCount: activeMedia.length,
    publishedDocsCount,
  };
}

/**
 * Duplicate file detection via SHA-256 hash.
 */
export function findDuplicateMedia(media: MediaAsset[], sha256: string): MediaAsset | undefined {
  if (!sha256) return undefined;
  return media.find((m) => isNotDeleted(m) && m.sha256 === sha256);
}

export interface ExcelColumnMapping {
  packageName?: string;
  categoryGroup?: string;
  categoryName?: string;
  workName?: string;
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

export interface MappedExcelWorkItem {
  rowIndex: number;
  packageName: string;
  categoryGroup: string;
  categoryName: string;
  workName: string;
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

function normalizeExcelDate(val: unknown): string {
  if (val == null || val === '') return '';
  if (typeof val === 'number' && val > 25569 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmY = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmY) {
    return `${dmY[3]}-${dmY[2].padStart(2, '0')}-${dmY[1].padStart(2, '0')}`;
  }
  return '';
}

/**
 * Pure Excel row mapper & validator used before importing an arbitrary XLSX sheet into WorkItems.
 */
export function mapExcelRowsToWorkItems(params: {
  rows: Record<string, unknown>[];
  mapping: ExcelColumnMapping;
  existingWorkItems: WorkItem[];
}): MappedExcelWorkItem[] {
  const { rows, mapping, existingWorkItems } = params;
  const existingKeys = new Set(
    existingWorkItems
      .filter(isNotDeleted)
      .map((w) => `${w.categoryName.trim().toLowerCase()}|${w.workName.trim().toLowerCase()}`),
  );
  const seenInBatch = new Set<string>();

  return rows.map((row, idx) => {
    const getStr = (col?: string) => (col && row[col] != null ? String(row[col]).trim() : '');
    const categoryName = getStr(mapping.categoryName);
    const workName = getStr(mapping.workName);
    const rawQty = mapping.plannedQty ? row[mapping.plannedQty] : null;
    let plannedQty: number | null = null;
    const errors: string[] = [];

    if (!categoryName) errors.push('Thiếu tên hạng mục.');
    if (!workName) errors.push('Thiếu tên công tác.');

    if (rawQty !== null && rawQty !== undefined && String(rawQty).trim() !== '') {
      const parsed = Number(String(rawQty).replace(/,/g, ''));
      if (Number.isFinite(parsed) && parsed >= 0) {
        plannedQty = parsed;
      } else {
        errors.push(`Khối lượng "${String(rawQty)}" không phải số hợp lệ.`);
      }
    }

    const key = `${categoryName.toLowerCase()}|${workName.toLowerCase()}`;
    const isDuplicate = Boolean(categoryName && workName && (existingKeys.has(key) || seenInBatch.has(key)));
    if (categoryName && workName) {
      seenInBatch.add(key);
    }

    return {
      rowIndex: idx + 1,
      packageName: getStr(mapping.packageName),
      categoryGroup: getStr(mapping.categoryGroup) || 'BTCT',
      categoryName,
      workName,
      zone: getStr(mapping.zone),
      floor: getStr(mapping.floor),
      axis: getStr(mapping.axis),
      contractor: getStr(mapping.contractor),
      assignee: getStr(mapping.assignee),
      unit: getStr(mapping.unit),
      plannedQty,
      startDate: normalizeExcelDate(mapping.startDate ? row[mapping.startDate] : ''),
      dueDate: normalizeExcelDate(mapping.dueDate ? row[mapping.dueDate] : ''),
      errors,
      isDuplicate,
    };
  });
}
