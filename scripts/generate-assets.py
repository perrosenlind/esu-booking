#!/usr/bin/env python3
"""One-shot script to convert the ESU xlsx inventory into a TypeScript
asset-data module used by prisma/seed.ts. Run manually when the xlsx
is updated.

Usage:
  python3 scripts/generate-assets.py <xlsx-path> > prisma/asset-data.ts
"""

import openpyxl
import sys
import json
from typing import Optional


def trim_str(v) -> Optional[str]:
    if v is None:
        return None
    s = str(v).strip()
    if s == "" or s == "-":
        return None
    return s


def to_n(v) -> Optional[int]:
    if v is None:
        return None
    try:
        return int(v)
    except (ValueError, TypeError):
        try:
            return int(float(v))
        except (ValueError, TypeError):
            return None


def esc(v) -> str:
    """Emit a TS string or null literal."""
    if v is None:
        return "null"
    return json.dumps(v, ensure_ascii=False)


def emit(rec: dict) -> str:
    fields = [
        "name",
        "description",
        "category",
        "status",
        "serialNumber",
        "location",
        "notes",
        "graphicsCard",
        "caseModel",
        "motherboard",
        "processor",
        "ram",
        "storage",
        "psu",
    ]
    parts = []
    for f in fields:
        v = rec.get(f)
        if f == "category":
            parts.append(f"    category: AssetCategory.{v}")
        elif f == "status":
            parts.append(f"    status: AssetStatus.{v}")
        else:
            parts.append(f"    {f}: {esc(v)}")
    return "  {\n" + ",\n".join(parts) + ",\n  }"


