export type FulfillmentType = 'delivery' | 'pickup' | 'dine_in';
export type PaymentMethod = 'cash_on_delivery' | 'cash_on_pickup';
export type OrderStatus =
  | 'new'
  | 'reviewed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export interface RestaurantSettingsDTO {
  id: string;
  nameAr: string;
  nameEn: string;
  logoUrl: string;
  whatsappNumber: string;
  isOpen: boolean;
  openingHours: string;
  defaultDeliveryFee: number;
  minOrderAmount: number;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  dineInEnabled: boolean;
  cashOnDeliveryEnabled: boolean;
  cashOnPickupEnabled: boolean;
  currency: string;
}

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  groupName: string;
  name: string;
  priceDelta: number;
  priceOverride: number | null;
  isDefault: boolean;
  isRequired: boolean;
  sortOrder: number;
}

export interface AddonDTO {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  sortOrder: number;
}

export interface ProductAddonDTO {
  id: string;
  productId: string;
  addonId: string;
  isRequired: boolean;
  maxSelect: number;
  addon: AddonDTO;
}

export interface ProductDTO {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  description: string;
  ingredients: string;
  price: number;
  imageUrl: string;
  visualKey: string;
  isAvailable: boolean;
  isVisible: boolean;
  isFeatured: boolean;
  requiresCustomization: boolean;
  sortOrder: number;
  variants: ProductVariantDTO[];
  addons: ProductAddonDTO[];
}

export interface BranchDTO {
  id: string;
  branchOrder: number;
  name: string;
  address: string;
  phone: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  openingHours: string;
  isOpen: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface DeliveryZoneDTO {
  id: string;
  branchId?: string | null;
  name: string;
  fee: number;
  estimatedMinutes: number;
  isActive: boolean;
  sortOrder: number;
}

export interface RestaurantTableDTO {
  id: string;
  tableNumber: string;
  label: string;
  capacity: number;
  isActive: boolean;
}

export interface OfferDTO {
  id: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  applicableProductIds: string[];
  isActive: boolean;
}

export interface MenuResponseDTO {
  settings: RestaurantSettingsDTO;
  categories: CategoryDTO[];
  products: ProductDTO[];
  branches: BranchDTO[];
  deliveryZones: DeliveryZoneDTO[];
  tables: RestaurantTableDTO[];
  offers: OfferDTO[];
}

export interface CartAddonSelection {
  id: string;
  name: string;
  price: number;
}

export interface CartItem {
  signature: string;
  productId: string;
  name: string;
  imageUrl: string;
  visualKey: string;
  basePrice: number;
  variantId?: string;
  variantName?: string;
  unitPrice: number;
  addons: CartAddonSelection[];
  notes: string;
  quantity: number;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  productName: string;
  variantName: string;
  unitPrice: number;
  addonsTotal: number;
  quantity: number;
  lineTotal: number;
  notes: string;
  addons: { id: string; addonName: string; addonPrice: number }[];
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  paymentMethod: PaymentMethod;
  branchId?: string | null;
  branchName: string;
  deliveryZoneName: string;
  deliveryAddress: string;
  nearestLandmark: string;
  deliveryNotes: string;
  pickupTime: string;
  tableNumber: string;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  totalAmount: number;
  appliedOfferTitle: string;
  status: OrderStatus;
  whatsappMessage: string;
  whatsappUrl?: string;
  createdAt: string;
  items: OrderItemDTO[];
}
