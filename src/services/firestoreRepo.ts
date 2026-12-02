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
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, getAuthIdToken, handleFirestoreError, OperationType } from './firebase';
import type {
  AcceptanceRecord,
  AuditEntry,
  CdeZone,
  CompanySettings,
  CustomFolder,
  DailyLog,
  DocumentTemplate,
  LegalBasis,
  MediaAsset,
  Project,
  ProjectIssue,
  ProjectMember,
  SoftDeleteMetadata,
  UserRole,
  WorkItem,
} from '../types/construction';
import { emailToMemberDocId, normalizeEmail } from '../utils/constructionRules';

export function tsToIso(val: unknown): string {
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
  userEmail: string,
  onData: (projects: Project[]) => void,
): Unsubscribe {
  const path = 'projects';
  const email = normalizeEmail(userEmail);
  const q = query(collection(db, 'projects'), where('memberEmails', 'array-contains', email));
  return onSnapshot(
    q,
    (snap) => {
      const list: Project[] = snap.docs.map((d) => {
        const data = d.data();
        const ownerEmail = normalizeEmail(String(data.ownerEmail || ''));
        const memberEmails = Array.isArray(data.memberEmails)
          ? data.memberEmails.map((e: unknown) => normalizeEmail(String(e)))
          : ownerEmail
            ? [ownerEmail]
            : [];
        const rawRoles = (data.memberRoles && typeof data.memberRoles === 'object'
          ? data.memberRoles
          : {}) as Record<string, UserRole>;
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
          ownerEmail,
          memberUids: Array.isArray(data.memberUids) ? data.memberUids : [],
          memberEmails,
          memberRoles: rawRoles,
          customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
          auditTrail: Array.isArray(data.auditTrail) ? (data.auditTrail as AuditEntry[]) : [],
          deletedAt: data.deletedAt ? String(data.deletedAt) : null,
          deletedBy: data.deletedBy ? String(data.deletedBy) : null,
          deletedByName: data.deletedByName ? String(data.deletedByName) : null,
          deleteExpiresAt: data.deleteExpiresAt ? String(data.deleteExpiresAt) : null,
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
  const ownerEmail = normalizeEmail(project.ownerEmail);
  const memberEmails = Array.from(
    new Set([ownerEmail, ...project.memberEmails.map(normalizeEmail)].filter(Boolean)),
  ).slice(0, 50);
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
      ownerEmail,
      memberUids: project.memberUids.slice(0, 50),
      memberEmails,
      memberRoles: project.memberRoles || { [ownerEmail]: 'quan_ly_du_an' },
      customCategories: project.customCategories.slice(0, 30),
      auditTrail: (project.auditTrail || []).slice(0, 100),
      deletedAt: null,
      deletedBy: null,
      deletedByName: null,
      deleteExpiresAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProjectFS(project: Project) {
  const path = `projects/${project.id}`;
  const ownerEmail = normalizeEmail(project.ownerEmail);
  const memberEmails = Array.from(
    new Set([ownerEmail, ...project.memberEmails.map(normalizeEmail)].filter(Boolean)),
  ).slice(0, 50);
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
      memberEmails,
      memberRoles: project.memberRoles || { [ownerEmail]: 'quan_ly_du_an' },
      customCategories: project.customCategories.slice(0, 30),
      auditTrail: (project.auditTrail || []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeProjectSubcollection<T>(
  projectId: string,
  subName: string,
  userEmail: string,
  mapDoc: (id: string, data: Record<string, unknown>) => T,
  onData: (items: T[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/${subName}`;
  const email = normalizeEmail(userEmail);
  const q = query(
    collection(db, 'projects', projectId, subName),
    where('memberEmails', 'array-contains', email),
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
  userEmail: string,
  onData: (members: ProjectMember[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const email = normalizeEmail(userEmail);
  const q = query(
    collection(db, 'projects', projectId, 'members'),
    where('memberEmails', 'array-contains', email),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: String(data.uid || ''),
            email: normalizeEmail(String(data.email || '')),
            projectId,
            displayName: String(data.displayName || ''),
            role: data.role as UserRole,
            memberEmails: Array.isArray(data.memberEmails) ? data.memberEmails : [],
            addedBy: String(data.addedBy || ''),
            createdAt: tsToIso(data.createdAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function saveMemberFS(
  member: ProjectMember,
  projectMemberEmails: string[],
  isNew: boolean,
) {
  const email = normalizeEmail(member.email);
  const memberId = member.id || emailToMemberDocId(email);
  const path = `projects/${member.projectId}/members/${memberId}`;
  const syncedEmails = Array.from(
    new Set([email, ...projectMemberEmails.map(normalizeEmail)].filter(Boolean)),
  ).slice(0, 50);
  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', member.projectId, 'members', memberId), {
        id: memberId,
        uid: (member.uid || '').slice(0, 128),
        email,
        projectId: member.projectId,
        displayName: member.displayName.slice(0, 120),
        role: member.role,
        memberEmails: syncedEmails,
        addedBy: member.addedBy,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', member.projectId, 'members', memberId), {
        displayName: member.displayName.slice(0, 120),
        role: member.role,
        uid: (member.uid || '').slice(0, 128),
        memberEmails: syncedEmails,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncMemberAccessAcrossSubcollectionsFS(params: {
  projectId: string;
  memberEmails: string[];
  memberUids: string[];
  docIdsByCollection: {
    members: string[];
    workItems: string[];
    dailyLogs: string[];
    media: string[];
    folders: string[];
    acceptances: string[];
    templates: string[];
    issues: string[];
    legalBases: string[];
  };
}) {
  const emails = Array.from(new Set(params.memberEmails.map(normalizeEmail).filter(Boolean))).slice(0, 50);
  const uids = Array.from(new Set(params.memberUids.filter(Boolean))).slice(0, 50);

  const ops: Array<{ sub: string; id: string; withUpdatedAt: boolean; onlyEmails?: boolean }> = [
    ...params.docIdsByCollection.members.map((id) => ({ sub: 'members', id, withUpdatedAt: false, onlyEmails: true })),
    ...params.docIdsByCollection.workItems.map((id) => ({ sub: 'workItems', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.dailyLogs.map((id) => ({ sub: 'dailyLogs', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.media.map((id) => ({ sub: 'media', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.folders.map((id) => ({ sub: 'folders', id, withUpdatedAt: false })),
    ...params.docIdsByCollection.acceptances.map((id) => ({ sub: 'acceptances', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.templates.map((id) => ({ sub: 'templates', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.issues.map((id) => ({ sub: 'issues', id, withUpdatedAt: true })),
    ...params.docIdsByCollection.legalBases.map((id) => ({ sub: 'legalBases', id, withUpdatedAt: true })),
  ];

  // Firestore batch max is 500 writes
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + 400)) {
      const ref = doc(db, 'projects', params.projectId, op.sub, op.id);
      if (op.onlyEmails) {
        batch.update(ref, { memberEmails: emails });
      } else if (op.withUpdatedAt) {
        batch.update(ref, { memberEmails: emails, memberUids: uids, updatedAt: serverTimestamp() });
      } else {
        batch.update(ref, { memberEmails: emails, memberUids: uids });
      }
    }
    try {
      await batch.commit();
    } catch {
      // Best-effort sync; individual permissions are still guarded by project master gate
    }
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
      memberEmails: item.memberEmails.map(normalizeEmail).slice(0, 50),
      auditTrail: (item.auditTrail || []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(doc(db, 'projects', item.projectId, 'workItems', item.id), {
        ...payload,
        deletedAt: null,
        deletedBy: null,
        deletedByName: null,
        deleteExpiresAt: null,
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

export async function saveDailyLogFS(
  log: DailyLog,
  isNew: boolean,
  action?: 'edit' | 'workflow' | 'reopen',
) {
  const path = `projects/${log.projectId}/dailyLogs/${log.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), {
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
        memberEmails: log.memberEmails.map(normalizeEmail).slice(0, 50),
        status: log.status,
        cdeZone: log.cdeZone || 'wip',
        rejectionReason: log.rejectionReason ? log.rejectionReason.slice(0, 1000) : null,
        version: log.version,
        revisionHistory: log.revisionHistory.slice(0, 50),
        auditTrail: (log.auditTrail || []).slice(0, 100),
        deletedAt: null,
        deletedBy: null,
        deletedByName: null,
        deleteExpiresAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (action === 'reopen') {
      await updateDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), {
        status: log.status,
        cdeZone: log.cdeZone || 'wip',
        rejectionReason: null,
        version: log.version,
        revisionHistory: log.revisionHistory.slice(0, 50),
        auditTrail: (log.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'workflow') {
      await updateDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), {
        status: log.status,
        cdeZone: log.cdeZone,
        rejectionReason: log.rejectionReason ? log.rejectionReason.slice(0, 1000) : null,
        reviewerName: log.reviewerName.slice(0, 120),
        revisionHistory: log.revisionHistory.slice(0, 50),
        auditTrail: (log.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', log.projectId, 'dailyLogs', log.id), {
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
        reviewerName: log.reviewerName.slice(0, 120),
        status: log.status,
        cdeZone: log.cdeZone || 'wip',
        rejectionReason: log.rejectionReason ? log.rejectionReason.slice(0, 1000) : null,
        version: log.version,
        revisionHistory: log.revisionHistory.slice(0, 50),
        auditTrail: (log.auditTrail || []).slice(0, 100),
        memberUids: log.memberUids.slice(0, 50),
        memberEmails: log.memberEmails.map(normalizeEmail).slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveMediaAssetFS(
  media: MediaAsset,
  isNew: boolean,
  action?: 'edit' | 'workflow' | 'version',
) {
  const path = `projects/${media.projectId}/media/${media.id}`;
  try {
    if (isNew) {
      await setDoc(
        doc(db, 'projects', media.projectId, 'media', media.id),
        stripUndefined({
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
          memberEmails: media.memberEmails.map(normalizeEmail).slice(0, 50),
          capturedAt: media.capturedAt.slice(0, 40),
          workDate: media.workDate,
          categoryName: media.categoryName.slice(0, 150),
          workItemId: media.workItemId.slice(0, 128),
          workItemName: media.workItemName.slice(0, 250),
          docType: media.docType,
          folderPath: media.folderPath.slice(0, 400),
          cdeZone: media.cdeZone || 'wip',
          workflowStatus: media.workflowStatus || 'nhap',
          rejectionReason: media.rejectionReason ? media.rejectionReason.slice(0, 1000) : null,
          version: media.version || 1,
          versionHistory: (media.versionHistory || []).slice(0, 50),
          auditTrail: (media.auditTrail || []).slice(0, 100),
          caption: media.caption.slice(0, 1000),
          batchNote: media.batchNote.slice(0, 1000),
          zone: media.zone.slice(0, 120),
          contractor: media.contractor.slice(0, 150),
          assignee: media.assignee.slice(0, 120),
          locationText: media.locationText.slice(0, 200),
          syncStatus: media.syncStatus,
          deletedAt: null,
          deletedBy: null,
          deletedByName: null,
          deleteExpiresAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
      return;
    }

    if (action === 'workflow') {
      await updateDoc(doc(db, 'projects', media.projectId, 'media', media.id), {
        cdeZone: media.cdeZone,
        workflowStatus: media.workflowStatus,
        rejectionReason: media.rejectionReason ? media.rejectionReason.slice(0, 1000) : null,
        auditTrail: (media.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'version') {
      await updateDoc(doc(db, 'projects', media.projectId, 'media', media.id), {
        originalFileName: media.originalFileName.slice(0, 255),
        originalUrl: media.originalUrl.slice(0, 1000),
        previewUrl: media.previewUrl.slice(0, 1000),
        sha256: media.sha256.slice(0, 128),
        sizeBytes: media.sizeBytes,
        version: media.version,
        versionHistory: (media.versionHistory || []).slice(0, 50),
        cdeZone: media.cdeZone,
        workflowStatus: media.workflowStatus,
        rejectionReason: null,
        auditTrail: (media.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', media.projectId, 'media', media.id), {
        annotatedUrl: media.annotatedUrl ? media.annotatedUrl.slice(0, 1000) : null,
        workDate: media.workDate,
        categoryName: media.categoryName.slice(0, 150),
        workItemId: media.workItemId.slice(0, 128),
        workItemName: media.workItemName.slice(0, 250),
        docType: media.docType,
        folderPath: media.folderPath.slice(0, 400),
        cdeZone: media.cdeZone,
        workflowStatus: media.workflowStatus,
        rejectionReason: media.rejectionReason ? media.rejectionReason.slice(0, 1000) : null,
        caption: media.caption.slice(0, 1000),
        batchNote: media.batchNote.slice(0, 1000),
        zone: media.zone.slice(0, 120),
        contractor: media.contractor.slice(0, 150),
        assignee: media.assignee.slice(0, 120),
        locationText: media.locationText.slice(0, 200),
        syncStatus: media.syncStatus,
        auditTrail: (media.auditTrail || []).slice(0, 100),
        memberUids: media.memberUids.slice(0, 50),
        memberEmails: media.memberEmails.map(normalizeEmail).slice(0, 50),
        updatedAt: serverTimestamp(),
      });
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
        cdeZone: folder.cdeZone || 'wip',
        createdBy: folder.createdBy,
        memberUids: folder.memberUids.slice(0, 50),
        memberEmails: folder.memberEmails.map(normalizeEmail).slice(0, 50),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', folder.projectId, 'folders', folder.id), {
        path: folder.path.slice(0, 400),
        cdeZone: folder.cdeZone || 'wip',
        memberUids: folder.memberUids.slice(0, 50),
        memberEmails: folder.memberEmails.map(normalizeEmail).slice(0, 50),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveAcceptanceFS(
  record: AcceptanceRecord,
  isNew: boolean,
  action?: 'edit' | 'workflow' | 'reopen' | 'sign',
) {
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
          cdeZone: record.cdeZone || 'wip',
          rejectionReason: record.rejectionReason ? record.rejectionReason.slice(0, 1000) : null,
          signatureStatus: record.signatureStatus,
          signedFileUrl: record.signedFileUrl || null,
          signedFileName: record.signedFileName || null,
          signedVersion: record.signedVersion ?? null,
          version: record.version,
          issuedSnapshot: record.issuedSnapshot || null,
          revisionHistory: record.revisionHistory.slice(0, 50),
          auditTrail: (record.auditTrail || []).slice(0, 100),
          authorId: record.authorId,
          memberUids: record.memberUids.slice(0, 50),
          memberEmails: record.memberEmails.map(normalizeEmail).slice(0, 50),
          deletedAt: null,
          deletedBy: null,
          deletedByName: null,
          deleteExpiresAt: null,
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
        auditTrail: (record.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'reopen') {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        workflowStatus: record.workflowStatus,
        cdeZone: record.cdeZone || 'wip',
        rejectionReason: null,
        version: record.version,
        revisionHistory: record.revisionHistory.slice(0, 50),
        auditTrail: (record.auditTrail || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else if (action === 'workflow') {
      await updateDoc(doc(db, 'projects', record.projectId, 'acceptances', record.id), {
        workflowStatus: record.workflowStatus,
        cdeZone: record.cdeZone,
        rejectionReason: record.rejectionReason ? record.rejectionReason.slice(0, 1000) : null,
        issuedSnapshot: record.issuedSnapshot || null,
        revisionHistory: record.revisionHistory.slice(0, 50),
        auditTrail: (record.auditTrail || []).slice(0, 100),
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
        cdeZone: record.cdeZone || 'wip',
        rejectionReason: record.rejectionReason ? record.rejectionReason.slice(0, 1000) : null,
        revisionHistory: record.revisionHistory.slice(0, 50),
        auditTrail: (record.auditTrail || []).slice(0, 100),
        memberUids: record.memberUids.slice(0, 50),
        memberEmails: record.memberEmails.map(normalizeEmail).slice(0, 50),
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
      versionNumber: tpl.versionNumber || 1,
      cdeZone: (tpl.cdeZone || 'wip') as CdeZone,
      effectiveDate: tpl.effectiveDate,
      approver: tpl.approver.slice(0, 120),
      approvalNote: tpl.approvalNote.slice(0, 300),
      isApproved: tpl.isApproved,
      requiredFields: tpl.requiredFields.slice(0, 30),
      docxUrl: tpl.docxUrl || null,
      docxFileName: tpl.docxFileName || null,
      fieldMappings: tpl.fieldMappings.slice(0, 60),
      versionHistory: (tpl.versionHistory || []).slice(0, 50),
      auditTrail: (tpl.auditTrail || []).slice(0, 100),
      ownerId: tpl.ownerId,
      memberUids: tpl.memberUids.slice(0, 50),
      memberEmails: tpl.memberEmails.map(normalizeEmail).slice(0, 50),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'projects', tpl.projectId, 'templates', tpl.id), {
        ...payload,
        deletedAt: null,
        deletedBy: null,
        deletedByName: null,
        deleteExpiresAt: null,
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

export async function saveProjectIssueFS(issue: ProjectIssue, isNew: boolean) {
  const path = `projects/${issue.projectId}/issues/${issue.id}`;
  try {
    const payload = stripUndefined({
      id: issue.id,
      code: issue.code.slice(0, 60),
      projectId: issue.projectId,
      workItemId: issue.workItemId.slice(0, 128),
      workItemName: issue.workItemName.slice(0, 250),
      category: issue.category,
      priority: issue.priority,
      title: issue.title.slice(0, 250),
      description: issue.description.slice(0, 3000),
      location: issue.location.slice(0, 200),
      assignee: issue.assignee.slice(0, 120),
      dueDate: issue.dueDate.slice(0, 10),
      status: issue.status,
      beforePhotoIds: issue.beforePhotoIds.slice(0, 30),
      afterPhotoIds: issue.afterPhotoIds.slice(0, 30),
      remediationNote: issue.remediationNote.slice(0, 2000),
      closedBy: issue.closedBy ? issue.closedBy.slice(0, 120) : null,
      closedAt: issue.closedAt ? issue.closedAt.slice(0, 40) : null,
      authorId: issue.authorId,
      authorName: issue.authorName.slice(0, 120),
      memberUids: issue.memberUids.slice(0, 50),
      memberEmails: issue.memberEmails.map(normalizeEmail).slice(0, 50),
      auditTrail: (issue.auditTrail || []).slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(doc(db, 'projects', issue.projectId, 'issues', issue.id), {
        ...payload,
        deletedAt: null,
        deletedBy: null,
        deletedByName: null,
        deleteExpiresAt: null,
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _id, projectId: _pid, authorId: _aid, authorName: _an, ...updatable } = payload;
      await updateDoc(doc(db, 'projects', issue.projectId, 'issues', issue.id), updatable);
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
      memberEmails: basis.memberEmails.map(normalizeEmail).slice(0, 50),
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

export async function softDeleteDocFS(
  pathSegments: string[],
  meta: SoftDeleteMetadata,
  auditTrail: AuditEntry[],
) {
  const fullPath = pathSegments.join('/');
  try {
    await updateDoc(doc(db, fullPath), {
      deletedAt: meta.deletedAt || new Date().toISOString(),
      deletedBy: meta.deletedBy || null,
      deletedByName: meta.deletedByName || null,
      deleteExpiresAt: meta.deleteExpiresAt || null,
      auditTrail: auditTrail.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, fullPath);
  }
}

export async function restoreDocFS(pathSegments: string[], auditTrail: AuditEntry[]) {
  const fullPath = pathSegments.join('/');
  try {
    await updateDoc(doc(db, fullPath), {
      deletedAt: null,
      deletedBy: null,
      deletedByName: null,
      deleteExpiresAt: null,
      auditTrail: auditTrail.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, fullPath);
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

export async function deletePhysicalFileOnServer(fileUrl?: string | null): Promise<void> {
  if (!fileUrl || !fileUrl.startsWith('/api/files/')) return;
  try {
    await authFetch(fileUrl, { method: 'DELETE' });
  } catch {
    // Best-effort cleanup of physical file
  }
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

export async function downloadExportFile(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackName: string,
) {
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
