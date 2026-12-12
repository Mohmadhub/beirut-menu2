import { useEffect, useState, type FormEvent } from 'react';
import { Check, MapPin, Phone, Plus, Save, Store, Trash2 } from 'lucide-react';
import { apiFetch, safeReadJson } from '../../lib/apiClient';
import type { BranchDTO } from '../../types/menu';
import { normalizeWhatsAppPhone } from '../../utils/pricing';

interface BranchesAdminTabProps {
  branches: BranchDTO[];
  onMutated: () => Promise<void>;
}

interface BranchDraft {
  id: string;
  branchOrder: number;
  name: string;
  address: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  openingHours: string;
  isOpen: boolean;
  isActive: boolean;
}

function toDraft(branch: BranchDTO): BranchDraft {
  return {
    id: branch.id,
    branchOrder: branch.branchOrder || branch.sortOrder || 1,
    name: branch.name,
    address: branch.address,
    phonePrimary: branch.phonePrimary || branch.phone || '',
    phoneSecondary: branch.phoneSecondary || '',
    whatsappNumber: branch.whatsappNumber || '',
    openingHours: branch.openingHours || '10:00 ص – 1:00 ص',
    isOpen: branch.isOpen ?? true,
    isActive: branch.isActive ?? true,
  };
}

export function BranchesAdminTab({ branches, onMutated }: BranchesAdminTabProps) {
  const [drafts, setDrafts] = useState<Record<string, BranchDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add new branch form state
  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newPhonePrimary, setNewPhonePrimary] = useState('');
  const [newPhoneSecondary, setNewPhoneSecondary] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newHours, setNewHours] = useState('10:00 ص – 1:00 ص');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const next: Record<string, BranchDraft> = {};
    for (const b of branches) {
      next[b.id] = toDraft(b);
    }
    setDrafts(next);
  }, [branches]);

  const updateDraftField = <K extends keyof BranchDraft>(
    id: string,
    key: K,
    value: BranchDraft[K]
  ) => {
    setDrafts((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: {
          ...current,
          [key]: value,
        },
      };
    });
  };

  const handleSaveBranch = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return;
    setSavingId(id);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/admin/branches/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchOrder: Number(draft.branchOrder) || 1,
          name: draft.name,
          address: draft.address,
          phonePrimary: draft.phonePrimary,
          phoneSecondary: draft.phoneSecondary,
          whatsappNumber: draft.whatsappNumber || normalizeWhatsAppPhone(draft.phonePrimary),
          openingHours: draft.openingHours,
          isOpen: draft.isOpen,
          isActive: draft.isActive,
        }),
      });
      const json = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(json.error || 'تعذر حفظ بيانات الفرع');
      }
      setSavedId(id);
      window.setTimeout(() => setSavedId((curr) => (curr === id ? null : curr)), 2200);
      await onMutated();
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء حفظ الفرع');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleOpen = async (branch: BranchDTO) => {
    setSavingId(branch.id);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/admin/branches/${branch.id}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen: !branch.isOpen }),
      });
      const json = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تغيير حالة الفرع');
      }
      await onMutated();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تغيير حالة الفرع');
    } finally {
      setSavingId(null);
    }
  };

  const handleAddBranch = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newAddress.trim() || !newPhonePrimary.trim()) {
      setErrorMsg('يرجى إدخال اسم الفرع والعنوان والهاتف الرئيسي');
      return;
    }
    setAdding(true);
    setErrorMsg(null);
    try {
      const nextOrder =
        branches.reduce((max, b) => Math.max(max, b.branchOrder || 0), 0) + 1;
      const res = await apiFetch('/api/admin/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchOrder: nextOrder,
          name: newName.trim(),
          address: newAddress.trim(),
          phonePrimary: newPhonePrimary.trim(),
          phoneSecondary: newPhoneSecondary.trim(),
          whatsappNumber: newWhatsapp.trim() || normalizeWhatsAppPhone(newPhonePrimary.trim()),
          openingHours: newHours.trim() || '10:00 ص – 1:00 ص',
          isOpen: true,
          isActive: true,
        }),
      });
      const json = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(json.error || 'تعذر إضافة الفرع الجديد');
      }
      setNewName('');
      setNewAddress('');
      setNewPhonePrimary('');
      setNewPhoneSecondary('');
      setNewWhatsapp('');
      await onMutated();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إضافة الفرع');
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteBranch = async (branch: BranchDTO) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/admin/branches/${branch.id}`, {
        method: 'DELETE',
      });
      const json = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(json.error || 'تعذر حذف الفرع');
      }
      await onMutated();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف الفرع');
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-branches-tab">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-[#B91C1C]"
        >
          {errorMsg}
        </div>
      )}

      {/* Branches Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {branches.map((branch) => {
          const draft = drafts[branch.id] ?? toDraft(branch);
          const isSaving = savingId === branch.id;
          const isSaved = savedId === branch.id;

          return (
            <section
              key={branch.id}
              data-testid={`admin-branch-card-${branch.branchOrder}`}
              className="rounded-[18px] border border-[#F1F1F1] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F1F1] pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C9182B]/10 text-[#C9182B]">
                    <Store className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#111827]">{branch.name}</h2>
                    <p className="text-[11px] text-[#6B7280] tabular-nums">
                      الفرع رقم {branch.branchOrder}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleToggleOpen(branch)}
                    data-testid={`toggle-branch-open-${branch.branchOrder}`}
                    className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      branch.isOpen
                        ? 'bg-green-50 text-[#15803D] hover:bg-green-100'
                        : 'bg-red-50 text-[#B91C1C] hover:bg-red-100'
                    }`}
                  >
                    {branch.isOpen ? 'مفتوح' : 'مغلق'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBranch(branch)}
                    aria-label={`حذف ${branch.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F1F1F1] text-[#B91C1C] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    اسم الفرع
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateDraftField(branch.id, 'name', e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs font-bold text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    ترتيب الفرع
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={draft.branchOrder}
                    onChange={(e) =>
                      updateDraftField(branch.id, 'branchOrder', Number(e.target.value) || 1)
                    }
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs font-bold tabular-nums text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                  العنوان التفصيلي
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute right-3 top-3 h-3.5 w-3.5 text-[#9CA3AF]" />
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => updateDraftField(branch.id, 'address', e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] pr-8 pl-3 text-xs text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    رقم الهاتف الرئيسي
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-[#9CA3AF]" />
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.phonePrimary}
                      onChange={(e) => updateDraftField(branch.id, 'phonePrimary', e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 pl-8 text-right text-xs font-bold tabular-nums text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    رقم الهاتف الثانوي
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.phoneSecondary}
                    onChange={(e) => updateDraftField(branch.id, 'phoneSecondary', e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs font-bold tabular-nums text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    رقم واتساب لاستقبال الطلبات (964...)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.whatsappNumber}
                    onChange={(e) => updateDraftField(branch.id, 'whatsappNumber', e.target.value)}
                    placeholder="9647806559944"
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs font-bold tabular-nums text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#374151]">
                    أوقات العمل
                  </label>
                  <input
                    type="text"
                    value={draft.openingHours}
                    onChange={(e) => updateDraftField(branch.id, 'openingHours', e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs text-[#111827] focus:border-[#C9182B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs font-bold text-[#374151]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.isOpen}
                      onChange={(e) => updateDraftField(branch.id, 'isOpen', e.target.checked)}
                      className="accent-[#C9182B]"
                    />
                    <span>مفتوح</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.isActive}
                      onChange={(e) => updateDraftField(branch.id, 'isActive', e.target.checked)}
                      className="accent-[#C9182B]"
                    />
                    <span>ظاهر في المنيو</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveBranch(branch.id)}
                  data-testid={`save-branch-btn-${branch.branchOrder}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#C9182B] px-4 text-xs font-extrabold text-white hover:bg-[#A91020] disabled:opacity-60 transition-colors"
                >
                  {isSaved ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم الحفظ</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Add New Branch Form */}
      <form
        onSubmit={handleAddBranch}
        className="rounded-[18px] border border-[#F1F1F1] bg-white p-4 sm:p-5 space-y-3"
      >
        <h3 className="text-sm font-extrabold text-[#111827]">إضافة فرع جديد</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="اسم الفرع (مثال: فرع العشار)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
          />
          <input
            type="text"
            placeholder="العنوان (مثال: البصرة - العشار)"
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            placeholder="الهاتف الرئيسي (07...)"
            value={newPhonePrimary}
            onChange={(e) => setNewPhonePrimary(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs tabular-nums"
          />
          <input
            type="text"
            dir="ltr"
            placeholder="الهاتف الثانوي (اختياري)"
            value={newPhoneSecondary}
            onChange={(e) => setNewPhoneSecondary(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs tabular-nums"
          />
          <input
            type="text"
            dir="ltr"
            placeholder="واتساب بصيغة 964... (تلقائي)"
            value={newWhatsapp}
            onChange={(e) => setNewWhatsapp(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-right text-xs tabular-nums"
          />
          <input
            type="text"
            placeholder="أوقات العمل"
            value={newHours}
            onChange={(e) => setNewHours(e.target.value)}
            className="h-10 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111827] px-5 text-xs font-extrabold text-white hover:bg-[#1F2937] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{adding ? 'جاري الإضافة...' : 'إضافة الفرع إلى قاعدة البيانات'}</span>
        </button>
      </form>
    </div>
  );
}
