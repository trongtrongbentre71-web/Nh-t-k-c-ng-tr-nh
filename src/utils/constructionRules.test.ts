import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendMediaVersion,
  appendTemplateVersion,
  buildCanonicalFolderPath,
  canDeleteRecordByStatus,
  canTransitionWorkflow,
  computeDashboardMetrics,
  computeProjectDeleteImpact,
  computeWorkItemDeleteImpact,
  createSoftDeleteMetadata,
  emailToMemberDocId,
  findDuplicateMedia,
  getRolePermissions,
  getTrashDaysRemaining,
  mapExcelRowsToWorkItems,
  validateAcceptanceForExport,
  workflowStatusToCdeZone,
} from './constructionRules';
import type {
  AcceptanceRecord,
  DailyLog,
  DocumentTemplate,
  MediaAsset,
  Project,
  ProjectIssue,
  WorkItem,
} from '../types/construction';

const sampleProject: Project = {
  id: 'p1',
  code: 'BIC-LH-2026',
  name: 'Nhà xưởng Long Hậu',
  address: 'Long An',
  investor: 'CĐT Long Hậu',
  supervisor: 'TVGS Nam Bộ',
  mainContractor: 'BIC',
  subContractors: '',
  packageName: 'Gói 01',
  contractNo: 'HD-01',
  startDate: '2026-01-15',
  expectedEndDate: '2026-10-30',
  logScope: 'gop_goi_thau',
  ownerId: 'u1',
  ownerEmail: 'chihuy@bic.vn',
  memberUids: ['u1'],
  memberEmails: ['chihuy@bic.vn'],
  memberRoles: { 'chihuy@bic.vn': 'quan_ly_du_an' },
  customCategories: [],
  createdAt: '2026-01-15T00:00:00Z',
  updatedAt: '2026-01-15T00:00:00Z',
};

const sampleWorkItem: WorkItem = {
  id: 'w1',
  projectId: 'p1',
  packageName: 'Gói 01',
  categoryGroup: 'BTCT',
  categoryName: 'Kết cấu BTCT',
  workName: 'Cốt thép dầm sàn T2',
  zone: 'Khối VP',
  floor: 'Tầng 2',
  axis: 'A-D',
  contractor: 'Đội Minh Phát',
  assignee: 'Trần Nam',
  unit: 'm²',
  plannedQty: 400,
  actualQty: 300,
  startDate: '2026-02-01',
  dueDate: '2026-02-20',
  status: 'dang_thi_cong',
  checklist: [
    {
      id: 'c1',
      docName: 'Bản vẽ shopdrawing duyệt',
      sourceLabel: 'Yêu cầu CĐT',
      isMandatory: true,
      status: 'chua_co',
      assignee: 'Nam',
      dueDate: '2026-02-15',
    },
  ],
  ownerId: 'u1',
  memberUids: ['u1'],
  memberEmails: ['chihuy@bic.vn'],
  createdAt: '2026-02-01T00:00:00Z',
  updatedAt: '2026-02-01T00:00:00Z',
};

test('buildCanonicalFolderPath builds Project/Category/YYYY-MM-DD/DocType safely', () => {
  const path = buildCanonicalFolderPath({
    projectCodeOrName: 'BIC-LH:2026',
    categoryName: 'Kết cấu BTCT',
    workDate: '2026-03-01',
    docType: 'anh_trong',
  });
  assert.equal(path, 'BIC-LH2026/Kết cấu BTCT/2026-03-01/Ảnh trong thi công');
});

