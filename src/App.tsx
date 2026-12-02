import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  Building2,
  Camera,
  ClipboardCheck,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LogIn,
  Menu,
  Settings,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AcceptanceRecord,
  ActiveNavSection,
  ChecklistStatus,
  CompanySettings,
  CustomFolder,
  DailyLog,
  DocumentTemplate,
  LegalBasis,
  MediaAsset,
  MediaDocType,
  OfflineDraftItem,
  Project,
  ProjectMember,
  UserRole,
  WorkItem,
  WorkItemStatus,
} from './types/construction';
import {
  buildCanonicalFolderPath,
  getRolePermissions,
  getTodayHoChiMinh,
} from './utils/constructionRules';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from './services/firebase';
import {
  authFetch,
  createProjectFS,
  downloadExportFile,
  saveAcceptanceFS,
  saveCompanySettingsFS,
  saveCustomFolderFS,
  saveDailyLogFS,
  saveLegalBasisFS,
  saveMediaAssetFS,
  saveMemberFS,
  saveTemplateFS,
  saveWorkItemFS,
  subscribeCompanySettings,
  subscribeProjectMembers,
  subscribeProjects,
  subscribeProjectSubcollection,
  updateProjectFS,
  uploadBinaryFile,
} from './services/firestoreRepo';
import {
  createDemoDataset,
  DEFAULT_COMPANY_SETTINGS,
  DEMO_USER_ID,
  type WorkspaceDataset,
} from './data/demoData';
import { BrandMark } from './components/BrandMark';
import { DashboardView } from './components/DashboardView';
import { ProjectsView } from './components/ProjectsView';
import { TodayCaptureView } from './components/TodayCaptureView';
import { DailyLogsView } from './components/DailyLogsView';
import { MediaLibraryView } from './components/MediaLibraryView';
import { AcceptanceView } from './components/AcceptanceView';
import { TemplatesView } from './components/TemplatesView';
import { AiAssistantView } from './components/AiAssistantView';
import { SettingsView } from './components/SettingsView';

const OFFLINE_QUEUE_KEY = 'bic_offline_pending_queue_v1';
const LAST_CONTEXT_KEY = 'bic_last_field_context_v1';

