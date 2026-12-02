export type UserRole =
  | 'quan_tri'
  | 'quan_ly_du_an'
  | 'ky_su'
  | 'qa_qc'
  | 'cdt_tvgs'
  | 'chi_xem';

export type CdeZone = 'wip' | 'shared' | 'published' | 'archived';

export type WorkItemStatus =
  | 'chua_bat_dau'
  | 'dang_thi_cong'
  | 'cho_nghiem_thu'
  | 'hoan_thanh'
  | 'qua_han';

export type DocWorkflowStatus =
  | 'nhap'
  | 'gui_kiem_tra'
  | 'cho_duyet'
  | 'yeu_cau_sua'
  | 'duyet_noi_bo'
  | 'phat_hanh';

export type SignatureStatus =
  | 'chua_ky'
  | 'dang_thu_thap'
  | 'da_nhan_du_ban_ky';

export type MediaDocType =
  | 'anh_truoc'
  | 'anh_trong'
  | 'anh_sau'
  | 'anh_van_de'
  | 'ban_ve'
  | 'van_ban_ky_thuat'
  | 'ho_so_da_ky';

export type AcceptanceDocKind =
  | 'nhat_ky'
  | 'bao_cao'
  | 'phieu_yeu_cau_nt'
  | 'bb_nghiem_thu_cv'
  | 'bb_nghiem_thu_vl'
  | 'bb_hien_truong'
  | 'bb_xu_ly_ton_tai'
  | 'phu_luc_anh';

export type LegalBasisType =
  | 'phap_luat'
  | 'tieu_chuan'
  | 'thiet_ke'
  | 'hop_dong'
  | 'noi_bo'
  | 'chu_dau_tu';

export type VerificationStatus =
  | 'chua_xac_minh'
  | 'da_xac_minh'
  | 'het_hieu_luc';

export type ChecklistStatus = 'da_co' | 'chua_co' | 'can_sua';

export type IssueCategory = 'an_toan' | 'chat_luong' | 'thiet_ke_rfi' | 'tien_do';
export type IssuePriority = 'thap' | 'trung_binh' | 'cao' | 'khan_cap';
export type IssueWorkflowStatus = 'mo' | 'da_khac_phuc' | 'da_dong';

export interface AuditEntry {
  id: string;
  at: string;
  actorName: string;
  actorEmail?: string;
  actorRole: UserRole;
  action: string;
  detail?: string;
  fromStatus?: string;
  toStatus?: string;
  version?: number;
}

export interface FileVersionEntry {
  version: number;
  fileName: string;
  fileUrl: string;
  previewUrl?: string;
  sizeBytes: number;
  sha256: string;
  uploadedBy: string;
  uploadedAt: string;
  changeNote: string;
  cdeZone: CdeZone;
}

export interface SoftDeleteMetadata {
  deletedAt?: string | null;
  deletedBy?: string | null;
  deletedByName?: string | null;
  deleteExpiresAt?: string | null;
}

export interface CompanySettings {
  appName: string;
  companyName: string;
  logoUrl: string;
  reminderTime: string;
  reminderEnabled: boolean;
  ownerId: string;
  updatedAt?: string;
}

export interface ProjectMember {
  id?: string;
  uid: string;
  projectId: string;
  displayName: string;
  email: string;
  role: UserRole;
  memberEmails?: string[];
  addedBy: string;
  createdAt: string;
}