test('strict 4-step CDE Approval Workflow enforces roles & locks Published editing', () => {
  // Engineer can submit draft -> QA/QC, cannot review or publish
  assert.equal(canTransitionWorkflow('nhap', 'gui_kiem_tra', 'ky_su'), true);
  assert.equal(canTransitionWorkflow('gui_kiem_tra', 'cho_duyet', 'ky_su'), false);
  assert.equal(canTransitionWorkflow('cho_duyet', 'phat_hanh', 'ky_su'), false);

  // QA/QC can check -> Chờ duyệt or Yêu cầu sửa, CANNOT Publish
  assert.equal(canTransitionWorkflow('gui_kiem_tra', 'cho_duyet', 'qa_qc'), true);
  assert.equal(canTransitionWorkflow('gui_kiem_tra', 'yeu_cau_sua', 'qa_qc'), true);
  assert.equal(canTransitionWorkflow('cho_duyet', 'phat_hanh', 'qa_qc'), false);

  // Only Chỉ huy trưởng / Quản lý dự án (and quan_tri) can Publish
  assert.equal(canTransitionWorkflow('cho_duyet', 'phat_hanh', 'quan_ly_du_an'), true);
  assert.equal(canTransitionWorkflow('cho_duyet', 'phat_hanh', 'quan_tri'), true);
  assert.equal(canTransitionWorkflow('cho_duyet', 'phat_hanh', 'cdt_tvgs'), false);

  // Published can only reopen to new draft version (v+1), not jump straight back to gui_kiem_tra
  assert.equal(canTransitionWorkflow('phat_hanh', 'nhap', 'quan_ly_du_an'), true);
  assert.equal(canTransitionWorkflow('phat_hanh', 'gui_kiem_tra', 'quan_ly_du_an'), false);

  // Viewer cannot perform any transition
  assert.equal(canTransitionWorkflow('nhap', 'gui_kiem_tra', 'chi_xem'), false);
  assert.equal(workflowStatusToCdeZone('phat_hanh'), 'published');
  assert.equal(workflowStatusToCdeZone('gui_kiem_tra'), 'shared');
  assert.equal(workflowStatusToCdeZone('nhap'), 'wip');
});

test('RBAC permissions lock out Viewer and restrict Engineer from Publish & Permanent Delete', () => {
  const viewer = getRolePermissions('chi_xem');
  assert.equal(viewer.canWriteFieldData, false);
  assert.equal(viewer.canSoftDeleteDraft, false);
  assert.equal(viewer.canIssueRecord, false);
  assert.equal(viewer.canPermanentDelete, false);

  const engineer = getRolePermissions('ky_su');
  assert.equal(engineer.canWriteFieldData, true);
  assert.equal(engineer.canIssueRecord, false);
  assert.equal(engineer.canPermanentDelete, false);
  assert.equal(engineer.canRestoreTrash, false);
  assert.equal(canDeleteRecordByStatus('nhap', 'ky_su'), true);
  assert.equal(canDeleteRecordByStatus('phat_hanh', 'ky_su'), false);

  const manager = getRolePermissions('quan_ly_du_an');
  assert.equal(manager.canIssueRecord, true);
  assert.equal(manager.canPermanentDelete, true);
  assert.equal(manager.canRestoreTrash, true);
  assert.equal(canDeleteRecordByStatus('phat_hanh', 'quan_ly_du_an'), true);
});

