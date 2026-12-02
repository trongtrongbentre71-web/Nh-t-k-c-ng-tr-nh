import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, getAuthIdToken, handleFirestoreError, OperationType } from './firebase';
import type {
  AcceptanceRecord,
  CompanySettings,
  CustomFolder,
  DailyLog,
  DocumentTemplate,
  LegalBasis,
  MediaAsset,
  Project,
  ProjectMember,
  WorkItem,
} from '../types/construction';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function subscribeCompanySettings(
  uid: string,
  onData: (settings: CompanySettings | null) => void,
): Unsubscribe {
  const path = `companySettings/${uid}`;
  return onSnapshot(
    doc(db, 'companySettings', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        appName: String(d.appName || 'BIC Construction Hub'),
        companyName: String(d.companyName || ''),
        logoUrl: String(d.logoUrl || ''),
        reminderTime: String(d.reminderTime || '17:30'),
        reminderEnabled: Boolean(d.reminderEnabled),
        ownerId: String(d.ownerId || uid),
        updatedAt: tsToIso(d.updatedAt),
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, path),
  );
}

export async function saveCompanySettingsFS(uid: string, settings: CompanySettings) {
  const path = `companySettings/${uid}`;
  try {
    await setDoc(doc(db, 'companySettings', uid), {
      appName: settings.appName.slice(0, 120),
      companyName: settings.companyName.slice(0, 200),
      logoUrl: (settings.logoUrl || '').slice(0, 2000),
      reminderTime: settings.reminderTime || '17:30',
      reminderEnabled: Boolean(settings.reminderEnabled),
      ownerId: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeProjects(
  uid: string,
  onData: (projects: Project[]) => void,
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, 'projects'), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list: Project[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code || ''),
          name: String(data.name || ''),
          address: String(data.address || ''),
          investor: String(data.investor || ''),
          supervisor: String(data.supervisor || ''),
          mainContractor: String(data.mainContractor || ''),
          subContractors: String(data.subContractors || ''),
          packageName: String(data.packageName || ''),
          contractNo: String(data.contractNo || ''),
          startDate: String(data.startDate || ''),
          expectedEndDate: String(data.expectedEndDate || ''),
          logScope: data.logScope === 'tach_hang_muc' ? 'tach_hang_muc' : 'gop_goi_thau',
          ownerId: String(data.ownerId || ''),
          memberUids: Array.isArray(data.memberUids) ? data.memberUids : [],
          customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function createProjectFS(project: Project) {
  const path = `projects/${project.id}`;
  try {
    await setDoc(doc(db, 'projects', project.id), {
      id: project.id,
      code: project.code.slice(0, 60),
      name: project.name.slice(0, 200),
      address: project.address.slice(0, 300),
      investor: project.investor.slice(0, 200),
      supervisor: project.supervisor.slice(0, 200),
      mainContractor: project.mainContractor.slice(0, 200),
      subContractors: project.subContractors.slice(0, 300),
      packageName: project.packageName.slice(0, 200),
      contractNo: project.contractNo.slice(0, 100),
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      logScope: project.logScope,
      ownerId: project.ownerId,
      memberUids: project.memberUids.slice(0, 50),
      customCategories: project.customCategories.slice(0, 30),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProjectFS(project: Project) {
  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      code: project.code.slice(0, 60),
      name: project.name.slice(0, 200),
      address: project.address.slice(0, 300),
      investor: project.investor.slice(0, 200),
      supervisor: project.supervisor.slice(0, 200),
      mainContractor: project.mainContractor.slice(0, 200),
      subContractors: project.subContractors.slice(0, 300),
      packageName: project.packageName.slice(0, 200),
      contractNo: project.contractNo.slice(0, 100),
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      logScope: project.logScope,
      memberUids: project.memberUids.slice(0, 50),
      customCategories: project.customCategories.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeProjectSubcollection<T>(
  projectId: string,
  subName: string,
  uid: string,
  mapDoc: (id: string, data: Record<string, unknown>) => T,
  onData: (items: T[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/${subName}`;
  const q = query(
    collection(db, 'projects', projectId, subName),
    where('memberUids', 'array-contains', uid),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectMembers(
  projectId: string,
  uid: string,
  onData: (members: ProjectMember[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const q = query(collection(db, 'projects', projectId, 'members'), where('addedBy', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            projectId,
            displayName: String(data.displayName || ''),
            role: data.role,
            addedBy: String(data.addedBy || ''),
            createdAt: tsToIso(data.createdAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function saveMemberFS(member: ProjectMember) {
  const path = `projects/${member.projectId}/members/${member.uid}`;
  try {
    await setDoc(doc(db, 'projects', member.projectId, 'members', member.uid), {
      uid: member.uid,
      projectId: member.projectId,
      displayName: member.displayName.slice(0, 120),
      role: member.role,
      addedBy: member.addedBy,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveWorkItemFS(item: WorkItem, isNew: boolean) {
  const path = `projects/${item.projectId}/workItems/${item.id}`;
  try {
    const payload = stripUndefined({
      id: item.id,
      projectId: item.projectId,
      packageName: item.packageName.slice(0, 200),
      categoryGroup: item.categoryGroup.slice(0, 80),
      categoryName: item.categoryName.slice(0, 150),
      workName: item.workName.slice(0, 250),
      zone: item.zone.slice(0, 120),
      floor: item.floor.slice(0, 60),
      axis: item.axis.slice(0, 60),
      contractor: item.contractor.slice(0, 150),
      assignee: item.assignee.slice(0, 120),
      unit: item.unit.slice(0, 30),
      plannedQty: item.plannedQty,
      actualQty: item.actualQty,
      startDate: item.startDate,
      dueDate: item.dueDate,
      status: item.status,
      checklist: item.checklist.slice(0, 40),
      ownerId: item.ownerId,
      memberUids: item.memberUids.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(doc(db, 'projects', item.projectId, 'workItems', item.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _id, projectId: _pid, ownerId: _oid, ...updatable } = payload;
      await updateDoc(doc(db, 'projects', item.projectId, 'workItems', item.id), updatable);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveDailyLogFS(log: DailyLog, isNew: boolean) {
  const path = `projects/${log.projectId}/dailyLogs/${log.id}`;
  try {
    const payload = {
      id: log.id,
      projectId: log.projectId,
      workDate: log.workDate,
      packageName: log.packageName.slice(0, 200),
      categoryScope: log.categoryScope.slice(0, 150),
      weather: log.weather.slice(0, 150),
      temperature: log.temperature.slice(0, 40),
      siteCondition: log.siteCondition.slice(0, 500),
      entries: log.entries.slice(0, 50),
      acceptanceIds: log.acceptanceIds.slice(0, 30),
      issues: log.issues.slice(0, 30),
      stakeholderNotes: log.stakeholderNotes.slice(0, 3000),
      photoIds: log.photoIds.slice(0, 100),
      authorId: log.authorId,
      authorName: log.authorName.slice(0, 120),
      reviewerName: log.reviewerName.slice(0, 120),
      memberUids: log.memberUids.slice(0, 50),
      status: log.status,
      version: log.version,
      revisionHistory: log.revisionHistory.slice(0, 50),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _id, projectId: _pid, authorId: _aid, authorName: _an, ...updatable } = payload;
      await updateDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), updatable);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveMediaAssetFS(media: MediaAsset, isNew: boolean) {
  const path = `projects/${media.projectId}/media/${media.id}`;
  try {
    const payload = stripUndefined({
      id: media.id,
      projectId: media.projectId,
      originalFileName: media.originalFileName.slice(0, 255),
      originalUrl: media.originalUrl.slice(0, 1000),
      previewUrl: media.previewUrl.slice(0, 1000),
      annotatedUrl: media.annotatedUrl ? media.annotatedUrl.slice(0, 1000) : null,
      sha256: media.sha256.slice(0, 128),
      sizeBytes: media.sizeBytes,
      uploadedBy: media.uploadedBy,
      uploadedByName: media.uploadedByName.slice(0, 120),
      memberUids: media.memberUids.slice(0, 50),
      capturedAt: media.capturedAt.slice(0, 40),
      workDate: media.workDate,
      categoryName: media.categoryName.slice(0, 150),
      workItemId: media.workItemId.slice(0, 128),
      workItemName: media.workItemName.slice(0, 250),
      docType: media.docType,
      folderPath: media.folderPath.slice(0, 400),
      caption: media.caption.slice(0, 1000),
      batchNote: media.batchNote.slice(0, 1000),
      zone: media.zone.slice(0, 120),
      contractor: media.contractor.slice(0, 150),
      assignee: media.assignee.slice(0, 120),
      locationText: media.locationText.slice(0, 200),
      syncStatus: media.syncStatus,
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(doc(db, 'projects', media.projectId, 'media', media.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const {
        id: _id,
        projectId: _pid,
        originalFileName: _fn,
        originalUrl: _ou,
        previewUrl: _pu,
        sha256: _sha,
        sizeBytes: _sz,
        uploadedBy: _ub,
        uploadedByName: _ubn,
        capturedAt: _ca,
        ...updatable
      } = payload;
      await updateDoc(doc(db, 'projects', media.projectId, 'media', media.id), updatable);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveCustomFolderFS(folder: CustomFolder, isNew: boolean) {
  const path = `projects/${folder.projectId}/folders/${folder.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', folder.projectId, 'folders', folder.id), {
        id: folder.id,
        projectId: folder.projectId,
        path: folder.path.slice(0, 400),
        createdBy: folder.createdBy,
        memberUids: folder.memberUids.slice(0, 50),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', folder.projectId, 'folders', folder.id), {
        path: folder.path.slice(0, 400),
        memberUids: folder.memberUids.slice(0, 50),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveAcceptanceFS(record: AcceptanceRecord, isNew: boolean, action?: 'edit' | 'workflow' | 'reopen' | 'sign') {
  const path = `projects/${record.projectId}/acceptances/${record.id}`;
  try {
    if (isNew) {
      await setDoc(
        doc(db, 'projects', record.projectId, 'acceptances', record.id),
        stripUndefined({
          id: record.id,
          projectId: record.projectId,
          recordNo: record.recordNo.slice(0, 100),
          docKind: record.docKind,
          title: record.title.slice(0, 250),
          recordDate: record.recordDate,
          templateId: record.templateId,
          templateVersion: record.templateVersion,
          workItemId: record.workItemId,
          workName: record.workName.slice(0, 250),
          zone: record.zone.slice(0, 150),
          quantityText: record.quantityText.slice(0, 120),
          designReference: record.designReference.slice(0, 500),
          standardsApplied: record.standardsApplied.slice(0, 500),
          inspectionResults: record.inspectionResults.slice(0, 2000),
          conclusion: record.conclusion.slice(0, 1000),
          signers: record.signers.slice(0, 15),
          photoIds: record.photoIds.slice(0, 50),
          linkedLogId: record.linkedLogId,
          workflowStatus: record.workflowStatus,
          signatureStatus: record.signatureStatus,
          signedFileUrl: record.signedFileUrl || null,
          signedFileName: record.signedFileName || null,
          signedVersion: record.signedVersion ?? null,
          version: record.version,
          issuedSnapshot: record.issuedSnapshot || null,
          revisionHistory: record.revisionHistory.slice(0, 50),
          authorId: record.authorId,
          memberUids: record.memberUids.slice(0, 50),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      return;
    }

    if (action === 'sign') {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        signatureStatus: record.signatureStatus,
        signedFileUrl: record.signedFileUrl || null,
        signedFileName: record.signedFileName || null,
        signedVersion: record.signedVersion ?? null,
        revisionHistory: record.revisionHistory.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'reopen') {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        workflowStatus: record.workflowStatus,
        version: record.version,
        revisionHistory: record.revisionHistory.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'workflow') {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        workflowStatus: record.workflowStatus,
        issuedSnapshot: record.issuedSnapshot || null,
        revisionHistory: record.revisionHistory.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        recordNo: record.recordNo.slice(0, 100),
        title: record.title.slice(0, 250),
        recordDate: record.recordDate,
        templateId: record.templateId,
        templateVersion: record.templateVersion,
        workItemId: record.workItemId,
        workName: record.workName.slice(0, 250),
        zone: record.zone.slice(0, 150),
        quantityText: record.quantityText.slice(0, 120),
        designReference: record.designReference.slice(0, 500),
        standardsApplied: record.standardsApplied.slice(0, 500),
        inspectionResults: record.inspectionResults.slice(0, 2000),
        conclusion: record.conclusion.slice(0, 1000),
        signers: record.signers.slice(0, 15),
        photoIds: record.photoIds.slice(0, 50),
        linkedLogId: record.linkedLogId,
        workflowStatus: record.workflowStatus,
        revisionHistory: record.revisionHistory.slice(0, 50),
        memberUids: record.memberUids.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveTemplateFS(tpl: DocumentTemplate, isNew: boolean) {
  const path = `projects/${tpl.projectId}/templates/${tpl.id}`;
  try {
    const payload = {
      id: tpl.id,
      projectId: tpl.projectId,
      code: tpl.code.slice(0, 60),
      name: tpl.name.slice(0, 200),
      docKind: tpl.docKind,
      version: tpl.version.slice(0, 30),
      effectiveDate: tpl.effectiveDate,
      approver: tpl.approver.slice(0, 120),
      approvalNote: tpl.approvalNote.slice(0, 300),
      isApproved: tpl.isApproved,
      requiredFields: tpl.requiredFields.slice(0, 30),
      docxUrl: tpl.docxUrl || null,
      docxFileName: tpl.docxFileName || null,
      fieldMappings: tpl.fieldMappings.slice(0, 60),
      ownerId: tpl.ownerId,
      memberUids: tpl.memberUids.slice(0, 50),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'projects', tpl.projectId, 'templates', tpl.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _id, projectId: _pid, ownerId: _oid, ...updatable } = payload;
      await updateDoc(doc(db, 'projects', tpl.projectId, 'templates', tpl.id), updatable);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveLegalBasisFS(basis: LegalBasis, isNew: boolean) {
  const path = `projects/${basis.projectId}/legalBases/${basis.id}`;
  try {
    const payload = {
      id: basis.id,
      projectId: basis.projectId,
      basisType: basis.basisType,
      title: basis.title.slice(0, 250),
      referenceCode: basis.referenceCode.slice(0, 120),
      sourceUrlOrDoc: basis.sourceUrlOrDoc.slice(0, 500),
      verificationStatus: basis.verificationStatus,
      verifiedAt: basis.verifiedAt.slice(0, 30),
      verifiedBy: basis.verifiedBy.slice(0, 120),
      scopeNote: basis.scopeNote.slice(0, 500),
      ownerId: basis.ownerId,
      memberUids: basis.memberUids.slice(0, 50),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'projects', basis.projectId, 'legalBases', basis.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _id, projectId: _pid, ownerId: _oid, ...updatable } = payload;
      await updateDoc(doc(db, 'projects', basis.projectId, 'legalBases', basis.id), updatable);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDocFS(pathSegments: string[]) {
  const fullPath = pathSegments.join('/');
  try {
    await deleteDoc(doc(db, fullPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, fullPath);
  }
}

// Server API helpers (attaches Firebase Bearer token when signed in)
export async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAuthIdToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...init, headers });
}

export async function uploadBinaryFile(params: {
  projectId: string;
  file: File;
  fileId?: string;
}): Promise<{
  fileId: string;
  storedName: string;
  url: string;
  sha256: string;
  sizeBytes: number;
  originalFileName: string;
}> {
  const formData = new FormData();
  formData.append('projectId', params.projectId);
  if (params.fileId) {
    formData.append('fileId', params.fileId);
  }
  formData.append('file', params.file);

  const res = await authFetch('/api/files/upload', {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Lỗi tải tệp lên máy chủ.' }));
    throw new Error(err.error || 'Lỗi tải tệp lên máy chủ.');
  }
  return res.json();
}

export async function downloadExportFile(endpoint: string, payload: Record<string, unknown>, fallbackName: string) {
  const res = await authFetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Xuất hồ sơ thất bại.' }));
    throw new Error(err.error || 'Xuất hồ sơ thất bại.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
