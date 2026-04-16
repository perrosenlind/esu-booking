"use server";

import { prisma } from "@/lib/prisma";
import type {
  ActionResult,
  AssetFilters,
  AssetWithBookings,
  CreateAssetInput,
  UpdateAssetInput,
} from "@/lib/types";
import type { Asset, AssetCategory, Booking, Prisma, User } from "@prisma/client";
import { requireAdmin, requireUser } from "./_utils";

export async function setAssetWizardEligible(
  assetId: string,
  eligible: boolean
): Promise<ActionResult<Asset>> {
  try {
    await requireAdmin();
    const updated = await prisma.asset.update({
      where: { id: assetId },
      data: { wizardEligible: eligible },
    });
    return { success: true, data: updated };
  } catch (error) {
    console.error("setAssetWizardEligible error:", { assetId, eligible, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to update wizard eligibility" };
  }
}

export async function getAssetsInCategory(
  category: AssetCategory
): Promise<ActionResult<Asset[]>> {
  try {
    await requireUser();
    const assets = await prisma.asset.findMany({
      where: { category },
      orderBy: { name: "asc" },
    });
    return { success: true, data: assets };
  } catch (error) {
    console.error("getAssetsInCategory error:", { category, error });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch assets" };
  }
}

export async function getAssets(
  filters?: AssetFilters
): Promise<ActionResult<Asset[]>> {
  try {
    const where: Prisma.AssetWhereInput = {};

    if (filters?.category) {
      where.category = filters.category;
    }
    if (filters?.status) {
      where.status = filters.status;
    }

    const assets = await prisma.asset.findMany({
      where,
      orderBy: { name: "asc" },
    });

    return { success: true, data: assets };
  } catch (error) {
    console.error("getAssets error:", { filters, error });
    return { success: false, error: "Failed to fetch assets" };
  }
}

export async function getAssetById(
  id: string
): Promise<ActionResult<AssetWithBookings>> {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        bookings: {
          orderBy: { startDate: "desc" },
        },
      },
    });

    if (!asset) {
      return { success: false, error: "Asset not found" };
    }

    return { success: true, data: asset };
  } catch (error) {
    console.error("getAssetById error:", { id, error });
    return { success: false, error: "Failed to fetch asset" };
  }
}

export async function createAsset(
  data: CreateAssetInput
): Promise<ActionResult<Asset>> {
  try {
    await requireAdmin();

    if (!data.name || data.name.trim().length === 0) {
      return { success: false, error: "Asset name is required" };
    }

    const asset = await prisma.asset.create({
      data: {
        name: data.name.trim(),
        description: data.description?.trim() || null,
        category: data.category,
        status: data.status ?? "AVAILABLE",
        // CMDB fields
        serialNumber: data.serialNumber?.trim() || null,
        location: data.location?.trim() || null,
        notes: data.notes?.trim() || null,
        // Hardware specs
        graphicsCard: data.graphicsCard?.trim() || null,
        caseModel: data.caseModel?.trim() || null,
        motherboard: data.motherboard?.trim() || null,
        processor: data.processor?.trim() || null,
        ram: data.ram?.trim() || null,
        storage: data.storage?.trim() || null,
        psu: data.psu?.trim() || null,
        wizardEligible: data.wizardEligible ?? true,
      },
    });

    return { success: true, data: asset };
  } catch (error) {
    console.error("createAsset error:", { data, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to create asset" };
  }
}

export async function updateAsset(
  id: string,
  data: UpdateAssetInput
): Promise<ActionResult<Asset>> {
  try {
    await requireAdmin();

    const existing = await prisma.asset.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Asset not found" };
    }

    const updateData: Prisma.AssetUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.description !== undefined)
      updateData.description = data.description?.trim() || null;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.status !== undefined) updateData.status = data.status;

    // CMDB fields — allow explicit null to clear
    if (data.serialNumber !== undefined)
      updateData.serialNumber = data.serialNumber?.trim() || null;
    if (data.location !== undefined)
      updateData.location = data.location?.trim() || null;
    if (data.notes !== undefined)
      updateData.notes = data.notes?.trim() || null;

    // Hardware specs
    if (data.graphicsCard !== undefined)
      updateData.graphicsCard = data.graphicsCard?.trim() || null;
    if (data.caseModel !== undefined)
      updateData.caseModel = data.caseModel?.trim() || null;
    if (data.motherboard !== undefined)
      updateData.motherboard = data.motherboard?.trim() || null;
    if (data.processor !== undefined)
      updateData.processor = data.processor?.trim() || null;
    if (data.ram !== undefined) updateData.ram = data.ram?.trim() || null;
    if (data.storage !== undefined)
      updateData.storage = data.storage?.trim() || null;
    if (data.psu !== undefined) updateData.psu = data.psu?.trim() || null;
    if (data.wizardEligible !== undefined)
      updateData.wizardEligible = data.wizardEligible;

    const asset = await prisma.asset.update({
      where: { id },
      data: updateData,
    });

    return { success: true, data: asset };
  } catch (error) {
    console.error("updateAsset error:", { id, data, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to update asset" };
  }
}

export async function getAssetHistory(
  assetId: string
): Promise<
  ActionResult<{
    asset: Asset;
    bookings: (Booking & { user: User })[];
    lastUser: User | null;
  }>
> {
  try {
    await requireAdmin();

    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) {
      return { success: false, error: "Asset not found" };
    }

    const bookings = await prisma.booking.findMany({
      where: { assetId },
      include: { user: true },
      orderBy: { startDate: "desc" },
    });

    const lastUser = bookings.length > 0 ? bookings[0].user : null;

    return { success: true, data: { asset, bookings, lastUser } };
  } catch (error) {
    console.error("getAssetHistory error:", { assetId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch asset history" };
  }
}

export async function deleteAsset(
  id: string
): Promise<ActionResult<Asset>> {
  try {
    await requireAdmin();

    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        bookings: {
          where: { status: { in: ["ACTIVE", "PENDING"] } },
        },
      },
    });

    if (!asset) {
      return { success: false, error: "Asset not found" };
    }

    if (asset.bookings.length > 0) {
      return {
        success: false,
        error: `Cannot delete asset with ${asset.bookings.length} active/pending booking(s). Cancel them first.`,
      };
    }

    const deleted = await prisma.asset.delete({ where: { id } });

    return { success: true, data: deleted };
  } catch (error) {
    console.error("deleteAsset error:", { id, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to delete asset" };
  }
}