test('appendMediaVersion and appendTemplateVersion preserve old versions and append Audit Trail', () => {
  const baseMedia: MediaAsset = {
    id: 'm1',
    projectId: 'p1',
    originalFileName: 'BV-KC-01.pdf',
    originalUrl: '/api/files/p1/m1_v1.pdf',
    previewUrl: '/api/files/p1/m1_v1.pdf',
    sha256: 'hash_v1',
    sizeBytes: 120000,
    uploadedBy: 'u1',
    uploadedByName: 'Nam',
    memberUids: ['u1'],
    memberEmails: ['chihuy@bic.vn'],
    capturedAt: '',
    workDate: '2026-03-01',
    categoryName: 'BTCT',
    workItemId: 'w1',
    workItemName: 'Cốt thép',
    docType: 'ban_ve',
    folderPath: 'BIC-LH-2026/BTCT/2026-03-01/Bản vẽ kỹ thuật',
    cdeZone: 'published',
    workflowStatus: 'phat_hanh',
    version: 1,
    versionHistory: [],
    auditTrail: [],
    caption: 'Bản vẽ v1',
    batchNote: '',
    zone: 'Tầng 2',
    contractor: 'BIC',
    assignee: 'Nam',
    locationText: '',
    syncStatus: 'da_dong_bo',
    createdAt: '2026-03-01T08:00:00Z',
    updatedAt: '2026-03-01T08:00:00Z',
  };

  const v2 = appendMediaVersion({
    existing: baseMedia,
    newFileUrl: '/api/files/p1/m1_v2.pdf',
    newFileName: 'BV-KC-01.pdf',
    sizeBytes: 145000,
    sha256: 'hash_v2',
    changeNote: 'Cập nhật thép gia cường theo RFI-02',
    actorName: 'Trần Hoàng Nam',
    actorRole: 'ky_su',
  });

  assert.equal(v2.version, 2);
  assert.equal(v2.versionHistory.length, 2);
  assert.equal(v2.versionHistory[0].fileUrl, '/api/files/p1/m1_v1.pdf');
  assert.equal(v2.versionHistory[1].fileUrl, '/api/files/p1/m1_v2.pdf');
  assert.equal(v2.cdeZone, 'wip');
  assert.equal(v2.workflowStatus, 'nhap');
  assert.equal(v2.auditTrail.length, 1);

  const baseTpl: DocumentTemplate = {
    id: 't1',
    projectId: 'p1',
    code: 'BM-NTCV-01',
    name: 'Biên bản nghiệm thu',
    docKind: 'bb_nghiem_thu_cv',
    version: 'v1.0',
    versionNumber: 1,
    cdeZone: 'published',
    effectiveDate: '2026-01-15',
    approver: 'CHT',
    approvalNote: 'Đã duyệt',
    isApproved: true,
    requiredFields: ['recordNo'],
    fieldMappings: [],
    versionHistory: [],
    auditTrail: [],
    ownerId: 'u1',
    memberUids: ['u1'],
    memberEmails: ['chihuy@bic.vn'],
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z',
  };

  const tplV2 = appendTemplateVersion({
    existing: baseTpl,
    newDocxUrl: '/api/files/p1/tpl_v2.docx',
    newDocxFileName: 'BM-NTCV-01_v2.docx',
    changeNote: 'Bổ sung chữ ký TVGS',
    actorName: 'CHT',
    actorRole: 'quan_ly_du_an',
  });
  assert.equal(tplV2.versionNumber, 2);
  assert.equal(tplV2.version, 'v2.0');
  assert.equal(tplV2.versionHistory.length, 2);
  assert.equal(tplV2.cdeZone, 'wip');
});

test('Soft delete 30-day retention and Cascade Impact computation work accurately', () => {
  const now = new Date('2026-03-01T00:00:00Z');
  const meta = createSoftDeleteMetadata('u1', 'Chỉ huy trưởng', now);
  assert.equal(getTrashDaysRemaining(meta.deleteExpiresAt, now), 30);
  assert.equal(getTrashDaysRemaining(meta.deleteExpiresAt, new Date('2026-03-11T00:00:00Z')), 20);

  const logs: DailyLog[] = [
    {
      id: 'l1',
      projectId: 'p1',
      workDate: '2026-03-01',
      packageName: 'Gói 01',
      categoryScope: 'Gộp',
      weather: 'Nắng',
      temperature: '30°C',
      siteCondition: 'Tốt',
      entries: [
        {
          id: 'e1',
          workItemId: 'w1',
          categoryName: 'BTCT',
          workName: 'Cốt thép',
          zone: '',
          floor: '',
          axis: '',
          actualQty: 10,
          unit: 'm2',
          plannedEstimateQty: null,
          estimateSource: '',
          laborCount: 5,
          teamName: '',
          equipment: '',
          materials: '',
          notes: '',
        },
      ],
      acceptanceIds: [],
      issues: [],
      stakeholderNotes: '',
      photoIds: [],
      authorId: 'u1',
      authorName: 'Nam',
      reviewerName: '',
      memberUids: ['u1'],
      memberEmails: ['chihuy@bic.vn'],
      status: 'nhap',
      cdeZone: 'wip',
      version: 1,
      revisionHistory: [],
      auditTrail: [],
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    },
  ];

  const issues: ProjectIssue[] = [
    {
      id: 'i1',
      code: 'ISS-001',
      projectId: 'p1',
      workItemId: 'w1',
      workItemName: 'Cốt thép',
      category: 'an_toan',
      priority: 'cao',
      title: 'Thiếu lan can an toàn',
      description: 'Mép sàn T2 thiếu lan can',
      location: 'Tầng 2',
      assignee: 'Nam',
      dueDate: '2026-03-02',
      status: 'mo',
      beforePhotoIds: [],
      afterPhotoIds: [],
      remediationNote: '',
      authorId: 'u1',
      authorName: 'Nam',
      memberUids: ['u1'],
      memberEmails: ['chihuy@bic.vn'],
      auditTrail: [],
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    },
  ];

  const prjImpact = computeProjectDeleteImpact({
    projectId: 'p1',
    workItems: [sampleWorkItem],
    dailyLogs: logs,
    media: [],
    acceptances: [],
    issues,
    templates: [],
  });
  assert.equal(prjImpact.workItemsCount, 1);
  assert.equal(prjImpact.dailyLogsCount, 1);
  assert.equal(prjImpact.issuesCount, 1);
  assert.equal(prjImpact.totalLinked, 3);

  const wiImpact = computeWorkItemDeleteImpact({
    workItemId: 'w1',
    dailyLogs: logs,
    media: [],
    acceptances: [],
    issues,
  });
  assert.equal(wiImpact.dailyLogsCount, 1);
  assert.equal(wiImpact.issuesCount, 1);

  const metrics = computeDashboardMetrics({
    workItems: [sampleWorkItem],
    dailyLogs: logs,
    acceptances: [],
    media: [],
    projectIssues: issues,
    todayStr: '2026-03-01',
  });
  assert.equal(metrics.openIssuesCount, 1);
  assert.equal(metrics.overdueWorkItems.length, 1);
});

