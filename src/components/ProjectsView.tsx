import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Plus,
  Scale,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import type {
  LegalBasis,
  LegalBasisType,
  Project,
  ProjectMember,
  UserRole,
  VerificationStatus,
  WorkItem,
  WorkItemStatus,
} from '../types/construction';
import {
  DEFAULT_CATEGORY_GROUPS,
  LEGAL_BASIS_LABELS,
  ROLE_LABELS,
} from '../utils/constructionRules';

interface ProjectsViewProps {
  projects: Project[];
  activeProject: Project | null;
  workItems: WorkItem[];
  members: ProjectMember[];
  legalBases: LegalBasis[];
  canEditProject: boolean;
  canWriteFieldData: boolean;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (project: Omit<Project, 'id' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onAddCustomCategory: (projectId: string, categoryGroup: string) => Promise<void>;
  onCreateWorkItem: (item: Omit<WorkItem, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateWorkItemStatus: (itemId: string, status: WorkItemStatus) => Promise<void>;
  onAddMember: (member: { uid: string; displayName: string; email?: string; role: UserRole }) => Promise<void>;
  onSaveLegalBasis: (basis: Omit<LegalBasis, 'id' | 'projectId' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
}

const WORK_STATUS_LABELS: Record<WorkItemStatus, string> = {
  chua_bat_dau: 'Chưa bắt đầu',
  dang_thi_cong: 'Đang thi công',
  cho_nghiem_thu: 'Chờ nghiệm thu',
  hoan_thanh: 'Hoàn thành',
  qua_han: 'Quá hạn',
};

const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  chua_xac_minh: 'Chưa xác minh',
  da_xac_minh: 'Đã xác minh',
  het_hieu_luc: 'Hết hiệu lực',
};

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  activeProject,
  workItems,
  members,
  legalBases,
  canEditProject,
  canWriteFieldData,
  onSelectProject,
  onCreateProject,
  onAddCustomCategory,
  onCreateWorkItem,
  onUpdateWorkItemStatus,
  onAddMember,
  onSaveLegalBasis,
}) => {
  const [subTab, setSubTab] = useState<'hang_muc' | 'thong_tin' | 'can_cu' | 'phan_quyen'>('hang_muc');
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showWorkForm, setShowWorkForm] = useState(false);
  const [showLegalForm, setShowLegalForm] = useState(false);
  const [customGroupInput, setCustomGroupInput] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [formError, setFormError] = useState('');

  // New project form state
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pAddress, setPAddress] = useState('');
  const [pInvestor, setPInvestor] = useState('');
  const [pSupervisor, setPSupervisor] = useState('');
  const [pMainContractor, setPMainContractor] = useState('BIC Construction');
  const [pSubContractors, setPSubContractors] = useState('');
  const [pPackage, setPPackage] = useState('');
  const [pContractNo, setPContractNo] = useState('');
  const [pStart, setPStart] = useState('');
  const [pEnd, setPEnd] = useState('');
  const [pLogScope, setPLogScope] = useState<'gop_goi_thau' | 'tach_hang_muc'>('gop_goi_thau');

  // New work item form state
  const [wGroup, setWGroup] = useState('BTCT');
  const [wCategory, setWCategory] = useState('');
  const [wName, setWName] = useState('');
  const [wZone, setWZone] = useState('');
  const [wFloor, setWFloor] = useState('');
  const [wAxis, setWAxis] = useState('');
  const [wContractor, setWContractor] = useState('');
  const [wAssignee, setWAssignee] = useState('');
  const [wUnit, setWUnit] = useState('m²');
  const [wPlanned, setWPlanned] = useState('');
  const [wStart, setWStart] = useState('');
  const [wDue, setWDue] = useState('');

  // New member state
  const [mUid, setMUid] = useState('');
  const [mName, setMName] = useState('');
  const [mRole, setMRole] = useState<UserRole>('ky_su');

  // New legal basis state
  const [lbType, setLbType] = useState<LegalBasisType>('chu_dau_tu');
  const [lbTitle, setLbTitle] = useState('');
  const [lbCode, setLbCode] = useState('');
  const [lbSource, setLbSource] = useState('');
  const [lbScope, setLbScope] = useState('');

  const availableGroups = [
    ...DEFAULT_CATEGORY_GROUPS,
    ...(activeProject?.customCategories || []),
  ];

  const filteredItems =
    groupFilter === 'all'
      ? workItems
      : workItems.filter((w) => w.categoryGroup === groupFilter);

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!pCode.trim() || !pName.trim()) {
      setFormError('Vui lòng nhập mã dự án và tên dự án.');
      return;
    }
    await onCreateProject({
      code: pCode.trim(),
      name: pName.trim(),
      address: pAddress.trim(),
      investor: pInvestor.trim(),
      supervisor: pSupervisor.trim(),
      mainContractor: pMainContractor.trim(),
      subContractors: pSubContractors.trim(),
      packageName: pPackage.trim(),
      contractNo: pContractNo.trim(),
      startDate: pStart,
      expectedEndDate: pEnd,
      logScope: pLogScope,
      customCategories: [],
    });
    setPCode('');
    setPName('');
    setPAddress('');
    setPInvestor('');
    setPSupervisor('');
    setPSubContractors('');
    setPPackage('');
    setPContractNo('');
    setShowProjectForm(false);
  };

  const handleWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!wCategory.trim() || !wName.trim()) {
      setFormError('Vui lòng nhập tên hạng mục và tên công tác.');
      return;
    }
    const parsedQty = wPlanned.trim() === '' ? null : Number(wPlanned);
    if (parsedQty !== null && (!Number.isFinite(parsedQty) || parsedQty < 0)) {
      setFormError('Khối lượng kế hoạch phải là số không âm.');
      return;
    }
    await onCreateWorkItem({
      packageName: activeProject?.packageName || '',
      categoryGroup: wGroup,
      categoryName: wCategory.trim(),
      workName: wName.trim(),
      zone: wZone.trim(),
      floor: wFloor.trim(),
      axis: wAxis.trim(),
      contractor: wContractor.trim(),
      assignee: wAssignee.trim(),
      unit: wUnit.trim(),
      plannedQty: parsedQty,
      actualQty: null,
      startDate: wStart,
      dueDate: wDue,
      status: 'dang_thi_cong',
      checklist: [
        {
          id: `ck_${Date.now()}`,
          docName: 'Phiếu yêu cầu nghiệm thu & ảnh hiện trường trước/trong/sau',
          sourceLabel: 'Quy trình doanh nghiệp',
          isMandatory: true,
          status: 'chua_co',
          assignee: wAssignee.trim() || 'Kỹ sư hiện trường',
          dueDate: wDue,
        },
      ],
    });
    setWCategory('');
    setWName('');
    setWZone('');
    setWFloor('');
    setWAxis('');
    setWPlanned('');
    setShowWorkForm(false);
  };

  const handleLegalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!lbTitle.trim()) {
      setFormError('Vui lòng nhập tên căn cứ / yêu cầu áp dụng.');
      return;
    }
    await onSaveLegalBasis({
      basisType: lbType,
      title: lbTitle.trim(),
      referenceCode: lbCode.trim(),
      sourceUrlOrDoc: lbSource.trim(),
      verificationStatus: 'chua_xac_minh',
      verifiedAt: '',
      verifiedBy: '',
      scopeNote: lbScope.trim(),
    });
    setLbTitle('');
    setLbCode('');
    setLbSource('');
    setLbScope('');
    setShowLegalForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Project Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Dự án & Hạng mục</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Cấu trúc: Doanh nghiệp → Dự án → Gói thầu → Hạng mục → Công tác
          </p>
        </div>
        {canEditProject && (
          <button
            type="button"
            onClick={() => setShowProjectForm((v) => !v)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-sm font-semibold rounded-xl hover:bg-[#163B68] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tạo dự án mới
          </button>
        )}
      </div>

      {formError && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 rounded-xl">
          {formError}
        </div>
      )}

      {/* Project Creation Form */}
      {showProjectForm && (
        <form
          onSubmit={handleProjectSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Tạo dự án công trình mới</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã dự án *</label>
              <input
                type="text"
                required
                value={pCode}
                onChange={(e) => setPCode(e.target.value)}
                placeholder="VD: BIC-2026-03"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Tên dự án / Công trình *</label>
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="VD: Nhà máy sản xuất linh kiện KCN VSIP II"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Địa chỉ công trình</label>
              <input
                type="text"
                value={pAddress}
                onChange={(e) => setPAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Số hợp đồng</label>
              <input
                type="text"
                value={pContractNo}
                onChange={(e) => setPContractNo(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chủ đầu tư</label>
              <input
                type="text"
                value={pInvestor}
                onChange={(e) => setPInvestor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tư vấn giám sát</label>
              <input
                type="text"
                value={pSupervisor}
                onChange={(e) => setPSupervisor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nhà thầu chính</label>
              <input
                type="text"
                value={pMainContractor}
                onChange={(e) => setPMainContractor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nhà thầu phụ / Tổ đội</label>
              <input
                type="text"
                value={pSubContractors}
                onChange={(e) => setPSubContractors(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gói thầu</label>
              <input
                type="text"
                value={pPackage}
                onChange={(e) => setPPackage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cấu hình sổ nhật ký</label>
              <select
                value={pLogScope}
                onChange={(e) => setPLogScope(e.target.value as 'gop_goi_thau' | 'tach_hang_muc')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="gop_goi_thau">Gộp nhiều hạng mục vào 1 nhật ký gói thầu</option>
                <option value="tach_hang_muc">Tách nhật ký riêng theo từng hạng mục</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ngày khởi công</label>
              <input
                type="date"
                value={pStart}
                onChange={(e) => setPStart(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dự kiến hoàn thành</label>
              <input
                type="date"
                value={pEnd}
                onChange={(e) => setPEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163B68]"
            >
              Lưu dự án
            </button>
          </div>
        </form>
      )}

      {/* Project List Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {projects.map((p) => {
          const isSelected = activeProject?.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProject(p.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-[#0F294A] text-white border-[#0F294A]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={`font-mono font-semibold ${isSelected ? 'text-sky-200' : 'text-[#0F294A]'}`}>
                  {p.code}
                </span>
                {p.isDemo && (
                  <span className={isSelected ? 'text-amber-300' : 'text-amber-700'}>Demo</span>
                )}
              </div>
              <p className="font-bold text-sm mt-1 line-clamp-2">{p.name}</p>
              <p className={`text-xs mt-1 truncate ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                {p.packageName || p.address || 'Chưa cập nhật gói thầu'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Project Workspace Tabs */}
      {activeProject && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-slate-200 overflow-x-auto bg-slate-50">
            {[
              { id: 'hang_muc', label: `Hạng mục & Công tác (${workItems.length})`, icon: Wrench },
              { id: 'thong_tin', label: 'Thông tin & Gói thầu', icon: Building2 },
              { id: 'can_cu', label: `Căn cứ áp dụng (${legalBases.length})`, icon: Scale },
              { id: 'phan_quyen', label: `Thành viên & Quyền (${members.length})`, icon: Users },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as typeof subTab)}
                  className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    subTab === t.id
                      ? 'bg-white text-[#0F294A] shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-5">
            {/* TAB 1: Hạng mục & Công tác */}
            {subTab === 'hang_muc' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setGroupFilter('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                        groupFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Tất cả ({workItems.length})
                    </button>
                    {availableGroups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGroupFilter(g)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                          groupFilter === g ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>

                  {canWriteFieldData && (
                    <button
                      type="button"
                      onClick={() => setShowWorkForm((v) => !v)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-lg hover:bg-[#163B68]"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm hạng mục / công tác
                    </button>
                  )}
                </div>

                {/* Add custom category group */}
                {canEditProject && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">Thêm nhóm công tác riêng:</span>
                    <input
                      type="text"
                      value={customGroupInput}
                      onChange={(e) => setCustomGroupInput(e.target.value)}
                      placeholder="VD: Cơ điện MEP, Chống thấm..."
                      className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!customGroupInput.trim()) return;
                        await onAddCustomCategory(activeProject.id, customGroupInput.trim());
                        setCustomGroupInput('');
                      }}
                      className="px-3 py-1.5 border border-slate-300 rounded-lg font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Thêm nhóm
                    </button>
                  </div>
                )}

                {showWorkForm && (
                  <form
                    onSubmit={handleWorkSubmit}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-slate-900">Thêm công tác thi công mới</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Nhóm công tác</label>
                        <select
                          value={wGroup}
                          onChange={(e) => setWGroup(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {availableGroups.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tên hạng mục *</label>
                        <input
                          type="text"
                          required
                          value={wCategory}
                          onChange={(e) => setWCategory(e.target.value)}
                          placeholder="VD: Kết cấu BTCT tầng 3"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tên công tác *</label>
                        <input
                          type="text"
                          required
                          value={wName}
                          onChange={(e) => setWName(e.target.value)}
                          placeholder="VD: Đổ bê tông cột trục A-C tầng 3"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Khu vực</label>
                        <input
                          type="text"
                          value={wZone}
                          onChange={(e) => setWZone(e.target.value)}
                          placeholder="VD: Khối Văn phòng"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tầng / Cao độ</label>
                        <input
                          type="text"
                          value={wFloor}
                          onChange={(e) => setWFloor(e.target.value)}
                          placeholder="VD: Tầng 3"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Trục</label>
                        <input
                          type="text"
                          value={wAxis}
                          onChange={(e) => setWAxis(e.target.value)}
                          placeholder="VD: Trục A-C"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Nhà thầu / Tổ đội</label>
                        <input
                          type="text"
                          value={wContractor}
                          onChange={(e) => setWContractor(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Người phụ trách</label>
                        <input
                          type="text"
                          value={wAssignee}
                          onChange={(e) => setWAssignee(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">ĐVT & KL Kế hoạch</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={wUnit}
                            onChange={(e) => setWUnit(e.target.value)}
                            placeholder="m²"
                            className="w-20 px-2 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                          <input
                            type="number"
                            step="any"
                            value={wPlanned}
                            onChange={(e) => setWPlanned(e.target.value)}
                            placeholder="Để trống nếu chưa có"
                            className="flex-1 min-w-0 px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Ngày bắt đầu</label>
                        <input
                          type="date"
                          value={wStart}
                          onChange={(e) => setWStart(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Hạn hoàn thành</label>
                        <input
                          type="date"
                          value={wDue}
                          onChange={(e) => setWDue(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowWorkForm(false)}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg bg-white"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-lg"
                      >
                        Lưu công tác
                      </button>
                    </div>
                  </form>
                )}

                {/* Work Items Table */}
                {filteredItems.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    Chưa có công tác nào trong nhóm này. Bạn có thể thêm thủ công hoặc nhập từ file Excel ở mục Biểu mẫu.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                          <th className="py-2.5 pr-4">Nhóm / Hạng mục / Công tác</th>
                          <th className="py-2.5 pr-4">Vị trí (Khu / Tầng / Trục)</th>
                          <th className="py-2.5 pr-4">Nhà thầu & Phụ trách</th>
                          <th className="py-2.5 pr-4 text-right">KL Thực tế / KH</th>
                          <th className="py-2.5 pr-4">Hạn</th>
                          <th className="py-2.5">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((wi) => (
                          <tr key={wi.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4">
                              <div className="text-xs text-slate-500">
                                {wi.categoryGroup} · {wi.categoryName}
                              </div>
                              <div className="font-semibold text-slate-900 mt-0.5">{wi.workName}</div>
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600">
                              {[wi.zone, wi.floor, wi.axis].filter(Boolean).join(' / ') || 'Chưa ghi'}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600">
                              <div>{wi.contractor || 'Chưa rõ tổ đội'}</div>
                              <div className="text-slate-400">{wi.assignee || 'Chưa phân công'}</div>
                            </td>
                            <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                              {wi.actualQty != null ? wi.actualQty : '—'} / {wi.plannedQty != null ? wi.plannedQty : '—'} {wi.unit}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                              {wi.dueDate || '—'}
                            </td>
                            <td className="py-3">
                              {canWriteFieldData ? (
                                <select
                                  aria-label={`Trạng thái công tác ${wi.workName}`}
                                  value={wi.status}
                                  onChange={(e) => onUpdateWorkItemStatus(wi.id, e.target.value as WorkItemStatus)}
                                  className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-medium text-slate-800"
                                >
                                  {(Object.keys(WORK_STATUS_LABELS) as WorkItemStatus[]).map((st) => (
                                    <option key={st} value={st}>
                                      {WORK_STATUS_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-xs font-medium text-slate-700">
                                  {WORK_STATUS_LABELS[wi.status]}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Project Details */}
            {subTab === 'thong_tin' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="space-y-3">
                  <h3 className="font-bold text-slate-900">Thông tin chung & Gói thầu</h3>
                  <dl className="divide-y divide-slate-100">
                    {[
                      ['Mã dự án', activeProject.code],
                      ['Tên công trình', activeProject.name],
                      ['Địa chỉ', activeProject.address || 'Cần bổ sung'],
                      ['Gói thầu', activeProject.packageName || 'Cần bổ sung'],
                      ['Số hợp đồng', activeProject.contractNo || 'Cần bổ sung'],
                      ['Khởi công / Dự kiến HT', `${activeProject.startDate || '—'} → ${activeProject.expectedEndDate || '—'}`],
                      ['Cấu hình nhật ký', activeProject.logScope === 'gop_goi_thau' ? 'Gộp nhiều hạng mục vào nhật ký gói thầu' : 'Tách riêng theo hạng mục'],
                    ].map(([k, v]) => (
                      <div key={k} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="font-medium text-slate-900 text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="space-y-3">
                  <h3 className="font-bold text-slate-900">Các bên tham gia</h3>
                  <dl className="divide-y divide-slate-100">
                    {[
                      ['Chủ đầu tư', activeProject.investor || 'Cần bổ sung'],
                      ['Tư vấn giám sát', activeProject.supervisor || 'Cần bổ sung'],
                      ['Nhà thầu chính', activeProject.mainContractor || 'Cần bổ sung'],
                      ['Nhà thầu phụ / Tổ đội', activeProject.subContractors || 'Chưa khai báo'],
                    ].map(([k, v]) => (
                      <div key={k} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="font-medium text-slate-900 text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            )}

            {/* TAB 3: Legal Bases & Investor Requirements */}
            {subTab === 'can_cu' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <h3 className="text-sm font-bold text-slate-900">
                      Căn cứ pháp lý, tiêu chuẩn, thiết kế, quy trình nội bộ & yêu cầu CĐT
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Hệ thống phân biệt rõ 6 nhóm căn cứ, không mặc định Thông tư 26/2016 hay tự tạo số hiệu văn bản. Quy trình nội bộ không được trình bày như văn bản pháp luật; yêu cầu bổ sung của CĐT chỉ thêm vào checklist, không loại bỏ mục bắt buộc đã xác minh.
                    </p>
                  </div>
                  {canWriteFieldData && (
                    <button
                      type="button"
                      onClick={() => setShowLegalForm((v) => !v)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F294A] text-white rounded-lg"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm căn cứ / Yêu cầu CĐT
                    </button>
                  )}
                </div>

                {showLegalForm && (
                  <form onSubmit={handleLegalSubmit} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Phân loại căn cứ</label>
                        <select
                          value={lbType}
                          onChange={(e) => setLbType(e.target.value as LegalBasisType)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          {(Object.keys(LEGAL_BASIS_LABELS) as LegalBasisType[]).map((k) => (
                            <option key={k} value={k}>
                              {LEGAL_BASIS_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Số hiệu / Mã tài liệu (nếu có)</label>
                        <input
                          type="text"
                          value={lbCode}
                          onChange={(e) => setLbCode(e.target.value)}
                          placeholder="Để trống nếu chưa xác minh"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tên căn cứ / Nội dung yêu cầu *</label>
                        <input
                          type="text"
                          required
                          value={lbTitle}
                          onChange={(e) => setLbTitle(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Đường dẫn nguồn hoặc tài liệu gốc</label>
                        <input
                          type="text"
                          value={lbSource}
                          onChange={(e) => setLbSource(e.target.value)}
                          placeholder="URL chính thức hoặc tên tài liệu hợp đồng"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Phạm vi áp dụng / Ghi chú chuyển tiếp</label>
                        <input
                          type="text"
                          value={lbScope}
                          onChange={(e) => setLbScope(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLegalForm(false)}
                        className="px-3.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] rounded-lg"
                      >
                        Lưu (trạng thái Chưa xác minh)
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {legalBases.map((lb) => (
                    <div key={lb.id} className="p-4 flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#0F294A]">{LEGAL_BASIS_LABELS[lb.basisType]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-600">{lb.referenceCode || 'Chưa có số hiệu'}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              lb.verificationStatus === 'da_xac_minh'
                                ? 'text-emerald-700'
                                : lb.verificationStatus === 'het_hieu_luc'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {VERIFICATION_LABELS[lb.verificationStatus]}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{lb.title}</p>
                        <p className="text-xs text-slate-600">
                          Nguồn gốc: {lb.sourceUrlOrDoc || 'Chưa khai báo nguồn'}
                          {lb.verifiedAt ? ` · Kiểm tra ngày ${lb.verifiedAt} bởi ${lb.verifiedBy}` : ''}
                        </p>
                        {lb.scopeNote && <p className="text-xs text-slate-500">{lb.scopeNote}</p>}
                      </div>

                      {canEditProject && lb.verificationStatus !== 'da_xac_minh' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveLegalBasis(
                              {
                                basisType: lb.basisType,
                                title: lb.title,
                                referenceCode: lb.referenceCode,
                                sourceUrlOrDoc: lb.sourceUrlOrDoc,
                                verificationStatus: 'da_xac_minh',
                                verifiedAt: new Date().toISOString().slice(0, 10),
                                verifiedBy: 'Quản lý dự án',
                                scopeNote: lb.scopeNote,
                              },
                              lb.id,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 rounded-lg hover:bg-emerald-100 whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Xác nhận áp dụng
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: Project Members & RBAC */}
            {subTab === 'phan_quyen' && (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <Shield className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" />
                  <span>
                    Quyền truy cập được kiểm soát đồng thời ở luật bảo mật Firestore và máy chủ API. Tài khoản không có trong danh sách thành viên dự án sẽ không đọc được dữ liệu, ảnh hay hỏi Trợ lý AI về dự án này.
                  </span>
                </div>

                {canEditProject && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!mUid.trim() || !mName.trim()) return;
                      await onAddMember({ uid: mUid.trim(), displayName: mName.trim(), role: mRole });
                      setMUid('');
                      setMName('');
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4"
                  >
                    <input
                      type="text"
                      required
                      value={mUid}
                      onChange={(e) => setMUid(e.target.value)}
                      placeholder="UID Firebase người dùng *"
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={mName}
                      onChange={(e) => setMName(e.target.value)}
                      placeholder="Họ tên thành viên *"
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <select
                      value={mRole}
                      onChange={(e) => setMRole(e.target.value as UserRole)}
                      className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163B68]"
                    >
                      Cấp quyền vào dự án
                    </button>
                  </form>
                )}

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {members.map((m) => (
                    <div key={m.uid} className="px-4 py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{m.displayName}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          UID: {m.uid} {m.email ? `· ${m.email}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#0F294A]">{ROLE_LABELS[m.role]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
