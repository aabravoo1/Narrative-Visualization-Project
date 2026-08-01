# Unique & at Risk: Mexico's Animals by State

An interactive-slideshow narrative visualization (CS 416 final project) built
with **D3** and **d3-annotation** only. Three scenes reuse one stacked bar
chart to funnel from all animal species per state, to endemic species, to
at-risk endemic species - split by taxonomic group.

## Structure

```
index.html                 page + CDN libraries (D3, d3-annotation)
css/styles.css             styling
js/scenes.js               scene definitions + group colors (parameters)
js/main.js                 data load, stacked-bar template, triggers, tooltip
data/processed/            state_biodiversity.json (per-state counts by group)
scripts/process_snib.py    regenerates the JSON from the SNIB CSVs
ESSAY.md                   rubric essay
```

## Data

Counts are **distinct species** per state (deduped on the valid species name),
in three categories per taxonomic group (amphibians, reptiles, birds, mammals):

- `species` - all distinct species
- `endemic` - species classified "Endemica" (found only in Mexico)
- `threatened` - endemic species with a NOM-059-SEMARNAT risk listing

The large source CSVs are **not** included here

Data source: CONABIO, Sistema Nacional de Informacion sobre Biodiversidad
(SNIB), registros de ejemplares.
