import type {
  Asset,
  AssetCategory,
  AssetStatus,
  Booking,
  BookingOptionValue,
  BookingStatus,
  CategoryOption,
  OptionType,
  User,
  UserCategoryQuota,
} from "@prisma/client";

// ─── Generic Action Result ──────────────────────────────

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

// ─── Booking types ──────────────────────────────────────

export type BookingOptionValueWithDefinition = BookingOptionValue & {
  categoryOption: CategoryOption;
};

export type BookingWithAsset = Booking & {
  asset: Asset;
  confirmedAsset?: Asset | null;
  shippedAsset?: Asset | null;
  optionValues?: BookingOptionValueWithDefinition[];
};
export type BookingWithUser = Booking & { user: User };
export type BookingWithRelations = Booking & {
  user: User;
  asset: Asset;
  confirmedAsset?: Asset | null;
  shippedAsset?: Asset | null;
  returnedAsset?: Asset | null;
  optionValues?: BookingOptionValueWithDefinition[];
};

// ─── Category option types ──────────────────────────────

export interface CreateCategoryOptionInput {
  category: AssetCategory;
  label: string;
  type: OptionType;
  required?: boolean;
  sortOrder?: number;
  selectChoices?: string[]; // passed as array, server will JSON.stringify
  defaultValue?: string;
  helpText?: string;
}

export interface UpdateCategoryOptionInput
  extends Partial<Omit<CreateCategoryOptionInput, "category">> {
  archived?: boolean;
}

// ─── Asset types ────────────────────────────────────────

export type AssetWithBookings = Asset & { bookings: Booking[] };

export interface AssetFilters {
  category?: AssetCategory;
  status?: AssetStatus;
  location?: string;
}

export interface CreateAssetInput {
  name: string;
  description?: string;
  category: AssetCategory;
  status?: AssetStatus;
  wizardEligible?: boolean;
  // CMDB fields
  serialNumber?: string;
  location?: string;
  notes?: string;
  // Hardware specs
  graphicsCard?: string;
  caseModel?: string;
  motherboard?: string;
  processor?: string;
  ram?: string;
  storage?: string;
  psu?: string;
}

export interface UpdateAssetInput {
  name?: string;
  description?: string;
  category?: AssetCategory;
  status?: AssetStatus;
  wizardEligible?: boolean;
  // CMDB fields
  serialNumber?: string | null;
  location?: string | null;
  notes?: string | null;
  // Hardware specs
  graphicsCard?: string | null;
  caseModel?: string | null;
  motherboard?: string | null;
  processor?: string | null;
  ram?: string | null;
  storage?: string | null;
  psu?: string | null;
}

// ─── User types ─────────────────────────────────────────

export type UserWithBookingCount = User & { _count: { bookings: number } };

export type UserWithQuotas = User & {
  _count: { bookings: number };
  categoryQuotas: UserCategoryQuota[];
};

export interface CategoryUsage {
  category: AssetCategory;
  used: number;
  quota: number;
}

export interface UserDashboardData {
  user: User;
  categoryUsage: CategoryUsage[];
  totalActive: number;
  activeBookings: BookingWithAsset[];
}

// ─── Admin types ────────────────────────────────────────

export interface AdminDashboardData {
  totalBookings: number;
  activeBookings: number;
  pendingBookings: number;
  assetsByStatus: { status: AssetStatus; count: number }[];
  totalAssets: number;
  totalUsers: number;
}

export interface BookingFilters {
  status?: BookingStatus;
  startDate?: Date;
  endDate?: Date;
}

// ─── Event wizard types ──────────────────────────────────

export interface EventCategoryPick {
  category: AssetCategory;
  count: number;
  optionValues?: { categoryOptionId: string; value: string }[];
}

export interface EventCategoryResult {
  category: AssetCategory;
  requested: number;
  assigned: number;
  assetNames: string[];
  shortfall: number;
  reason?: string;
}

export interface EventBookingSummary {
  eventName: string;
  startDate: Date;
  endDate: Date;
  results: EventCategoryResult[];
  totalRequested: number;
  totalAssigned: number;
  bookingIds: string[];
}

export interface AvailabilitySnapshotEntry {
  category: AssetCategory;
  totalInCategory: number;
  available: number;
  quotaRemaining: number | null; // null = unlimited
}

// ─── Admin packing list types ────────────────────────────

export interface PackingListEvent {
  key: string; // eventName + startDate
  eventName: string;
  startDate: Date;
  endDate: Date;
  user: User;
  bookings: BookingWithRelations[];
  pending: number;
  active: number;
  shipped: number;
  unshippedActive: number;
  returned: number;
  unreturnedShipped: number;
}