export interface Project extends SoftDeleteMetadata {
  id: string;
  code: string;
  name: string;
  address: string;
  investor: string;
  supervisor: string;
  mainContractor: string;
  subContractors: string;
  packageName: string;
  contractNo: string;
  startDate: string;
  expectedEndDate: string;
  logScope: 'gop_goi_thau' | 'tach_hang_muc';
  ownerId: string;
  ownerEmail: string;
  memberUids: string[];
  memberEmails: string[];
  memberRoles: Record<string, UserRole>;
  customCategories: string[];
  auditTrail?: AuditEntry[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  docName: string;
  sourceLabel: string;
  isMandatory: boolean;
  status: ChecklistStatus;
  assignee: string;
  dueDate: string;
  linkedMediaId?: string;
}

export interface WorkItem extends SoftDeleteMetadata {
  id: string;
  projectId: string;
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
  actualQty: number | null;
  startDate: string;
  dueDate: string;
  status: WorkItemStatus;
  checklist: ChecklistItem[];
  ownerId: string;
  memberUids: string[];
  memberEmails: string[];
  auditTrail?: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyLogEntry {
  id: string;
  workItemId: string;
  categoryName: string;
  workName: string;
  zone: string;
  floor: string;
  axis: string;
  actualQty: number | null;
  unit: string;
  plannedEstimateQty: number | null;
  estimateSource: string;
  laborCount: number | null;
  teamName: string;
  equipment: string;
  materials: string;
  notes: string;
}

export interface SiteIssue {
  id: string;
  severity: 'thap' | 'trung_binh' | 'cao';
  category: 'an_toan' | 'chat_luong' | 'tien_do' | 'vat_tu';
  description: string;
  actionTaken: string;
  resolved: boolean;
}

export interface ProjectIssue extends SoftDeleteMetadata {
  id: string;
  code: string;
  projectId: string;
  workItemId: string;
  workItemName: string;
  category: IssueCategory;
  priority: IssuePriority;
  title: string;
  description: string;
  location: string;
  assignee: string;
  dueDate: string;
  status: IssueWorkflowStatus;
  beforePhotoIds: string[];
  afterPhotoIds: string[];
  remediationNote: string;
  closedBy?: string;
  closedAt?: string;
  authorId: string;
  authorName: string;
  memberUids: string[];
  memberEmails: string[];
  auditTrail: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface RevisionEntry {
  version: number;
  at: string;
  by: string;
  action: string;
  note?: string;
}

export interface DailyLog extends SoftDeleteMetadata {
  id: string;
  projectId: string;
  workDate: string;
  packageName: string;
  categoryScope: string;
  weather: string;
  temperature: string;
  siteCondition: string;
  entries: DailyLogEntry[];
  acceptanceIds: string[];
  issues: SiteIssue[];
  stakeholderNotes: string;
  photoIds: string[];
  authorId: string;
  authorName: string;
  reviewerName: string;
  memberUids: string[];
  memberEmails: string[];
  status: DocWorkflowStatus;
  cdeZone: CdeZone;
  rejectionReason?: string;
  version: number;
  revisionHistory: RevisionEntry[];
  auditTrail: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset extends SoftDeleteMetadata {
  id: string;
  projectId: string;
  originalFileName: string;
  originalUrl: string;
  previewUrl: string;
  annotatedUrl?: string | null;
  sha256: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedByName: string;
  memberUids: string[];
  memberEmails: string[];
  capturedAt: string;
  workDate: string;
  categoryName: string;
  workItemId: string;
  workItemName: string;
  docType: MediaDocType;
  folderPath: string;
  cdeZone: CdeZone;
  workflowStatus: DocWorkflowStatus;
  rejectionReason?: string;
  version: number;
  versionHistory: FileVersionEntry[];
  auditTrail: AuditEntry[];
  caption: string;
  batchNote: string;
  zone: string;
  contractor: string;
  assignee: string;
  locationText: string;
  syncStatus: 'da_dong_bo' | 'chua_dong_bo' | 'loi_tai_len';
  createdAt: string;
  updatedAt: string;
}

export interface CustomFolder {
  id: string;
  projectId: string;
  path: string;
  cdeZone?: CdeZone;
  createdBy: string;
  memberUids: string[];
  memberEmails: string[];
  createdAt: string;
}

export interface SignerEntry {
  roleLabel: string;
  fullName: string;
  organization: string;
}

export interface IssuedSnapshot {
  issuedAt: string;
  issuedBy: string;
  templateVersion: string;
  recordNo: string;
  title: string;
  recordDate: string;
  workName: string;
  zone: string;
  quantityText: string;
  designReference: string;
  standardsApplied: string;
  inspectionResults: string;
  conclusion: string;
  signers: SignerEntry[];
  photoIds: string[];
}

export interface AcceptanceRecord extends SoftDeleteMetadata {
  id: string;
  projectId: string;
  recordNo: string;
  docKind: AcceptanceDocKind;
  title: string;
  recordDate: string;
  templateId: string;
  templateVersion: string;
  workItemId: string;
  workName: string;
  zone: string;
  quantityText: string;
  designReference: string;
  standardsApplied: string;
  inspectionResults: string;
  conclusion: string;
  signers: SignerEntry[];
  photoIds: string[];
  linkedLogId: string;
  workflowStatus: DocWorkflowStatus;
  cdeZone: CdeZone;
  rejectionReason?: string;
  signatureStatus: SignatureStatus;
  signedFileUrl?: string | null;
  signedFileName?: string | null;
  signedVersion?: number | null;
  version: number;
  issuedSnapshot?: IssuedSnapshot | null;
  revisionHistory: RevisionEntry[];
  auditTrail: AuditEntry[];
  authorId: string;
  memberUids: string[];
  memberEmails: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplateFieldMapping {
  placeholder: string;
  systemField: string;
  label: string;
}

export interface DocumentTemplate extends SoftDeleteMetadata {
  id: string;
  projectId: string;
  code: string;
  name: string;
  docKind: AcceptanceDocKind | 'khac';
  version: string;
  versionNumber: number;
  cdeZone: CdeZone;
  effectiveDate: string;
  approver: string;
  approvalNote: string;
  isApproved: boolean;
  requiredFields: string[];
  docxUrl?: string | null;
  docxFileName?: string | null;
  fieldMappings: TemplateFieldMapping[];
  versionHistory: FileVersionEntry[];
  auditTrail: AuditEntry[];
  ownerId: string;
  memberUids: string[];
  memberEmails: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LegalBasis {
  id: string;
  projectId: string;
  basisType: LegalBasisType;
  title: string;
  referenceCode: string;
  sourceUrlOrDoc: string;
  verificationStatus: VerificationStatus;
  verifiedAt: string;
  verifiedBy: string;
  scopeNote: string;
  ownerId: string;
  memberUids: string[];
  memberEmails: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OfflineDraftItem {
  localId: string;
  projectId: string;
  workItemId: string;
  categoryName: string;
  workItemName: string;
  workDate: string;
  docType: MediaDocType;
  caption: string;
  batchNote: string;
  zone: string;
  contractor: string;
  assignee: string;
  locationText: string;
  fileName: string;
  dataUrl: string;
  sha256: string;
  createdAt: string;
  syncStatus: 'chua_dong_bo' | 'loi_tai_len';
  errorMessage?: string;
}

export type TrashEntityType =
  | 'project'
  | 'workItem'
  | 'dailyLog'
  | 'media'
  | 'acceptance'
  | 'template'
  | 'issue';

export interface TrashItemSummary {
  entityType: TrashEntityType;
  id: string;
  projectId: string;
  title: string;
  subtitle: string;
  deletedAt: string;
  deletedByName: string;
  deleteExpiresAt: string;
  fileUrls?: string[];
}

export type ActiveNavSection =
  | 'tong_quan'
  | 'du_an'
  | 'cong_viec_hom_nay'
  | 'nhat_ky'
  | 'anh_tai_lieu'
  | 'nghiem_thu'
  | 'ton_tai_rfi'
  | 'bieu_mau'
  | 'tro_ly_ai'
  | 'cai_dat';
