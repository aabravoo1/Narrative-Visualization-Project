#!/usr/bin/env python3
"""
process_snib.py: turn the SNIB occurrence CSVs into the small JSON the D3
stacked-bar app loads.

For every state we count DISTINCT species (dedupe on `especievalida`) split by
taxonomic group, in three categories:
  - species    : all distinct species
  - endemic    : species classified "Endemica" (found only in Mexico)
  - threatened : endemic species with a NOM-059 risk listing

Input CSVs live in the ORIGINAL project's data/interim/ folder (they are large,
so we do not copy them here). Output is written to this project's
data/processed/state_biodiversity.json.

Usage:
  python3 scripts/process_snib.py
"""
import csv
import glob
import json
import os
from collections import defaultdict

csv.field_size_limit(10 ** 7)

HERE = os.path.dirname(__file__)
# read the big interim CSVs straight from the original project
INTERIM = os.path.join(
    HERE, "..", "..", "Narrative Visualization Project", "data", "interim"
)
OUT = os.path.join(HERE, "..", "data", "processed")

GROUP_MAP = {
    "Anfibios": "amphibians",
    "Reptiles": "reptiles",
    "Aves": "birds",
    "Mamiferos": "mammals",
    "Mamíferos": "mammals",
}
GROUPS = ["amphibians", "reptiles", "birds", "mammals"]

CODE_TO_NAME = {
    "01": "Aguascalientes", "02": "Baja California", "03": "Baja California Sur",
    "04": "Campeche", "05": "Coahuila", "06": "Colima", "07": "Chiapas",
    "08": "Chihuahua", "09": "Ciudad de Mexico", "10": "Durango",
    "11": "Guanajuato", "12": "Guerrero", "13": "Hidalgo", "14": "Jalisco",
    "15": "Estado de Mexico", "16": "Michoacan", "17": "Morelos", "18": "Nayarit",
    "19": "Nuevo Leon", "20": "Oaxaca", "21": "Puebla", "22": "Queretaro",
    "23": "Quintana Roo", "24": "San Luis Potosi", "25": "Sinaloa",
    "26": "Sonora", "27": "Tabasco", "28": "Tamaulipas", "29": "Tlaxcala",
    "30": "Veracruz", "31": "Yucatan", "32": "Zacatecas",
}


def main():
    files = sorted(glob.glob(os.path.join(INTERIM, "*.csv")))
    if not files:
        print("No CSVs found in", os.path.normpath(INTERIM))
        return

    # distinct species sets keyed by (state_code, group)
    species = defaultdict(set)
    endemic = defaultdict(set)
    threatened = defaultdict(set)   # endemic species with a NOM-059 listing

    for path in files:
        print("  reading", os.path.basename(path), "...", flush=True)
        with open(path, encoding="utf-8", errors="replace", newline="") as fh:
            for row in csv.DictReader(fh):
                grp = GROUP_MAP.get((row.get("grupobio") or "").strip())
                sp = (row.get("especievalida") or "").strip()
                code = (row.get("claveestadomapa") or "").strip()
                if not grp or not sp or code not in CODE_TO_NAME:
                    continue
                is_endemic = (row.get("endemismo") or "").strip() == "Endemica" \
                    or (row.get("endemismo") or "").strip() == "Endémica"
                has_risk = bool((row.get("nom059") or "").strip())

                species[(code, grp)].add(sp)
                if is_endemic:
                    endemic[(code, grp)].add(sp)
                    if has_risk:
                        threatened[(code, grp)].add(sp)

    # build one record per state, with a count per group for each metric
    states = []
    for code in sorted(CODE_TO_NAME):
        rec = {"state_code": code, "state_name": CODE_TO_NAME[code],
               "species": {}, "endemic": {}, "threatened": {}}
        for g in GROUPS:
            rec["species"][g] = len(species[(code, g)])
            rec["endemic"][g] = len(endemic[(code, g)])
            rec["threatened"][g] = len(threatened[(code, g)])
        states.append(rec)

    os.makedirs(OUT, exist_ok=True)
    out_path = os.path.join(OUT, "state_biodiversity.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(states, f, ensure_ascii=False, indent=1)

    def top(metric):
        best = max(states, key=lambda s: sum(s[metric].values()))
        return best["state_name"], sum(best[metric].values())

    print("\nWrote", os.path.relpath(out_path, HERE))
    for m in ("species", "endemic", "threatened"):
        name, val = top(m)
        print(f"  most {m}: {name} ({val})")


if __name__ == "__main__":
    main()