test('validateAcceptanceForExport catches duplicate recordNo, date anomaly, and missing checklist', () => {
  const rec: AcceptanceRecord = {
    id: 'a1',
    projectId: 'p1',
    recordNo: 'BB-01',
    docKind: 'bb_nghiem_thu_cv',
    title: 'Nghiệm thu cốt thép',
    recordDate: '2026-01-10',
    templateId: 't1',
    templateVersion: 'v1.0',
    workItemId: 'w1',
    workName: 'Cốt thép dầm sàn T2',
    zone: 'Tầng 2',
    quantityText: '300 m²',
    designReference: 'BV-01',
    standardsApplied: 'TCVN',
    inspectionResults: '',
    conclusion: '',
    signers: [{ roleLabel: 'Nhà thầu', fullName: 'A', organization: 'BIC' }],
    photoIds: [],
    linkedLogId: '',
    workflowStatus: 'nhap',
    cdeZone: 'wip',
    signatureStatus: 'chua_ky',
    version: 1,
    revisionHistory: [],
    auditTrail: [],
    authorId: 'u1',
    memberUids: ['u1'],
    memberEmails: ['chihuy@bic.vn'],
    createdAt: '2026-01-10T00:00:00Z',
    updatedAt: '2026-01-10T00:00:00Z',
  };
  const dupRec: AcceptanceRecord = { ...rec, id: 'a2', title: 'Biên bản khác' };

  const issues = validateAcceptanceForExport({
    record: rec,
    allRecords: [rec, dupRec],
    project: sampleProject,
    workItem: sampleWorkItem,
  });

  assert.ok(issues.some((i) => i.field === 'recordNo' && i.severity === 'error'));
  assert.ok(issues.some((i) => i.field === 'inspectionResults' && i.severity === 'error'));
  assert.ok(issues.some((i) => i.field === 'checklist' && i.severity === 'warning'));
});

test('mapExcelRowsToWorkItems, findDuplicateMedia, and emailToMemberDocId work cleanly', () => {
  const mapped = mapExcelRowsToWorkItems({
    rows: [
      { HM: 'Kết cấu BTCT', CT: 'Cốt thép dầm sàn T2', KL: '400', NGAY: '01/03/2026' },
      { HM: 'Hoàn thiện', CT: 'Xây tường ngăn', KL: '125.5', NGAY: '2026-03-05' },
    ],
    mapping: { categoryName: 'HM', workName: 'CT', plannedQty: 'KL', startDate: 'NGAY' },
    existingWorkItems: [sampleWorkItem],
  });
  assert.equal(mapped[0].isDuplicate, true);
  assert.equal(mapped[1].isDuplicate, false);
  assert.equal(mapped[1].plannedQty, 125.5);

  const dup = findDuplicateMedia(
    [
      {
        id: 'm1',
        sha256: 'abc',
      } as MediaAsset,
    ],
    'abc',
  );
  assert.equal(dup?.id, 'm1');
  assert.equal(emailToMemberDocId('KySu.A@BIC.vn'), 'm_kysu_a_bic_vn');
});
