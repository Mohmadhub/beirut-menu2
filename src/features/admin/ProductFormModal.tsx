import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import type { AddonDTO, CategoryDTO, ProductDTO } from '../../types/menu';
import { formatIQD } from '../../utils/pricing';
import { apiFetch, safeReadJson } from '../../lib/apiClient';

interface VariantDraft {
  groupName: string;
  name: string;
  priceOverride: number;
  isDefault: boolean;
}

interface ProductFormModalProps {
  open: boolean;
  editingProduct: ProductDTO | null;
  categories: CategoryDTO[];
  addons: AddonDTO[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function ProductFormModal({
  open,
  editingProduct,
  categories,
  addons,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('0');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const [requiresCustomization, setRequiresCustomization] = useState(false);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setCategoryId(editingProduct.categoryId);
      setPrice(String(editingProduct.price));
      setDescription(editingProduct.description);
      setIngredients(editingProduct.ingredients);
      setImageUrl(editingProduct.imageUrl);
      setIsAvailable(editingProduct.isAvailable);
      setIsVisible(editingProduct.isVisible);
      setRequiresCustomization(editingProduct.requiresCustomization);
      setVariants(
        editingProduct.variants.map((v) => ({
          groupName: v.groupName,
          name: v.name,
          priceOverride: v.priceOverride ?? editingProduct.price + v.priceDelta,
          isDefault: v.isDefault,
        }))
      );
      setSelectedAddonIds(editingProduct.addons.map((a) => a.addon.id));
    } else {
      setName('');
      setCategoryId(categories[0]?.id || '');
      setPrice('5000');
      setDescription('');
      setIngredients('');
      setImageUrl('');
      setIsAvailable(true);
      setIsVisible(true);
      setRequiresCustomization(false);
      setVariants([]);
      setSelectedAddonIds([]);
    }
    setError(null);
  }, [open, editingProduct, categories]);

  if (!open) return null;

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('فشل قراءة الصورة'));
        reader.readAsDataURL(file);
      });

      const res = await apiFetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dataUrl }),
      });
      const json = await safeReadJson<{ imageUrl?: string; error?: string }>(res);
      if (!res.ok || !json.imageUrl) throw new Error(json.error || 'تعذر رفع الصورة');
      setImageUrl(json.imageUrl);
    } catch (err: any) {
      setError(err?.message || 'تعذر رفع الصورة');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        name: name.trim(),
        categoryId,
        price: Math.max(0, Math.round(Number(price) || 0)),
        description: description.trim(),
        ingredients: ingredients.trim(),
        imageUrl: imageUrl.trim(),
        visualKey: editingProduct?.visualKey || 'custom',
        isAvailable,
        isVisible,
        isFeatured: editingProduct?.isFeatured ?? false,
        requiresCustomization: requiresCustomization || variants.length > 0,
        sortOrder: editingProduct?.sortOrder ?? 10,
        variants: variants
          .filter((v) => v.name.trim().length > 0)
          .map((v, idx) => ({
            groupName: v.groupName.trim() || 'الحجم',
            name: v.name.trim(),
            priceDelta: 0,
            priceOverride: Math.max(0, Math.round(Number(v.priceOverride) || 0)),
            isDefault: v.isDefault || idx === 0,
            isRequired: true,
            sortOrder: idx + 1,
          })),
        addonIds: selectedAddonIds,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const json = await safeReadJson<{ error?: string }>(res);
      if (!res.ok) throw new Error(json.error || 'تعذر حفظ الطبق');

      await onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto no-scrollbar rounded-[20px] bg-white p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-3">
          <h2 className="text-lg font-extrabold text-[#111827]">
            {editingProduct ? `تعديل: ${editingProduct.name}` : 'إضافة طبق جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F9FAFB] text-[#4B5563] hover:bg-gray-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">اسم الطبق</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-sm focus:border-[#C9182B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">التصنيف</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-sm focus:border-[#C9182B] focus:bg-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">
                السعر الأساسي (دينار عراقي)
              </label>
              <input
                type="number"
                min={0}
                step={250}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-sm tabular-nums focus:border-[#C9182B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">
                صورة الطبق (رفع أو رابط)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/uploads/..."
                  className="h-10 flex-1 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs focus:border-[#C9182B] focus:bg-white focus:outline-none"
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs font-bold text-[#111827] hover:bg-gray-100">
                  <Upload className="h-4 w-4 text-[#C9182B]" />
                  <span>{uploading ? '...' : 'رفع'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#374151]">الوصف المختصر</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 py-2 text-xs focus:border-[#C9182B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#374151]">المكونات</label>
            <input
              type="text"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] px-3 text-xs focus:border-[#C9182B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs font-bold text-[#374151]">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="accent-[#C9182B]"
              />
              <span>متوفر للطلب</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-[#374151]">
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(e) => setIsVisible(e.target.checked)}
                className="accent-[#C9182B]"
              />
              <span>ظاهر في المنيو</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-[#374151]">
              <input
                type="checkbox"
                checked={requiresCustomization}
                onChange={(e) => setRequiresCustomization(e.target.checked)}
                className="accent-[#C9182B]"
              />
              <span>يفتح نافذة التخصيص عند الضغط على +</span>
            </label>
          </div>

          {/* Variants */}
          <div className="rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-[#111827]">خيارات الأحجام والأسعار</h3>
              <button
                type="button"
                onClick={() =>
                  setVariants((v) => [
                    ...v,
                    { groupName: 'الحجم', name: '', priceOverride: Number(price) || 0, isDefault: v.length === 0 },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#C9182B] border border-[#F1F1F1]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة خيار</span>
              </button>
            </div>
            {variants.map((v, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="اسم الخيار (مثال: كبير)"
                  value={v.name}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                    )
                  }
                  className="h-9 flex-1 rounded-lg border border-[#F1F1F1] bg-white px-2.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="السعر"
                  value={v.priceOverride}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, priceOverride: Number(e.target.value) || 0 } : item
                      )
                    )
                  }
                  className="h-9 w-28 rounded-lg border border-[#F1F1F1] bg-white px-2.5 text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="حذف الخيار"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B91C1C] hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Addons Link */}
          {addons.length > 0 && (
            <div className="rounded-xl border border-[#F1F1F1] bg-[#F9FAFB] p-3.5 space-y-2">
              <h3 className="text-xs font-extrabold text-[#111827]">الإضافات المتاحة للطبق</h3>
              <div className="grid grid-cols-2 gap-2">
                {addons.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      className="flex items-center justify-between rounded-lg bg-white px-2.5 py-2 text-xs border border-[#F1F1F1]"
                    >
                      <span className="flex items-center gap-2 font-bold text-[#374151]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedAddonIds((prev) =>
                              checked ? prev.filter((id) => id !== addon.id) : [...prev, addon.id]
                            )
                          }
                          className="accent-[#C9182B]"
                        />
                        {addon.name}
                      </span>
                      <span className="text-[#6B7280] tabular-nums">{formatIQD(addon.price)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-[#B91C1C]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-[#F1F1F1] px-4 text-xs font-bold text-[#4B5563]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-xl bg-[#C9182B] px-5 text-xs font-bold text-white hover:bg-[#A91020] disabled:opacity-60"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ الطبق'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
