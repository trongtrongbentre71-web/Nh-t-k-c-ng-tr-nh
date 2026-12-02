import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalFolderPath,
  canTransitionWorkflow,
  computeDashboardMetrics,
  findDuplicateMedia,
  getRolePermissions,
  getTodayHoChiMinh,
  mapExcelRowsToWorkItems,
  normalizeExcelDate,
  validateAcceptanceForExport,
} from './constructionRules';
import type { AcceptanceRecord, DailyLog, MediaAsset, Project, WorkItem } from '../types/construction';

const sampleProject: Project = {
  id: 'p1',
  code: 'BIC-2026-01',
  name: 'Nhà xưởng KCN Long Hậu',
  address: 'Long An',
  investor: 'Công ty CP Long Hậu',
  supervisor: 'TVGS ABC',
  mainContractor: 'BIC Group',
  subContractors: '',
  packageName: 'Gói thầu 01 - Kết cấu',
  contractNo: 'HD-01/2026',
  startDate: '2026-01-10',
  expectedEndDate: '2026-12-31',
  logScope: 'gop_goi_thau',
  ownerId: 'u1',
  memberUids: ['u1'],
  customCategories: [],
  createdAt: '2026-01-10T00:00:00Z',
  updatedAt: '2026-01-10T00:00:00Z',
};

const sampleWorkItem: WorkItem = {
  id: 'w1',
  projectId: 'p1',
  packageName: 'Gói thầu 01',
  categoryGroup: 'BTCT',
  categoryName: 'Cột dầm sàn tầng 2',
  workName: 'Lắp dựng cốt thép sàn tầng 2',
  zone: 'Khu A',
  floor: 'Tầng 2',
  axis: 'Trục A-D',
  contractor: 'Tổ đội 1',
  assignee: 'Nguyễn Văn An',
  unit: 'tấn',
  plannedQty: 18.5,
  actualQty: 18.2,
  startDate: '2026-03-01',
  dueDate: '2026-03-10',
  status: 'dang_thi_cong',
  checklist: [
    {
      id: 'c1',
      docName: 'Chứng chỉ xuất xưởng thép (CO/CQ)',
      sourceLabel: 'Yêu cầu CĐT',
      isMandatory: true,
      status: 'chua_co',
      assignee: 'QA/QC',
      dueDate: '2026-03-08',
    },
  ],
  ownerId: 'u1',
  memberUids: ['u1'],
  createdAt: '2026-03-01T00:00:00Z',
  updatedAt: '2026-03-01T00:00:00Z',
};

test('buildCanonicalFolderPath produces Dự án / Hạng mục / YYYY-MM-DD / Loại tài liệu', () => {
  const path = buildCanonicalFolderPath({
    projectCodeOrName: 'BIC-2026-01',
    categoryName: 'BTCT Tầng 2',
    workDate: '2026-03-05',
    docType: 'anh_trong',
  });
  assert.equal(path, 'BIC-2026-01/BTCT Tầng 2/2026-03-05/Ảnh trong thi công');
});

test('getTodayHoChiMinh formats date in Asia/Ho_Chi_Minh timezone', () => {
  // 2026-05-01 18:30 UTC is 2026-05-02 01:30 in Asia/Ho_Chi_Minh (UTC+7)
  const date = new Date('2026-05-01T18:30:00Z');
  assert.equal(getTodayHoChiMinh(date), '2026-05-02');
});

test('validateAcceptanceForExport catches duplicate recordNo, early date, missing results, and missing checklist', () => {
  const rec: AcceptanceRecord = {
    id: 'a1',
    projectId: 'p1',
    recordNo: 'BB-001',
    docKind: 'bb_nghiem_thu_cv',
    title: 'Nghiệm thu cốt thép sàn tầng 2',
    recordDate: '2025-12-30', // before project start!
    templateId: 't1',
    templateVersion: 'v1.0',
    workItemId: 'w1',
    workName: 'Lắp dựng cốt thép sàn tầng 2',
    zone: 'Tầng 2, Trục A-D',
    quantityText: '18.2 tấn',
    designReference: 'BV-KC-02',
    standardsApplied: 'TCVN 4453',
    inspectionResults: '', // missing
    conclusion: 'Đạt yêu cầu chuyển bước',
    signers: [{ roleLabel: 'TVGS', fullName: 'Trần B', organization: 'TVGS ABC' }],
    photoIds: [],
    linkedLogId: '',
    workflowStatus: 'nhap',
    signatureStatus: 'chua_ky',
    version: 1,
    revisionHistory: [],
    authorId: 'u1',
    memberUids: ['u1'],
    createdAt: '2026-03-05T00:00:00Z',
    updatedAt: '2026-03-05T00:00:00Z',
  };
  const dupRec: AcceptanceRecord = { ...rec, id: 'a2', title: 'Biên bản trùng số' };

  const issues = validateAcceptanceForExport({
    record: rec,
    allRecords: [rec, dupRec],
    project: sampleProject,
    workItem: sampleWorkItem,
  });

  const codes = issues.map((i) => i.code);
  assert.ok(codes.includes('DUPLICATE_RECORD_NO'));
  assert.ok(codes.includes('DATE_BEFORE_PROJECT_START'));
  assert.ok(codes.includes('MISSING_RESULTS'));
  assert.ok(codes.includes('MISSING_CHECKLIST_DOC'));
});

