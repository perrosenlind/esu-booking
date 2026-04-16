"use server";

import { prisma } from "@/lib/prisma";
import type {
  ActionResult,
  CreateCategoryOptionInput,
  UpdateCategoryOptionInput,
} from "@/lib/types";
import type { AssetCategory, CategoryOption, Prisma } from "@prisma/client";
import { requireAdmin, requireUser } from "./_utils";

export async function getCategoryOptions(
  category?: AssetCategory
): Promise<ActionResult<CategoryOption[]>> {
  try {
    await requireAdmin();

    const where: Prisma.CategoryOptionWhereInput = {};
    if (category) {
      where.category = category;
    }

    const options = await prisma.categoryOption.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return { success: true, data: options };
  } catch (error) {
    console.error("getCategoryOptions error:", { category, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch category options" };
  }
}

export async function getActiveOptionsForCategory(
  category: AssetCategory
): Promise<ActionResult<CategoryOption[]>> {
  try {
    await requireUser();

    const options = await prisma.categoryOption.findMany({
      where: { category, archived: false },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return { success: true, data: options };
  } catch (error) {
    console.error("getActiveOptionsForCategory error:", { category, error });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch active category options" };
  }
}

export async function createCategoryOption(
  data: CreateCategoryOptionInput
): Promise<ActionResult<CategoryOption>> {
  try {
    await requireAdmin();

    const label = data.label?.trim();
    if (!label) {
      return { success: false, error: "Label is required" };
    }

    if (data.type === "SELECT") {
      if (!data.selectChoices || data.selectChoices.length < 2) {
        return {
          success: false,
          error: "SELECT options require at least 2 choices",
        };
      }
    }

    const selectChoices =
      data.selectChoices !== undefined
        ? JSON.stringify(data.selectChoices)
        : null;

    const option = await prisma.categoryOption.create({
      data: {
        category: data.category,
        label,
        type: data.type,
        required: data.required ?? false,
        sortOrder: data.sortOrder ?? 0,
        selectChoices,
        defaultValue: data.defaultValue?.trim() || null,
        helpText: data.helpText?.trim() || null,
      },
    });

    return { success: true, data: option };
  } catch (error) {
    console.error("createCategoryOption error:", { data, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to create category option" };
  }
}

export async function updateCategoryOption(
  id: string,
  data: UpdateCategoryOptionInput
): Promise<ActionResult<CategoryOption>> {
  try {
    await requireAdmin();

    const existing = await prisma.categoryOption.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Category option not found" };
    }

    // Determine the effective type and choices after the update for validation.
    const effectiveType = data.type ?? existing.type;
    const effectiveChoices =
      data.selectChoices !== undefined
        ? data.selectChoices
        : existing.selectChoices
          ? (() => {
              try {
                return JSON.parse(existing.selectChoices) as string[];
              } catch {
                return null;
              }
            })()
          : null;

    if (effectiveType === "SELECT") {
      if (!effectiveChoices || effectiveChoices.length < 2) {
        return {
          success: false,
          error: "SELECT options require at least 2 choices",
        };
      }
    }

    if (data.label !== undefined) {
      const trimmed = data.label.trim();
      if (!trimmed) {
        return { success: false, error: "Label is required" };
      }
    }

    const updateData: Prisma.CategoryOptionUpdateInput = {};
    if (data.label !== undefined) updateData.label = data.label.trim();
    if (data.type !== undefined) updateData.type = data.type;
    if (data.required !== undefined) updateData.required = data.required;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.selectChoices !== undefined) {
      updateData.selectChoices = JSON.stringify(data.selectChoices);
    }
    if (data.defaultValue !== undefined) {
      updateData.defaultValue = data.defaultValue?.trim() || null;
    }
    if (data.helpText !== undefined) {
      updateData.helpText = data.helpText?.trim() || null;
    }
    if (data.archived !== undefined) updateData.archived = data.archived;

    const option = await prisma.categoryOption.update({
      where: { id },
      data: updateData,
    });

    return { success: true, data: option };
  } catch (error) {
    console.error("updateCategoryOption error:", { id, data, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to update category option" };
  }
}

export async function archiveCategoryOption(
  id: string
): Promise<ActionResult<CategoryOption>> {
  try {
    await requireAdmin();

    const existing = await prisma.categoryOption.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Category option not found" };
    }

    const option = await prisma.categoryOption.update({
      where: { id },
      data: { archived: true },
    });

    return { success: true, data: option };
  } catch (error) {
    console.error("archiveCategoryOption error:", { id, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to archive category option" };
  }
}

export async function deleteCategoryOption(
  id: string
): Promise<ActionResult<CategoryOption>> {
  try {
    await requireAdmin();

    const existing = await prisma.categoryOption.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Category option not found" };
    }

    const referenceCount = await prisma.bookingOptionValue.count({
      where: { categoryOptionId: id },
    });

    if (referenceCount > 0) {
      return {
        success: false,
        error: `Cannot delete option referenced by ${referenceCount} booking(s). Archive it instead to preserve history.`,
      };
    }

    const deleted = await prisma.categoryOption.delete({ where: { id } });

    return { success: true, data: deleted };
  } catch (error) {
    console.error("deleteCategoryOption error:", { id, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to delete category option" };
  }
}
