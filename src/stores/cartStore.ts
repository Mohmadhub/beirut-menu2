import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartAddonSelection, CartItem } from '../types/menu';
import { calculateLineTotal } from '../utils/pricing';

export interface FlyingItemTask {
  id: string;
  imageUrl: string;
  visualKey: string;
  title: string;
  fromX: number;
  fromY: number;
  size: number;
}

interface CartState {
  items: CartItem[];
  orderNote: string;
  promoCode: string;
  selectedBranchId: string | null;
  cartBounceKey: number;
  flyingTasks: FlyingItemTask[];
  addItem: (item: Omit<CartItem, 'signature' | 'quantity'>, quantity?: number) => void;
  updateQuantity: (signature: string, quantity: number) => void;
  replaceItem: (oldSignature: string, updated: Omit<CartItem, 'signature'>) => void;
  removeItem: (signature: string) => void;
  setOrderNote: (note: string) => void;
  setPromoCode: (code: string) => void;
  setSelectedBranchId: (branchId: string | null) => void;
  clearCart: () => void;
  triggerFlyAnimation: (task: Omit<FlyingItemTask, 'id'>) => void;
  completeFlyTask: (id: string) => void;
}

export function buildCartSignature(
  productId: string,
  variantId?: string,
  addons: CartAddonSelection[] = [],
  notes = ''
): string {
  const addonPart = addons
    .map((a) => a.id)
    .sort()
    .join(',');
  return `${productId}::${variantId || 'base'}::${addonPart}::${notes.trim()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      orderNote: '',
      promoCode: '',
      selectedBranchId: null,
      cartBounceKey: 0,
      flyingTasks: [],

      addItem: (item, quantity = 1) => {
        const signature = buildCartSignature(
          item.productId,
          item.variantId,
          item.addons,
          item.notes
        );
        const existing = get().items;
        const foundIndex = existing.findIndex((i) => i.signature === signature);

        let nextItems: CartItem[];
        if (foundIndex >= 0) {
          nextItems = existing.map((entry, idx) =>
            idx === foundIndex
              ? { ...entry, quantity: Math.min(50, entry.quantity + quantity) }
              : entry
          );
        } else {
          nextItems = [...existing, { ...item, signature, quantity }];
        }

        set((state) => ({
          items: nextItems,
          cartBounceKey: state.cartBounceKey + 1,
        }));
      },

      updateQuantity: (signature, quantity) => {
        if (quantity <= 0) {
          set((state) => ({
            items: state.items.filter((i) => i.signature !== signature),
          }));
          return;
        }
        set((state) => ({
          items: state.items.map((i) =>
            i.signature === signature
              ? { ...i, quantity: Math.min(50, quantity) }
              : i
          ),
        }));
      },

      replaceItem: (oldSignature, updated) => {
        const newSignature = buildCartSignature(
          updated.productId,
          updated.variantId,
          updated.addons,
          updated.notes
        );
        set((state) => {
          const withoutOld = state.items.filter((i) => i.signature !== oldSignature);
          const duplicateIndex = withoutOld.findIndex((i) => i.signature === newSignature);
          if (duplicateIndex >= 0) {
            return {
              items: withoutOld.map((entry, idx) =>
                idx === duplicateIndex
                  ? { ...entry, quantity: Math.min(50, entry.quantity + updated.quantity) }
                  : entry
              ),
            };
          }
          return {
            items: [...withoutOld, { ...updated, signature: newSignature }],
          };
        });
      },

      removeItem: (signature) => {
        set((state) => ({
          items: state.items.filter((i) => i.signature !== signature),
        }));
      },

      setOrderNote: (note) => set({ orderNote: note }),

      setPromoCode: (code) => set({ promoCode: code }),

      setSelectedBranchId: (selectedBranchId) => set({ selectedBranchId }),

      clearCart: () => set({ items: [], orderNote: '', promoCode: '' }),

      triggerFlyAnimation: (task) => {
        const id = `fly-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          flyingTasks: [...state.flyingTasks, { ...task, id }],
        }));
      },

      completeFlyTask: (id) => {
        set((state) => ({
          flyingTasks: state.flyingTasks.filter((t) => t.id !== id),
          cartBounceKey: state.cartBounceKey + 1,
        }));
      },
    }),
    {
      name: 'beirut-restaurant-cart-v1',
      partialize: (state) => ({
        items: state.items,
        orderNote: state.orderNote,
        promoCode: state.promoCode,
        selectedBranchId: state.selectedBranchId,
      }),
    }
  )
);

export function selectCartCount(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function selectCartSubtotal(items: CartItem[]): number {
  return items.reduce(
    (sum, i) =>
      sum +
      calculateLineTotal(
        i.unitPrice,
        i.addons.map((a) => a.price),
        i.quantity
      ),
    0
  );
}