const NAV_ITEMS: Array<{
  id: ActiveNavSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'tong_quan', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
  { id: 'du_an', label: 'Dự án', shortLabel: 'Dự án', icon: Building2 },
  { id: 'cong_viec_hom_nay', label: 'Công việc hôm nay', shortLabel: 'Hôm nay', icon: Camera },
  { id: 'nhat_ky', label: 'Nhật ký', shortLabel: 'Nhật ký', icon: BookOpen },
  { id: 'anh_tai_lieu', label: 'Ảnh và tài liệu', shortLabel: 'Kho ảnh', icon: FolderOpen },
  { id: 'nghiem_thu', label: 'Nghiệm thu', shortLabel: 'Nghiệm thu', icon: ClipboardCheck },
  { id: 'bieu_mau', label: 'Biểu mẫu', shortLabel: 'Biểu mẫu', icon: FileSpreadsheet },
  { id: 'tro_ly_ai', label: 'Trợ lý AI', shortLabel: 'Trợ lý AI', icon: Sparkles },
  { id: 'cai_dat', label: 'Cài đặt', shortLabel: 'Cài đặt', icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    // Allow immediate entry into Demo mode via ?autostart=1 or user choice
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
    }
    return true; // Open directly into clearly-labeled Demo mode while offering one-click Google Sign-In for real Firestore persistence
  });
  const [demoRole, setDemoRole] = useState<UserRole>('quan_ly_du_an');

  const [activeNav, setActiveNav] = useState<ActiveNavSection>('tong_quan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [authError, setAuthError] = useState('');

  const [health, setHealth] = useState<{
    serverStorage: boolean;
    firebaseConfigured: boolean;
    firebaseProjectId: string | null;
    geminiConfigured: boolean;
    geminiModel: string;
    vietnamesePdfFonts: boolean;
  } | null>(null);
  const [firestoreStatus, setFirestoreStatus] = useState({
    connected: false,
    message: 'Đang kiểm tra kết nối...',
  });

  // Settings
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);

  // Separate Demo dataset vs Real Firestore dataset (strictly isolated!)
  const [demoData, setDemoData] = useState<WorkspaceDataset>(() => createDemoDataset());
  const [realProjects, setRealProjects] = useState<Project[]>([]);
  const [realMembers, setRealMembers] = useState<ProjectMember[]>([]);
  const [realWorkItems, setRealWorkItems] = useState<WorkItem[]>([]);
  const [realDailyLogs, setRealDailyLogs] = useState<DailyLog[]>([]);
  const [realMedia, setRealMedia] = useState<MediaAsset[]>([]);
  const [realFolders, setRealFolders] = useState<CustomFolder[]>([]);
  const [realAcceptances, setRealAcceptances] = useState<AcceptanceRecord[]>([]);
  const [realTemplates, setRealTemplates] = useState<DocumentTemplate[]>([]);
  const [realLegalBases, setRealLegalBases] = useState<LegalBasis[]>([]);

  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [lastUsedWorkItemId, setLastUsedWorkItemId] = useState<string>('');

  // Offline queue (strictly for unsynced offline field drafts)
  const [offlineQueue, setOfflineQueue] = useState<OfflineDraftItem[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // ignore storage quota errors
    }
  }, [offlineQueue]);

  // Network listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Boot checks: health endpoint + Firestore server connectivity check
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => {});

    testFirestoreConnection().then((res) => setFirestoreStatus(res));
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setDemoMode(false);
      }
    });
    return () => unsub();
  }, []);

  // Real Mode: subscribe to user's settings & projects in Firestore
  useEffect(() => {
    if (!authReady || !authUser || demoMode) return;
    const unsubSettings = subscribeCompanySettings(authUser.uid, (s) => {
      if (s) {
        setSettings(s);
      } else {
        setSettings({
          ...DEFAULT_COMPANY_SETTINGS,
          companyName: authUser.displayName || 'Doanh nghiệp xây dựng',
          ownerId: authUser.uid,
        });
      }
    });
    const unsubProjects = subscribeProjects(authUser.uid, (list) => {
      setRealProjects(list);
    });
    return () => {
      unsubSettings();
      unsubProjects();
    };
  }, [authReady, authUser, demoMode]);

  const isDemoActive = !authUser || demoMode;
  const projects = isDemoActive ? demoData.projects : realProjects;

  // Keep activeProjectId synced & remember last selected context
  useEffect(() => {
    if (projects.length === 0) {
      setActiveProjectId('');
      return;
    }
    if (!activeProjectId || !projects.some((p) => p.id === activeProjectId)) {
      try {
        const saved = JSON.parse(localStorage.getItem(LAST_CONTEXT_KEY) || '{}');
        if (saved.projectId && projects.some((p) => p.id === saved.projectId)) {
          setActiveProjectId(saved.projectId);
          setLastUsedWorkItemId(saved.workItemId || '');
          return;
        }
      } catch {
        // ignore
      }
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId],
  );

  // Real Mode: subscribe to subcollections of activeProject
  useEffect(() => {
    if (isDemoActive || !authUser || !activeProject) return;
    const pid = activeProject.id;
    const uid = authUser.uid;
    const unsubs = [
      subscribeProjectMembers(pid, uid, setRealMembers),
      subscribeProjectSubcollection<WorkItem>(
        pid,
        'workItems',
        uid,
        (id, d) => ({ ...(d as unknown as WorkItem), id, checklist: Array.isArray(d.checklist) ? (d.checklist as WorkItem['checklist']) : [] }),
        setRealWorkItems,
      ),
      subscribeProjectSubcollection<DailyLog>(
        pid,
        'dailyLogs',
        uid,
        (id, d) => ({
          ...(d as unknown as DailyLog),
          id,
          entries: Array.isArray(d.entries) ? (d.entries as DailyLog['entries']) : [],
          issues: Array.isArray(d.issues) ? (d.issues as DailyLog['issues']) : [],
          photoIds: Array.isArray(d.photoIds) ? (d.photoIds as string[]) : [],
          acceptanceIds: Array.isArray(d.acceptanceIds) ? (d.acceptanceIds as string[]) : [],
          revisionHistory: Array.isArray(d.revisionHistory) ? (d.revisionHistory as DailyLog['revisionHistory']) : [],
        }),
        setRealDailyLogs,
      ),
      subscribeProjectSubcollection<MediaAsset>(
        pid,
        'media',
        uid,
        (id, d) => ({ ...(d as unknown as MediaAsset), id }),
        setRealMedia,
      ),
      subscribeProjectSubcollection<CustomFolder>(
        pid,
        'folders',
        uid,
        (id, d) => ({ ...(d as unknown as CustomFolder), id }),
        setRealFolders,
      ),
      subscribeProjectSubcollection<AcceptanceRecord>(
        pid,
        'acceptances',
        uid,
        (id, d) => ({
          ...(d as unknown as AcceptanceRecord),
          id,
          signers: Array.isArray(d.signers) ? (d.signers as AcceptanceRecord['signers']) : [],
          photoIds: Array.isArray(d.photoIds) ? (d.photoIds as string[]) : [],
          revisionHistory: Array.isArray(d.revisionHistory) ? (d.revisionHistory as AcceptanceRecord['revisionHistory']) : [],
        }),
        setRealAcceptances,
      ),
      subscribeProjectSubcollection<DocumentTemplate>(
        pid,
        'templates',
        uid,
        (id, d) => ({
          ...(d as unknown as DocumentTemplate),
          id,
          requiredFields: Array.isArray(d.requiredFields) ? (d.requiredFields as string[]) : [],
          fieldMappings: Array.isArray(d.fieldMappings) ? (d.fieldMappings as DocumentTemplate['fieldMappings']) : [],
        }),
        setRealTemplates,
      ),
      subscribeProjectSubcollection<LegalBasis>(
        pid,
        'legalBases',
        uid,
        (id, d) => ({ ...(d as unknown as LegalBasis), id }),
        setRealLegalBases,
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [isDemoActive, authUser, activeProject?.id]);

  // Scoped project collections
  const pid = activeProject?.id || '';
  const members = isDemoActive
    ? demoData.members.filter((m) => m.projectId === pid)
    : realMembers;
  const workItems = isDemoActive
    ? demoData.workItems.filter((w) => w.projectId === pid)
    : realWorkItems;
  const dailyLogs = isDemoActive
    ? demoData.dailyLogs.filter((l) => l.projectId === pid)
    : realDailyLogs;
  const media = isDemoActive
    ? demoData.media.filter((m) => m.projectId === pid)
    : realMedia;
  const customFolders = isDemoActive
    ? demoData.folders.filter((f) => f.projectId === pid)
    : realFolders;
  const acceptances = isDemoActive
    ? demoData.acceptances.filter((a) => a.projectId === pid)
    : realAcceptances;
  const templates = isDemoActive
    ? demoData.templates.filter((t) => t.projectId === pid)
    : realTemplates;
  const legalBases = isDemoActive
    ? demoData.legalBases.filter((lb) => lb.projectId === pid)
    : realLegalBases;

  // Current user identity & RBAC permissions
  const currentUserId = authUser?.uid || DEMO_USER_ID;
  const currentUserName =
    authUser?.displayName || authUser?.email || 'Nguyễn Minh Quân (Demo)';

  const currentUserRole: UserRole = useMemo(() => {
    if (isDemoActive) return demoRole;
    if (authUser?.email === 'buitienphat234@gmail.com') return 'quan_tri';
    if (activeProject && authUser && activeProject.ownerId === authUser.uid) return 'quan_ly_du_an';
    const found = members.find((m) => m.uid === authUser?.uid);
    return found?.role || 'chi_xem';
  }, [isDemoActive, demoRole, authUser, activeProject, members]);

  const perms = getRolePermissions(currentUserRole);

  const rememberContext = (projectId: string, workItemId?: string) => {
    setActiveProjectId(projectId);
    if (workItemId !== undefined) setLastUsedWorkItemId(workItemId);
    try {
      localStorage.setItem(
        LAST_CONTEXT_KEY,
        JSON.stringify({ projectId, workItemId: workItemId ?? lastUsedWorkItemId }),
      );
    } catch {
      // ignore
    }
  };

  // Document title sync with configurable app name
  useEffect(() => {
    document.title = `${settings.appName} — Quản lý thi công & Hồ sơ công trình`;
  }, [settings.appName]);

  // --- Handlers ---
  const handleSignInGoogle = async () => {
    setAuthError('');
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `Đăng nhập Google không thành công: ${err.message}`
          : 'Đăng nhập Google không thành công.',
      );
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setDemoMode(true);
  };

  const handleSaveSettings = async (next: CompanySettings) => {
    setSettings(next);
    if (!isDemoActive && authUser) {
      await saveCompanySettingsFS(authUser.uid, next);
    }
  };

  const handleCreateProject = async (
    input: Omit<Project, 'id' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>,
  ) => {
    const newId = isDemoActive ? `demo-prj-${Date.now()}` : `prj_${Date.now()}`;
    const now = new Date().toISOString();
    const project: Project = {
      ...input,
      id: newId,
      ownerId: currentUserId,
      memberUids: [currentUserId],
      isDemo: isDemoActive,
      createdAt: now,
      updatedAt: now,
    };

    const initTemplate: DocumentTemplate = {
      id: `tpl_nk_${Date.now()}`,
      projectId: newId,
      code: 'BM-NK-01',
      name: 'Nhật ký thi công xây dựng (Mẫu khởi tạo)',
      docKind: 'nhat_ky',
      version: 'v1.0-khoi-tao',
      effectiveDate: getTodayHoChiMinh(),
      approver: '',
      approvalNote: 'Mẫu khởi tạo — cần duyệt nội bộ/CĐT trước khi áp dụng chính thức.',
      isApproved: false,
      requiredFields: ['workDate', 'weather', 'entries'],
      fieldMappings: [],
      ownerId: currentUserId,
      memberUids: [currentUserId],
      createdAt: now,
      updatedAt: now,
    };

    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        templates: [...prev.templates, initTemplate],
        members: [
          ...prev.members,
          {
            uid: currentUserId,
            projectId: newId,
            displayName: currentUserName,
            role: 'quan_ly_du_an',
            addedBy: currentUserId,
            createdAt: now,
          },
        ],
      }));
    } else {
      await createProjectFS(project);
      await saveMemberFS({
        uid: currentUserId,
        projectId: newId,
        displayName: currentUserName,
        role: 'quan_ly_du_an',
        addedBy: currentUserId,
        createdAt: now,
      });
      await saveTemplateFS(initTemplate, true);
    }
    rememberContext(newId, '');
  };

  const handleAddCustomCategory = async (projectId: string, categoryGroup: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    if (target.customCategories.includes(categoryGroup)) return;
    const updated: Project = {
      ...target,
      customCategories: [...target.customCategories, categoryGroup],
      updatedAt: new Date().toISOString(),
    };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    } else {
      await updateProjectFS(updated);
    }
  };

  const handleCreateWorkItem = async (
    input: Omit<WorkItem, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const item: WorkItem = {
      ...input,
      id: `wi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: activeProject.id,
      ownerId: currentUserId,
      memberUids: activeProject.memberUids,
      createdAt: now,
      updatedAt: now,
    };
    if (isDemoActive) {
      setDemoData((prev) => ({ ...prev, workItems: [item, ...prev.workItems] }));
    } else {
      await saveWorkItemFS(item, true);
    }
  };

  const handleUpdateWorkItemStatus = async (itemId: string, status: WorkItemStatus) => {
    const existing = workItems.find((w) => w.id === itemId);
    if (!existing) return;
    const updated = { ...existing, status, updatedAt: new Date().toISOString() };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === itemId ? updated : w)),
      }));
    } else {
      await saveWorkItemFS(updated, false);
    }
  };

  const handleAddMember = async (m: { uid: string; displayName: string; email?: string; role: UserRole }) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const member: ProjectMember = {
      uid: m.uid,
      projectId: activeProject.id,
      displayName: m.displayName,
      email: m.email,
      role: m.role,
      addedBy: currentUserId,
      createdAt: now,
    };
    const nextMemberUids = activeProject.memberUids.includes(m.uid)
      ? activeProject.memberUids
      : [...activeProject.memberUids, m.uid];
    const updatedProject = { ...activeProject, memberUids: nextMemberUids, updatedAt: now };

    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === activeProject.id ? updatedProject : p)),
        members: [...prev.members.filter((x) => !(x.projectId === activeProject.id && x.uid === m.uid)), member],
      }));
    } else {
      await updateProjectFS(updatedProject);
      await saveMemberFS(member);
    }
  };

  const handleSaveLegalBasis = async (
    input: Omit<LegalBasis, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const isNew = !existingId;
    const basis: LegalBasis = {
      ...input,
      id: existingId || `lb_${Date.now()}`,
      projectId: activeProject.id,
      ownerId: currentUserId,
      memberUids: activeProject.memberUids,
      createdAt: now,
      updatedAt: now,
    };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        legalBases: isNew
          ? [basis, ...prev.legalBases]
          : prev.legalBases.map((x) => (x.id === basis.id ? basis : x)),
      }));
    } else {
      await saveLegalBasisFS(basis, isNew);
    }
  };

  const handleSaveDailyLog = async (log: DailyLog, isNew: boolean) => {
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        dailyLogs: isNew
          ? [log, ...prev.dailyLogs]
          : prev.dailyLogs.map((l) => (l.id === log.id ? log : l)),
      }));
    } else {
      await saveDailyLogFS(log, isNew);
    }
  };

  // Upload batch of photos -> auto classify folder -> link to day's draft daily log
  const handleUploadAndLinkBatch = async (params: {
    projectId: string;
    workItemId: string;
    categoryName: string;
    workItemName: string;
    workDate: string;
    zone: string;
    contractor: string;
    assignee: string;
    locationText: string;
    batchNote: string;
    saveAsDraftOnly: boolean;
    items: Array<{
      clientId: string;
      file: File;
      caption: string;
      docType: MediaDocType;
      sha256: string;
    }>;
    onProgress: (clientId: string, pct: number, status: 'uploading' | 'done' | 'error', err?: string) => void;
  }) => {
    const project = projects.find((p) => p.id === params.projectId);
    if (!project) return;
    rememberContext(project.id, params.workItemId);

    const createdMediaIds: string[] = [];
    const now = new Date().toISOString();

    for (const item of params.items) {
      params.onProgress(item.clientId, 25, 'uploading');
      try {
        const uploaded = await uploadBinaryFile({
          projectId: project.id,
          file: item.file,
          fileId: item.clientId, // Deterministic ID prevents duplicates on retry!
        });
        params.onProgress(item.clientId, 75, 'uploading');

        const folderPath = buildCanonicalFolderPath({
          projectCodeOrName: project.code || project.name,
          categoryName: params.categoryName,
          workDate: params.workDate,
          docType: item.docType,
        });

        const asset: MediaAsset = {
          id: item.clientId,
          projectId: project.id,
          originalFileName: uploaded.originalFileName,
          originalUrl: uploaded.url,
          previewUrl: uploaded.url,
          sha256: uploaded.sha256 || item.sha256,
          sizeBytes: uploaded.sizeBytes,
          uploadedBy: currentUserId,
          uploadedByName: currentUserName,
          capturedAt: '', // Empty when no EXIF metadata — never fabricated
          workDate: params.workDate,
          categoryName: params.categoryName,
          workItemId: params.workItemId,
          workItemName: params.workItemName,
          docType: item.docType,
          folderPath,
          caption: item.caption.trim(),
          batchNote: params.batchNote.trim(),
          zone: params.zone.trim(),
          contractor: params.contractor.trim(),
          assignee: params.assignee.trim(),
          locationText: params.locationText.trim(),
          syncStatus: 'da_dong_bo',
          memberUids: project.memberUids,
          createdAt: now,
          updatedAt: now,
        };

        if (isDemoActive) {
          setDemoData((prev) => ({
            ...prev,
            media: [asset, ...prev.media.filter((m) => m.id !== asset.id)],
          }));
        } else {
          await saveMediaAssetFS(asset, true);
        }
        createdMediaIds.push(asset.id);
        params.onProgress(item.clientId, 100, 'done');
      } catch (err) {
        params.onProgress(
          item.clientId,
          0,
          'error',
          err instanceof Error ? err.message : 'Lỗi tải ảnh lên máy chủ.',
        );
      }
    }

    // Automatically link photos and batch note to the daily log draft for workDate
    if (!params.saveAsDraftOnly && (createdMediaIds.length > 0 || params.batchNote.trim())) {
      const existingLog = dailyLogs.find((l) => l.workDate === params.workDate);
      if (existingLog) {
        const mergedPhotos = Array.from(new Set([...existingLog.photoIds, ...createdMediaIds]));
        const appendedNote = params.batchNote.trim()
          ? [existingLog.stakeholderNotes, `[Ghi nhận hiện trường ${params.categoryName}]: ${params.batchNote.trim()}`]
              .filter(Boolean)
              .join('\n')
          : existingLog.stakeholderNotes;
        const updatedLog: DailyLog = {
          ...existingLog,
          photoIds: mergedPhotos,
          stakeholderNotes: appendedNote,
          updatedAt: now,
          revisionHistory: [
            ...existingLog.revisionHistory,
            {
              version: existingLog.version,
              at: now,
              by: currentUserName,
              action: `Tự động liên kết ${createdMediaIds.length} ảnh hiện trường`,
            },
          ],
        };
        await handleSaveDailyLog(updatedLog, false);
      } else {
        const newLog: DailyLog = {
          id: `log_${Date.now()}`,
          projectId: project.id,
          workDate: params.workDate,
          packageName: project.packageName || '',
          categoryScope:
            project.logScope === 'gop_goi_thau' ? 'Gộp theo gói thầu' : params.categoryName,
          weather: '', // Never fabricated
          temperature: '',
          siteCondition: '',
          entries: params.workItemName
            ? [
                {
                  id: `e_${Date.now()}`,
                  workItemId: params.workItemId,
                  categoryName: params.categoryName,
                  workName: params.workItemName,
                  zone: params.zone,
                  floor: '',
                  axis: '',
                  actualQty: null,
                  unit: '',
                  plannedEstimateQty: null,
                  estimateSource: '',
                  laborCount: null,
                  teamName: params.contractor,
                  equipment: '',
                  materials: '',
                  notes: params.batchNote.trim(),
                },
              ]
            : [],
          acceptanceIds: [],
          issues: [],
          stakeholderNotes: params.batchNote.trim(),
          photoIds: createdMediaIds,
          authorId: currentUserId,
          authorName: currentUserName,
          reviewerName: '',
          memberUids: project.memberUids,
          status: 'nhap',
          version: 1,
          revisionHistory: [
            {
              version: 1,
              at: now,
              by: currentUserName,
              action: `Tạo bản nháp nhật ký tự động từ đợt tải ${createdMediaIds.length} ảnh`,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        await handleSaveDailyLog(newLog, true);
      }
    }
  };

  const handleSyncOfflineQueue = async () => {
    const remaining: OfflineDraftItem[] = [];
    for (const draft of offlineQueue) {
      try {
        const res = await fetch(draft.dataUrl);
        const blob = await res.blob();
        const file = new File([blob], draft.originalFileName, { type: blob.type || 'image/jpeg' });
        await handleUploadAndLinkBatch({
          projectId: draft.projectId,
          workItemId: draft.workItemId,
          categoryName: draft.categoryName,
          workItemName: draft.workItemName,
          workDate: draft.workDate,
          zone: draft.zone,
          contractor: draft.contractor,
          assignee: draft.assignee,
          locationText: '',
          batchNote: draft.batchNote,
          saveAsDraftOnly: false,
          items: [
            {
              clientId: draft.localId,
              file,
              caption: draft.caption,
              docType: draft.docType,
              sha256: draft.sha256,
            },
          ],
          onProgress: () => {},
        });
      } catch {
        remaining.push({ ...draft, retryCount: draft.retryCount + 1 });
      }
    }
    setOfflineQueue(remaining);
  };

  const handleCreateFolder = async (folderPath: string) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const folder: CustomFolder = {
      id: `fld_${Date.now()}`,
      projectId: activeProject.id,
      path: folderPath,
      createdBy: currentUserId,
      memberUids: activeProject.memberUids,
      createdAt: now,
    };
    if (isDemoActive) {
      setDemoData((prev) => ({ ...prev, folders: [...prev.folders, folder] }));
    } else {
      await saveCustomFolderFS(folder, true);
    }
  };

  const handleRenameFolder = async (oldPath: string, newPath: string) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        folders: prev.folders.map((f) => (f.path === oldPath ? { ...f, path: newPath } : f)),
        media: prev.media.map((m) =>
          m.folderPath === oldPath ? { ...m, folderPath: newPath, updatedAt: now } : m,
        ),
      }));
    } else {
      for (const f of customFolders.filter((x) => x.path === oldPath)) {
        await saveCustomFolderFS({ ...f, path: newPath }, false);
      }
      for (const m of media.filter((x) => x.folderPath === oldPath)) {
        await saveMediaAssetFS({ ...m, folderPath: newPath, updatedAt: now }, false);
      }
    }
  };

  const handleMoveMedia = async (mediaId: string, newFolderPath: string) => {
    const target = media.find((m) => m.id === mediaId);
    if (!target) return;
    const updated = { ...target, folderPath: newFolderPath, updatedAt: new Date().toISOString() };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        media: prev.media.map((m) => (m.id === mediaId ? updated : m)),
      }));
    } else {
      await saveMediaAssetFS(updated, false);
    }
  };

  const handleSaveAnnotatedCopy = async (mediaId: string, dataUrl: string) => {
    const target = media.find((m) => m.id === mediaId);
    if (!target || !activeProject) return;
    const res = await authFetch('/api/files/upload-annotated', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: activeProject.id, mediaId, dataUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lưu bản sao chú thích thất bại.');
    const updated = {
      ...target,
      annotatedUrl: data.annotatedUrl,
      updatedAt: new Date().toISOString(),
    };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        media: prev.media.map((m) => (m.id === mediaId ? updated : m)),
      }));
    } else {
      await saveMediaAssetFS(updated, false);
    }
  };

  const handleSaveAcceptance = async (
    rec: AcceptanceRecord,
    isNew: boolean,
    action?: 'edit' | 'workflow' | 'reopen' | 'sign',
  ) => {
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        acceptances: isNew
          ? [rec, ...prev.acceptances]
          : prev.acceptances.map((a) => (a.id === rec.id ? rec : a)),
      }));
    } else {
      await saveAcceptanceFS(rec, isNew, action);
    }
  };

  const handleUploadSignedScan = async (record: AcceptanceRecord, file: File) => {
    if (!activeProject) return;
    const uploaded = await uploadBinaryFile({
      projectId: activeProject.id,
      file,
      fileId: `signed_${record.id}_v${record.version}`,
    });
    const updated: AcceptanceRecord = {
      ...record,
      signatureStatus: 'da_nhan_du_ban_ky',
      signedFileUrl: uploaded.url,
      signedFileName: uploaded.originalFileName,
      signedVersion: record.version,
      revisionHistory: [
        ...record.revisionHistory,
        {
          version: record.version,
          at: new Date().toISOString(),
          by: currentUserName,
          action: `Đính kèm bản đã ký (${uploaded.originalFileName}) cho phiên bản v${record.version}`,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    await handleSaveAcceptance(updated, false, 'sign');
  };

  const handleUpdateChecklistItem = async (
    workItemId: string,
    checklistId: string,
    status: ChecklistStatus,
  ) => {
    const wi = workItems.find((w) => w.id === workItemId);
    if (!wi) return;
    const updated: WorkItem = {
      ...wi,
      checklist: wi.checklist.map((c) => (c.id === checklistId ? { ...c, status } : c)),
      updatedAt: new Date().toISOString(),
    };
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        workItems: prev.workItems.map((w) => (w.id === workItemId ? updated : w)),
      }));
    } else {
      await saveWorkItemFS(updated, false);
    }
  };

  const handleSaveTemplate = async (tpl: DocumentTemplate, isNew: boolean) => {
    if (isDemoActive) {
      setDemoData((prev) => ({
        ...prev,
        templates: isNew
          ? [tpl, ...prev.templates]
          : prev.templates.map((t) => (t.id === tpl.id ? tpl : t)),
      }));
    } else {
      await saveTemplateFS(tpl, isNew);
    }
  };

  const handleImportWorkItems = async (
    items: Array<Omit<WorkItem, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>>,
  ) => {
    for (const item of items) {
      await handleCreateWorkItem(item);
    }
  };

  const handleExportLogPdf = async (log: DailyLog) => {
    if (!activeProject) return;
    const tpl = templates.find((t) => t.docKind === 'nhat_ky');
    const attached = media.filter((m) => log.photoIds.includes(m.id));
    await downloadExportFile(
      '/api/export/pdf',
      {
        projectId: activeProject.id,
        kind: 'daily_log',
        companyName: settings.companyName,
        project: activeProject,
        dailyLog: log,
        template: tpl,
        photos: attached,
      },
      `NhatKy_${activeProject.code}_${log.workDate}.pdf`,
    );
  };

  const handleExportRecord = async (record: AcceptanceRecord, format: 'pdf' | 'docx' | 'xlsx') => {
    if (!activeProject) return;
    const tpl = templates.find((t) => t.id === record.templateId);
    const attached = media.filter((m) => record.photoIds.includes(m.id));
    if (format === 'pdf') {
      await downloadExportFile(
        '/api/export/pdf',
        {
          projectId: activeProject.id,
          kind: 'acceptance',
          companyName: settings.companyName,
          project: activeProject,
          acceptance: record,
          template: tpl,
          photos: attached,
        },
        `${record.recordNo}.pdf`,
      );
    } else if (format === 'docx') {
      await downloadExportFile(
        '/api/export/docx',
        {
          projectId: activeProject.id,
          project: activeProject,
          acceptance: record,
          template: tpl,
          photos: attached,
        },
        `${record.recordNo}.docx`,
      );
    } else {
      await downloadExportFile(
        '/api/export/xlsx',
        {
          projectId: activeProject.id,
          project: activeProject,
          workItems,
          dailyLogs,
          acceptances,
        },
        `${activeProject.code}_DuLieuThiCong.xlsx`,
      );
    }
  };

  const handleExportZip = async (filteredMedia: MediaAsset[]) => {
    if (!activeProject) return;
    await downloadExportFile(
      '/api/export/zip',
      {
        projectId: activeProject.id,
        project: activeProject,
        media: filteredMedia,
        dailyLogs,
        acceptances,
      },
      `${activeProject.code}_HoSoCongTrinh.zip`,
    );
  };

  const handleDraftLogWithAi = async (params: {
    notes: string;
    photoIds: string[];
    workDate: string;
  }): Promise<string> => {
    if (!activeProject) throw new Error('Chưa chọn dự án.');
    const attached = media.filter((m) => params.photoIds.includes(m.id));
    const res = await authFetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: activeProject.id,
        mode: 'draft_log',
        prompt: `Hãy chuyển ghi chú ngắn sau thành dự thảo Nhật ký thi công ngày ${params.workDate}. Giữ đúng dữ kiện người dùng nhập, mọi mục thiếu ghi "Cần bổ sung":\n\n${params.notes}`,
        projectPhotos: attached,
        projectContext: {
          project: { code: activeProject.code, name: activeProject.name },
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Không thể gọi AI.');
    return data.text || '';
  };

  const handleCreateDraftLogFromAi = async (aiText: string, photoIds: string[]) => {
    if (!activeProject) return;
    const today = getTodayHoChiMinh();
    const now = new Date().toISOString();
    const draft: DailyLog = {
      id: `log_ai_${Date.now()}`,
      projectId: activeProject.id,
      workDate: today,
      packageName: activeProject.packageName || '',
      categoryScope: 'Dự thảo từ Trợ lý AI (cần kỹ sư kiểm tra)',
      weather: '',
      temperature: '',
      siteCondition: '',
      entries: [],
      acceptanceIds: [],
      issues: [],
      stakeholderNotes: `[Dự thảo từ Trợ lý AI — cần kỹ sư kiểm tra & bổ sung]:\n${aiText}`,
      photoIds,
      authorId: currentUserId,
      authorName: currentUserName,
      reviewerName: '',
      memberUids: activeProject.memberUids,
      status: 'nhap',
      version: 1,
      revisionHistory: [
        { version: 1, at: now, by: currentUserName, action: 'Tạo bản nháp từ Trợ lý AI sau khi người dùng xác nhận' },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await handleSaveDailyLog(draft, true);
  };

  const handleExportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isDemoActive ? 'demo' : 'firebase',
      settings,
      data: isDemoActive
        ? demoData
        : {
            projects: realProjects,
            members: realMembers,
            workItems: realWorkItems,
            dailyLogs: realDailyLogs,
            media: realMedia,
            folders: realFolders,
            acceptances: realAcceptances,
            templates: realTemplates,
            legalBases: realLegalBases,
          },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BIC_Backup_${getTodayHoChiMinh()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleRestoreBackupJson = async (file: File) => {
    const txt = await file.text();
    const parsed = JSON.parse(txt);
    if (parsed?.settings) setSettings(parsed.settings);
    if (isDemoActive && parsed?.data?.projects) {
      setDemoData(parsed.data);
    }
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center">
          <BrandMark appName={settings.appName} logoUrl={settings.logoUrl} />
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          {isDemoActive ? (
            <div className="space-y-2">
              <p className="text-xs text-amber-800 font-medium">
                Chế độ Demo (dữ liệu minh họa)
              </p>
              <button
                type="button"
                onClick={handleSignInGoogle}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F294A] bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                <LogIn className="w-3.5 h-3.5" />
                Đăng nhập Google (Lưu thật)
              </button>
            </div>
          ) : (
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-slate-900 truncate">{currentUserName}</p>
              <p className="text-emerald-700">Dữ liệu thật · Firestore</p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col z-10 shadow-xl">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <BrandMark appName={settings.appName} logoUrl={settings.logoUrl} />
              <button
                type="button"
                aria-label="Đóng menu"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Menu di động" className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl ${
                      active ? 'bg-[#0F294A] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Contextual Top Bar (<= 56px on mobile to honor 15% sticky cap) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở danh mục điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="font-display font-bold text-slate-900 truncate">
                {activeNavItem.label}
              </span>
              {activeProject && (
                <>
                  <span className="hidden sm:inline text-slate-300">/</span>
                  <select
                    aria-label="Chọn dự án đang làm việc"
                    value={activeProject.id}
                    onChange={(e) => rememberContext(e.target.value)}
                    className="hidden sm:block max-w-[260px] truncate text-xs font-semibold text-[#0F294A] bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                <WifiOff className="w-3.5 h-3.5" />
                Ngoại tuyến
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveNav('cong_viec_hom_nay')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F294A] text-white text-xs font-semibold rounded-xl hover:bg-[#163B68] whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              Ghi nhận hôm nay
            </button>
          </div>
        </header>

        {authError && (
          <div className="mx-4 lg:mx-8 mt-4 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-2.5 rounded-xl">
            {authError}
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {activeNav === 'tong_quan' && (
            <DashboardView
              activeProject={activeProject}
              workItems={workItems}
              dailyLogs={dailyLogs}
              acceptances={acceptances}
              media={media}
              offlineQueueCount={offlineQueue.length}
              isDemoMode={isDemoActive}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === 'du_an' && (
            <ProjectsView
              projects={projects}
              activeProject={activeProject}
              workItems={workItems}
              members={members}
              legalBases={legalBases}
              canEditProject={perms.canEditProject}
              canWriteFieldData={perms.canWriteFieldData}
              onSelectProject={(id) => rememberContext(id)}
              onCreateProject={handleCreateProject}
              onAddCustomCategory={handleAddCustomCategory}
              onCreateWorkItem={handleCreateWorkItem}
              onUpdateWorkItemStatus={handleUpdateWorkItemStatus}
              onAddMember={handleAddMember}
              onSaveLegalBasis={handleSaveLegalBasis}
            />
          )}

          {activeNav === 'cong_viec_hom_nay' && (
            <TodayCaptureView
              projects={projects}
              activeProject={activeProject}
              workItems={workItems}
              lastUsedWorkItemId={lastUsedWorkItemId}
              canWriteFieldData={perms.canWriteFieldData}
              offlineQueue={offlineQueue}
              isOnline={isOnline}
              onSelectProject={(id) => rememberContext(id)}
              onUploadAndLinkBatch={handleUploadAndLinkBatch}
              onSaveOfflineDraft={(drafts) => setOfflineQueue((prev) => [...prev, ...drafts])}
              onSyncOfflineQueue={handleSyncOfflineQueue}
              onRemoveOfflineItem={(id) =>
                setOfflineQueue((prev) => prev.filter((item) => item.localId !== id))
              }
            />
          )}

          {activeNav === 'nhat_ky' && (
            <DailyLogsView
              companyName={settings.companyName}
              activeProject={activeProject}
              workItems={workItems}
              dailyLogs={dailyLogs}
              media={media}
              templates={templates}
              canWriteFieldData={perms.canWriteFieldData}
              currentUserName={currentUserName}
              onSaveDailyLog={handleSaveDailyLog}
              onExportLogPdf={handleExportLogPdf}
              onDraftWithAi={handleDraftLogWithAi}
            />
          )}

          {activeNav === 'anh_tai_lieu' && (
            <MediaLibraryView
              activeProject={activeProject}
              media={media}
              customFolders={customFolders}
              canWriteFieldData={perms.canWriteFieldData}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={handleRenameFolder}
              onMoveMedia={handleMoveMedia}
              onSaveAnnotatedCopy={handleSaveAnnotatedCopy}
              onExportZip={handleExportZip}
            />
          )}

          {activeNav === 'nghiem_thu' && (
            <AcceptanceView
              activeProject={activeProject}
              workItems={workItems}
              dailyLogs={dailyLogs}
              acceptances={acceptances}
              media={media}
              templates={templates}
              currentUserRole={currentUserRole}
              currentUserName={currentUserName}
              canWriteFieldData={perms.canWriteFieldData}
              onSaveAcceptance={handleSaveAcceptance}
              onUploadSignedScan={handleUploadSignedScan}
              onUpdateChecklistItem={handleUpdateChecklistItem}
              onExportRecord={handleExportRecord}
            />
          )}

          {activeNav === 'bieu_mau' && (
            <TemplatesView
              activeProject={activeProject}
              workItems={workItems}
              templates={templates}
              canWriteFieldData={perms.canWriteFieldData}
              canApproveInternal={perms.canApproveInternal}
              currentUserName={currentUserName}
              onSaveTemplate={handleSaveTemplate}
              onImportWorkItems={handleImportWorkItems}
            />
          )}

          {activeNav === 'tro_ly_ai' && (
            <AiAssistantView
              activeProject={activeProject}
              workItems={workItems}
              dailyLogs={dailyLogs}
              acceptances={acceptances}
              media={media}
              geminiConfigured={Boolean(health?.geminiConfigured)}
              canWriteFieldData={perms.canWriteFieldData}
              onCreateDraftLogFromAi={handleCreateDraftLogFromAi}
            />
          )}

          {activeNav === 'cai_dat' && (
            <SettingsView
              settings={settings}
              health={health}
              firestoreStatus={firestoreStatus}
              isDemoMode={isDemoActive}
              authUser={
                authUser
                  ? { uid: authUser.uid, email: authUser.email, displayName: authUser.displayName }
                  : null
              }
              currentRole={currentUserRole}
              onChangeDemoRole={setDemoRole}
              onSaveSettings={handleSaveSettings}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onExportBackupJson={handleExportBackupJson}
              onRestoreBackupJson={handleRestoreBackupJson}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Tab Bar (56px height -> total sticky mobile chrome ~112px = 13.2% < 15% cap!) */}
      <nav
        aria-label="Thanh điều hướng nhanh trên điện thoại"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {(
            [
              'tong_quan',
              'cong_viec_hom_nay',
              'nhat_ky',
              'anh_tai_lieu',
              'nghiem_thu',
            ] as ActiveNavSection[]
          ).map((navId) => {
            const item = NAV_ITEMS.find((n) => n.id === navId)!;
            const Icon = item.icon;
            const active = activeNav === navId;
            return (
              <button
                key={navId}
                type="button"
                onClick={() => setActiveNav(navId)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  active ? 'text-[#0F294A]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[68px]">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
