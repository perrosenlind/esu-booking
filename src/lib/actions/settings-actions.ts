"use server";

import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/types";
import { AssetCategory, type CategorySetting } from "@prisma/client";
import { requireAdmin } from "./_utils";

const ALL_CATEGORIES: AssetCategory[] = [
  AssetCategory.COMPUTER,
  AssetCategory.CONSOLE,
  AssetCategory.NETWORK,
  AssetCategory.CAMERA,
  AssetCategory.OTHER,
];

// Returns one row per category. Missing rows are auto-filled with default
// `wizardEnabled: true` so the admin UI can render all 5 toggles without
// a chicken-and-egg problem.
export async function getCategorySettings(): Promise<
  ActionResult<CategorySetting[]>
> {
  try {
    await requireAdmin();

    const existing = await prisma.categorySetting.findMany();
    const byCategory = new Map(existing.map((s) => [s.category, s] as const));

    const result: CategorySetting[] = [];
    for (const category of ALL_CATEGORIES) {
      const row = byCategory.get(category);
      if (row) {
        result.push(row);
      } else {
        // Synthesize a default row without writing — keeps reads idempotent.
        result.push({
          category,
          wizardEnabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    return { success: true, data: result };
  } catch (error) {
    console.error("getCategorySettings error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to fetch category settings" };
  }
}

export async function setCategoryWizardEnabled(
  category: AssetCategory,
  enabled: boolean
): Promise<ActionResult<CategorySetting>> {
  try {
    await requireAdmin();

    const row = await prisma.categorySetting.upsert({
      where: { category },
      update: { wizardEnabled: enabled },
      create: { category, wizardEnabled: enabled },
    });

    return { success: true, data: row };
  } catch (error) {
    console.error("setCategoryWizardEnabled error:", { category, enabled, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to update category setting" };
  }
}
