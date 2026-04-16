"use client";

import Link from "next/link";
import type { AssetCategory } from "@prisma/client";

type TabValue = "ALL" | AssetCategory;

const tabs: { label: string; value: TabValue }[] = [
  { label: "All", value: "ALL" },
  { label: "Computers", value: "COMPUTER" },
  { label: "Consoles", value: "CONSOLE" },
  { label: "Network", value: "NETWORK" },
  { label: "Cameras", value: "CAMERA" },
  { label: "Other", value: "OTHER" },
];

interface CategoryTabsProps {
  current: TabValue;
}

export function CategoryTabs({ current }: CategoryTabsProps) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl border border-gray-200 bg-white p-1">
      {tabs.map((tab) => {
        const href =
          tab.value === "ALL"
            ? "/admin/options"
            : `/admin/options?category=${tab.value}`;
        const active = current === tab.value;
        return (
          <Link
            key={tab.value}
            href={href}
            className={`inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active
                ? "bg-flame text-white"
                : "text-gray-600 hover:bg-gray-50 hover:text-jet"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