test('canTransitionWorkflow enforces role gates and prevents viewers from mutating', () => {
  assert.equal(canTransitionWorkflow('nhap', 'gui_kiem_tra', 'ky_su'), true);
  assert.equal(canTransitionWorkflow('gui_kiem_tra', 'duyet_noi_bo', 'ky_su'), false);
  assert.equal(canTransitionWorkflow('gui_kiem_tra', 'duyet_noi_bo', 'qa_qc'), true);
  assert.equal(canTransitionWorkflow('nhap', 'gui_kiem_tra', 'chi_xem'), false);
  assert.equal(getRolePermissions('cdt_tvgs').canWriteFieldData, false);
});

test('mapExcelRowsToWorkItems validates dates, quantities, and detects duplicates', () => {
  const mapped = mapExcelRowsToWorkItems({
    rows: [
      {
        Nhom: 'BTCT',
        HangMuc: 'Cột dầm sàn tầng 2',
        CongTac: 'Lắp dựng cốt thép sàn tầng 2',
        KhuVuc: 'Khu A',
        KhoiLuong: '18.5',
        BatDau: '01/03/2026',
        KetThuc: '10/03/2026',
      },
      {
        Nhom: 'Kết cấu thép',
        HangMuc: 'Kèo mái xưởng 1',
        CongTac: 'Lắp dựng vì kèo trục 1-5',
        KhuVuc: 'Xưởng 1',
        KhoiLuong: 'abc',
        BatDau: '2026-04-10',
        KetThuc: '2026-04-01',
      },
    ],
    mapping: {
      categoryGroup: 'Nhom',
      categoryName: 'HangMuc',
      workName: 'CongTac',
      zone: 'KhuVuc',
      plannedQty: 'KhoiLuong',
      startDate: 'BatDau',
      dueDate: 'KetThuc',
    },
    existingWorkItems: [sampleWorkItem],
  });

  assert.equal(mapped[0].isDuplicate, true);
  assert.equal(mapped[0].startDate, '2026-03-01');
  assert.equal(mapped[1].isDuplicate, false);
  assert.equal(mapped[1].errors.length, 2); // bad qty + end before start
});

test('normalizeExcelDate handles Excel serial dates and dd/mm/yyyy strings', () => {
  assert.equal(normalizeExcelDate('15/08/2026'), '2026-08-15');
  assert.equal(normalizeExcelDate(46023), '2026-01-01');
});

test('computeDashboardMetrics calculates overdue work, missing logs, open issues, and duplicate photos', () => {
  const logs: DailyLog[] = [
    {
      id: 'l1',
      projectId: 'p1',
      workDate: '2026-03-15',
      packageName: 'Gói 1',
      categoryScope: 'Gộp',
      weather: 'Nắng',
      temperature: '32°C',
      siteCondition: 'Khô ráo',
      entries: [],
      acceptanceIds: [],
      issues: [
        { id: 'i1', severity: 'cao', category: 'an_toan', description: 'Thiếu lan can', actionTaken: 'Bổ sung', resolved: false },
      ],
      stakeholderNotes: '',
      photoIds: [],
      authorId: 'u1',
      authorName: 'An',
      reviewerName: '',
      memberUids: ['u1'],
      status: 'nhap',
      version: 1,
      revisionHistory: [],
      createdAt: '2026-03-15T00:00:00Z',
      updatedAt: '2026-03-15T00:00:00Z',
    },
  ];
  const media: MediaAsset[] = [
    {
      id: 'm1',
      projectId: 'p1',
      originalFileName: 'a.jpg',
      originalUrl: '/a.jpg',
      previewUrl: '/a.jpg',
      sha256: 'samehash',
      sizeBytes: 1000,
      uploadedBy: 'u1',
      uploadedByName: 'An',
      capturedAt: '',
      workDate: '2026-03-15',
      categoryName: 'BTCT',
      workItemId: 'w1',
      workItemName: 'Thép',
      docType: 'anh_trong',
      folderPath: 'BIC-2026-01/BTCT/2026-03-15/Ảnh trong thi công',
      caption: '',
      batchNote: '',
      zone: '',
      contractor: '',
      assignee: '',
      locationText: '',
      syncStatus: 'da_dong_bo',
      memberUids: ['u1'],
      createdAt: '2026-03-15T00:00:00Z',
      updatedAt: '2026-03-15T00:00:00Z',
    },
    {
      id: 'm2',
      projectId: 'p1',
      originalFileName: 'a-copy.jpg',
      originalUrl: '/a2.jpg',
      previewUrl: '/a2.jpg',
      sha256: 'samehash',
      sizeBytes: 1000,
      uploadedBy: 'u1',
      uploadedByName: 'An',
      capturedAt: '',
      workDate: '2026-03-15',
      categoryName: 'BTCT',
      workItemId: 'w1',
      workItemName: 'Thép',
      docType: 'anh_trong',
      folderPath: 'BIC-2026-01/BTCT/2026-03-15/Ảnh trong thi công',
      caption: '',
      batchNote: '',
      zone: '',
      contractor: '',
      assignee: '',
      locationText: '',
      syncStatus: 'da_dong_bo',
      memberUids: ['u1'],
      createdAt: '2026-03-15T00:00:00Z',
      updatedAt: '2026-03-15T00:00:00Z',
    },
  ];

  const metrics = computeDashboardMetrics({
    workItems: [sampleWorkItem],
    dailyLogs: logs,
    acceptances: [],
    media,
    todayStr: '2026-03-15',
  });

  assert.equal(metrics.overdueWorkItems.length, 1);
  assert.equal(metrics.missingLogDates.length, 6);
  assert.equal(metrics.incompleteChecklistCount, 1);
  assert.equal(metrics.openIssuesCount, 1);
  assert.equal(metrics.duplicatePhotoGroups, 1);
  assert.ok(findDuplicateMedia(media, 'samehash', 'm2'));
});
