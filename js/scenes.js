/* scenes.js: the 3 scene definitions (part of the PARAMETERS/state).
 * Each scene reuses the same stacked-bar template; only the metric it reads
 * and its annotations change from scene to scene. */

const GROUPS = ["amphibians", "reptiles", "birds", "mammals"];
const GROUP_LABEL = {
  amphibians: "Amphibians",
  reptiles: "Reptiles",
  birds: "Birds",
  mammals: "Mammals",
};
const GROUP_COLOR = {
  amphibians: "#4daf4a",
  reptiles: "#377eb8",
  birds: "#ff7f00",
  mammals: "#984ea3",
};

const SCENES = [
  {
    id: 1,
    metric: "species",
    title: "1 - How many species live in each state?",
    desc: "Each bar is a Mexican state, split by taxonomic group.",
    axisTitle: "Distinct species",
  },
  {
    id: 2,
    metric: "endemic",
    title: "2 - How many of those live ONLY in Mexico? (endemic)",
    desc: "Now counting only endemic species - those found nowhere else on Earth. ",
    axisTitle: "Endemic species",
  },
  {
    id: 3,
    metric: "threatened",
    title: "3 - How many of the endemic species are at risk?",
    desc: "Finally, only endemic species listed as at-risk under NOM-059. These are " +
          "the species Mexico is in immediate danger of losing.",
    axisTitle: "At-risk endemic species",
  },
];
