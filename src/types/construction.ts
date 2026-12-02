export type UserRole =
  | 'quan_tri'
  | 'quan_ly_du_an'
  | 'ky_su'
  | 'qa_qc'
  | 'cdt_tvgs'
  | 'chi_xem';

export type WorkItemStatus =
  | 'chua_bat_dau'
  | 'dang_thi_cong'
  | 'cho_nghiem_thu'
  | 'hoan_thanh'
  | 'qua_han';

export type DocWorkflowStatus =
  | 'nhap'
  | 'gui_kiem_tra'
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
  uid: string;
  projectId: string;
  displayName: string;
  email?: string;
  role: UserRole;
  addedBy: string;
  createdAt: string;
}

export interface Project {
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
  memberUids: string[];
  customCategories: string[];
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

export interface WorkItem {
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
  category: 'an_toan' | 'chat_luong' | 'tien_do' | 'vat_tu' | 'khac';
  description: string;
  actionTaken: string;
  resolved: boolean;
}

export interface RevisionEntry {
  version: number;
  at: string;
  by: string;
  action: string;
  note?: string;
}

export interface DailyLog {
  id: string;
  projectId: string;
  workDate: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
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
  status: DocWorkflowStatus;
  version: number;
  revisionHistory: RevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  projectId: string;
  originalFileName: string;
  originalUrl: string;
  previewUrl: string;
  annotatedUrl?: string;
  sha256: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedByName: string;
  capturedAt: string; // Empty string if EXIF unavailable — never fabricated
  workDate: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  categoryName: string;
  workItemId: string;
  workItemName: string;
  docType: MediaDocType;
  folderPath: string;
  caption: string;
  batchNote: string;
  zone: string;
  contractor: string;
  assignee: string;
  locationText: string;
  syncStatus: 'da_dong_bo' | 'chua_dong_bo' | 'loi_tai_len';
  memberUids: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomFolder {
  id: string;
  projectId: string;
  path: string;
  createdBy: string;
  memberUids: string[];
  createdAt: string;
}

export interface SignerItem {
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
  signers: SignerItem[];
  photoIds: string[];
}

export interface AcceptanceRecord {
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
  signers: SignerItem[];
  photoIds: string[];
  linkedLogId: string;
  workflowStatus: DocWorkflowStatus;
  signatureStatus: SignatureStatus;
  signedFileUrl?: string;
  signedFileName?: string;
  signedVersion?: number;
  version: number;
  issuedSnapshot?: IssuedSnapshot;
  revisionHistory: RevisionEntry[];
  authorId: string;
  memberUids: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TemplateFieldMapping {
  placeholder: string;
  systemField: string;
  label: string;
}

export interface DocumentTemplate {
  id: string;
  projectId: string;
  code: string;
  name: string;
  docKind: AcceptanceDocKind | 'khac';
  version: string;
  effectiveDate: string;
  approver: string;
  approvalNote: string;
  isApproved: boolean;
  requiredFields: string[];
  docxUrl?: string;
  docxFileName?: string;
  fieldMappings: TemplateFieldMapping[];
  ownerId: string;
  memberUids: string[];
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
  createdAt: string;
  updatedAt: string;
}

export interface OfflineDraftItem {
  localId: string;
  projectId: string;
  workDate: string;
  categoryName: string;
  workItemId: string;
  workItemName: string;
  docType: MediaDocType;
  zone: string;
  contractor: string;
  assignee: string;
  batchNote: string;
  caption: string;
  originalFileName: string;
  dataUrl: string;
  sha256: string;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachedPhotoIds: string[];
  uploadedImages?: { name: string; previewUrl: string }[];
  citations?: string[];
  suggestedLogDraft?: {
    workDate: string;
    weather: string;
    siteCondition: string;
    summaryNote: string;
    missingFields: string[];
  };
  createdAt: string;
}

export type ActiveNavSection =
  | 'tong_quan'
  | 'du_an'
  | 'cong_viec_hom_nay'
  | 'nhat_ky'
  | 'anh_tai_lieu'
  | 'nghiem_thu'
  | 'bieu_mau'
  | 'tro_ly_ai'
  | 'cai_dat';