def main(xlsx_path: str) -> None:
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    assets: list[dict] = []

    # ─── LIAN-LI Dan4 ─────────────────────────────────────
    ws = wb["LIAN-LI Dan4"]
    CASE_LIAN = "Lian Li A4-H2O X4 PCIe 4.0 riser"
    PSU_LOKI = "ASUS ROG Loki 850W SFX-L"
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        n = to_n(row[0])
        if n is None:
            continue
        gpu = trim_str(row[2])
        mobo = trim_str(row[4])
        cpu = trim_str(row[5])
        ram = trim_str(row[6])
        ssd = trim_str(row[7])
        loc = trim_str(row[11])
        comment_idx = 10
        comment = trim_str(row[comment_idx]) if len(row) > comment_idx else None
        problem = trim_str(row[15]) if len(row) > 15 else None
        notes = "; ".join([p for p in [comment, problem] if p]) or None
        assets.append({
            "name": f"Gaming PC #{n} — {loc or 'Unknown'}",
            "description": f"Lian Li Dan4 SFF gaming rig. {gpu} / {cpu}.",
            "category": "COMPUTER",
            "status": "MAINTENANCE" if problem else "AVAILABLE",
            "serialNumber": None,
            "location": loc,
            "notes": notes,
            "graphicsCard": gpu,
            "caseModel": CASE_LIAN,
            "motherboard": mobo,
            "processor": cpu,
            "ram": ram,
            "storage": ssd,
            "psu": PSU_LOKI,
        })

    # ─── Inet datorer (AP201 AMD rigs) ────────────────────
    ws = wb["Inet datorer"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        n = to_n(row[0])
        if n is None:
            continue
        gpu = trim_str(row[2])
        case_ = trim_str(row[3])
        mobo = trim_str(row[4])
        cpu = trim_str(row[5])
        ram = trim_str(row[6])
        ssd = trim_str(row[7])
        psu = trim_str(row[8])
        status_raw = trim_str(row[9])
        comment = trim_str(row[10]) if len(row) > 10 else None
        loc = trim_str(row[11]) if len(row) > 11 else None
        problem = trim_str(row[15]) if len(row) > 15 else None
        notes = "; ".join([p for p in [comment, problem] if p]) or None
        status = "MAINTENANCE" if problem or (status_raw and status_raw.lower() != "working") else "AVAILABLE"
        assets.append({
            "name": f"Gaming PC #{n} (AP201) — {loc or 'Unknown'}",
            "description": f"ASUS AP201 AMD rig. {gpu} / {cpu}.",
            "category": "COMPUTER",
            "status": status,
            "serialNumber": None,
            "location": loc,
            "notes": notes,
            "graphicsCard": gpu,
            "caseModel": case_,
            "motherboard": mobo,
            "processor": cpu,
            "ram": ram,
            "storage": ssd,
            "psu": psu,
        })

    # ─── Shark gaming PCs ──────────────────────────────────
    ws = wb["Shark"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        n = to_n(row[0])
        namn = trim_str(row[1]) if len(row) > 1 else None
        if namn is None:
            continue
        if "skärm" in namn.lower():
            # Monitors
            note = trim_str(row[2]) if len(row) > 2 else None
            missing = note and "missing" in note.lower()
            assets.append({
                "name": f"Shark Monitor #{n}",
                "description": "Shark-branded gaming monitor.",
                "category": "OTHER",
                "status": "RETIRED" if missing else "AVAILABLE",
                "serialNumber": None,
                "location": None,
                "notes": note,
                "graphicsCard": None, "caseModel": None, "motherboard": None,
                "processor": None, "ram": None, "storage": None, "psu": None,
            })
        else:
            note = trim_str(row[2]) if len(row) > 2 else None
            mobo = trim_str(row[3]) if len(row) > 3 else None
            cpu = trim_str(row[4]) if len(row) > 4 else None
            gpu = trim_str(row[5]) if len(row) > 5 else None
            ram = trim_str(row[6]) if len(row) > 6 else None
            ssd = trim_str(row[7]) if len(row) > 7 else None
            psu = trim_str(row[8]) if len(row) > 8 else None
            cooling = trim_str(row[9]) if len(row) > 9 else None
            fans = trim_str(row[10]) if len(row) > 10 else None
            extra_notes = "; ".join([p for p in [note, cooling, fans] if p]) or None
            status = "MAINTENANCE" if note and any(w in note.lower() for w in ("broken", "dented", "swapped")) else "AVAILABLE"
            assets.append({
                "name": f"Shark Gaming PC #{n}",
                "description": f"Shark-branded gaming PC. {gpu or ''} / {cpu or ''}.".strip(),
                "category": "COMPUTER",
                "status": status,
                "serialNumber": None,
                "location": None,
                "notes": extra_notes,
                "graphicsCard": gpu,
                "caseModel": None,
                "motherboard": mobo,
                "processor": cpu,
                "ram": ram,
                "storage": ssd,
                "psu": psu,
            })

    # ─── Original (legacy ESU-*) PCs — all RETIRED ─────────
    ws = wb["Original"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        name = trim_str(row[0])
        if name is None or not name.startswith("ESU-"):
            continue
        gpu = trim_str(row[1])
        mobo = trim_str(row[3])
        cpu = trim_str(row[4])
        ram = trim_str(row[5])
        ssd = trim_str(row[6])
        hdd = trim_str(row[7])
        psu = trim_str(row[8])
        case_ = trim_str(row[12]) if len(row) > 12 else None
        storage = "; ".join([p for p in [ssd, hdd] if p]) or None
        assets.append({
            "name": f"Legacy {name}",
            "description": f"Legacy ESU gaming rig. {gpu or ''} / {cpu or ''}.".strip(),
            "category": "COMPUTER",
            "status": "RETIRED",
            "serialNumber": None,
            "location": None,
            "notes": "Original fleet, retired",
            "graphicsCard": gpu,
            "caseModel": case_,
            "motherboard": mobo,
            "processor": cpu,
            "ram": ram,
            "storage": storage,
            "psu": psu,
        })

    # ─── PS5 consoles + controllers ───────────────────────
    ws = wb["PS5"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        n = to_n(row[0])
        name = trim_str(row[1]) if len(row) > 1 else None
        status_raw = trim_str(row[2]) if len(row) > 2 else None
        comment = trim_str(row[3]) if len(row) > 3 else None
        if not name:
            continue
        status = "MAINTENANCE" if status_raw and status_raw.lower() != "working" else "AVAILABLE"
        if "controller" in name.lower():
            label = f"PS5 Controller #{n}"
            desc = "Sony DualSense wireless controller for PS5."
        else:
            label = f"PS5 Console #{n}"
            desc = "Sony PlayStation 5 console."
        assets.append({
            "name": label,
            "description": desc,
            "category": "CONSOLE",
            "status": status,
            "serialNumber": None,
            "location": None,
            "notes": comment,
            "graphicsCard": None, "caseModel": None, "motherboard": None,
            "processor": None, "ram": None, "storage": None, "psu": None,
        })

    # ─── Xbox consoles + controllers ──────────────────────
    ws = wb["XBOX"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row or row[0] is None:
            continue
        n = to_n(row[0])
        name = trim_str(row[1]) if len(row) > 1 else None
        status_raw = trim_str(row[2]) if len(row) > 2 else None
        comment = trim_str(row[3]) if len(row) > 3 else None
        if not name:
            continue
        status = "MAINTENANCE" if status_raw and status_raw.lower() != "working" else "AVAILABLE"
        if "controller" in name.lower():
            label = f"Xbox Controller #{n}"
            desc = "Xbox wireless controller."
        else:
            label = f"Xbox Console #{n}"
            desc = "Microsoft Xbox console."
        assets.append({
            "name": label,
            "description": desc,
            "category": "CONSOLE",
            "status": status,
            "serialNumber": None,
            "location": None,
            "notes": comment,
            "graphicsCard": None, "caseModel": None, "motherboard": None,
            "processor": None, "ram": None, "storage": None, "psu": None,
        })

    # ─── Asus monitors ────────────────────────────────────
    ws = wb["Asus"]
    idx = 0
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        name = trim_str(row[0]) if row else None
        if not name:
            continue
        idx += 1
        comment = None
        if len(row) >= 4:
            comment = trim_str(row[3])
        assets.append({
            "name": f"ASUS TUF VG279QM Monitor #{idx}",
            "description": "ASUS 27\" TUF Gaming VG279QM IPS 280 Hz monitor.",
            "category": "OTHER",
            "status": "AVAILABLE",
            "serialNumber": None,
            "location": None,
            "notes": comment,
            "graphicsCard": None, "caseModel": None, "motherboard": None,
            "processor": None, "ram": None, "storage": None, "psu": None,
        })

    # ─── Zowie monitors ───────────────────────────────────
    ws = wb["Zowie"]
    for row in ws.iter_rows(min_row=2, values_only=True):
        row = list(row)
        if not row:
            continue
        # Columns: blank | ID | Location | status | HZ | Comment
        if len(row) < 5:
            continue
        n = to_n(row[0])
        model = trim_str(row[1])
        loc = trim_str(row[2])
        status_raw = trim_str(row[3])
        hz = to_n(row[4])
        comment = trim_str(row[5]) if len(row) > 5 else None
        if model is None:
            continue
        # Normalize Jönköping
        if loc and loc.upper() in ("JKPING", "JKPG"):
            loc = "Jönköping"
        status = "MAINTENANCE" if status_raw and status_raw.lower() != "working" else "AVAILABLE"
        assets.append({
            "name": f"Zowie {model} #{n} — {loc or 'Unknown'}",
            "description": f"BenQ Zowie {model} esports monitor{f' ({hz} Hz)' if hz else ''}.",
            "category": "OTHER",
            "status": status,
            "serialNumber": None,
            "location": loc,
            "notes": comment,
            "graphicsCard": None, "caseModel": None, "motherboard": None,
            "processor": None, "ram": None, "storage": None, "psu": None,
        })

    # ─── Emit TS ──────────────────────────────────────────
    print('// AUTO-GENERATED from "ESU Computer Information.xlsx".')
    print("// Regenerate via: python3 scripts/generate-assets.py '<xlsx-path>' > prisma/asset-data.ts")
    print('import { AssetCategory, AssetStatus } from "@prisma/client";')
    print()
    print("export interface SeedAsset {")
    print("  name: string;")
    print("  description: string | null;")
    print("  category: AssetCategory;")
    print("  status: AssetStatus;")
    print("  serialNumber: string | null;")
    print("  location: string | null;")
    print("  notes: string | null;")
    print("  graphicsCard: string | null;")
    print("  caseModel: string | null;")
    print("  motherboard: string | null;")
    print("  processor: string | null;")
    print("  ram: string | null;")
    print("  storage: string | null;")
    print("  psu: string | null;")
    print("}")
    print()
    print(f"export const SEED_ASSETS: SeedAsset[] = [")
    print(",\n".join(emit(a) for a in assets))
    print("];")
    print()
    # Stats
    from collections import Counter
    by_cat = Counter(a["category"] for a in assets)
    by_status = Counter(a["status"] for a in assets)
    print(f"// Totals: {len(assets)} assets")
    for c, n in by_cat.most_common():
        print(f"//   {c}: {n}")
    for s, n in by_status.most_common():
        print(f"//   {s}: {n}")


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else "/Users/perrosenlind/Downloads/ESU Computer Information.xlsx"
    main(path)
