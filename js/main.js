/* main.js: owns the PARAMETERS (state), loads the data, draws the active scene
 * with a shared stacked-bar template, and wires the TRIGGERS (Next / Back). */

const params = { sceneIndex: 0 };

// wide right margin creates an empty band where all annotation notes live,
// so callouts never sit on top of the bars or each other
const MARGIN = { top: 10, right: 250, bottom: 40, left: 120 };
const TOTAL_WIDTH = 1120;
const WIDTH = TOTAL_WIDTH - MARGIN.left - MARGIN.right;
const HEIGHT = 640 - MARGIN.top - MARGIN.bottom;
const NOTE_X = WIDTH + 20;   // left edge of the note band, just past the plot

let states;   // ordering is fixed once so bars line up across scenes

d3.json("data/processed/state_biodiversity.json").then(data => {
  states = data.slice().sort(
    (a, b) => d3.sum(GROUPS, g => b.species[g]) - d3.sum(GROUPS, g => a.species[g])
  );
  drawLegend();
  wireNav();
  renderScene();
}).catch(err => {
  d3.select("main").append("p")
    .style("color", "#a33")
    .text("Could not load data. Serve over HTTP: run  python3 -m http.server");
  console.error(err);
});

function drawLegend() {
  const legend = d3.select("#legend");
  GROUPS.forEach(g => {
    const item = legend.append("span");
    item.append("span").attr("class", "swatch").style("background", GROUP_COLOR[g]);
    item.append("text").text(GROUP_LABEL[g]);
  });
}

// TRIGGER: scene navigation
function wireNav() {
  d3.select("#nextBtn").on("click", () => {
    if (params.sceneIndex < SCENES.length - 1) { params.sceneIndex++; renderScene(); }
  });
  d3.select("#backBtn").on("click", () => {
    if (params.sceneIndex > 0) { params.sceneIndex--; renderScene(); }
  });
}

function renderScene() {
  const scene = SCENES[params.sceneIndex];
  d3.select("#sceneTitle").text(scene.title);
  d3.select("#sceneDesc").text(scene.desc);
  d3.select("#sceneLabel").text(`Scene ${scene.id} of ${SCENES.length}`);
  d3.select("#backBtn").property("disabled", params.sceneIndex === 0);
  d3.select("#nextBtn").property("disabled", params.sceneIndex === SCENES.length - 1);
  drawChart(scene);
}

// shared stacked-bar template: clear the container, then repopulate
function drawChart(scene) {
  const svg = d3.select("#chart")
    .attr("viewBox", `0 0 ${WIDTH + MARGIN.left + MARGIN.right} ${HEIGHT + MARGIN.top + MARGIN.bottom}`);
  svg.selectAll("*").remove();
  const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

  const stack = d3.stack().keys(GROUPS).value((d, key) => d[scene.metric][key]);
  const series = stack(states);

  const maxTotal = d3.max(states, d => d3.sum(GROUPS, key => d[scene.metric][key]));
  const x = d3.scaleLinear().domain([0, maxTotal]).range([0, WIDTH]);
  const y = d3.scaleBand().domain(states.map(d => d.state_name)).range([0, HEIGHT]).padding(0.2);

  g.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${HEIGHT})`)
    .call(d3.axisBottom(x).ticks(6));
  g.append("g").attr("class", "axis").call(d3.axisLeft(y));
  g.append("text")
    .attr("x", WIDTH).attr("y", HEIGHT + 34)
    .attr("text-anchor", "end").attr("font-size", 12)
    .text(scene.axisTitle);

  const layer = g.selectAll("g.layer")
    .data(series)
    .enter().append("g")
      .attr("class", "layer")
      .attr("fill", d => GROUP_COLOR[d.key]);

  layer.selectAll("rect")
    .data(d => d)
    .enter().append("rect")
      .attr("y", d => y(d.data.state_name))
      .attr("x", d => x(d[0]))
      .attr("width", d => x(d[1]) - x(d[0]))
      .attr("height", y.bandwidth())
      .on("mouseover", (event, d) => showTooltip(event, d, scene))
      .on("mousemove", moveTooltip)
      .on("mouseout", hideTooltip);

  drawAnnotations(g, scene, x, y);
}

// national total for one group under the active scene's metric
function groupTotal(scene, group) {
  return d3.sum(states, s => s[scene.metric][group]);
}

// leading state (by total for the metric) and its value
function topState(scene) {
  const s = states.reduce((best, cur) =>
    stateTotal(cur, scene) > stateTotal(best, scene) ? cur : best, states[0]);
  return { state: s, value: stateTotal(s, scene) };
}

function stateTotal(state, scene) {
  const metric = typeof scene === "string" ? scene : scene.metric;
  return d3.sum(GROUPS, key => state[metric][key]);
}

/* Annotations reveal each scene's key point. Notes sit in the empty right band.
 * State-specific facts are linked to their bar with a connector; national
 * aggregate insights (e.g. "Birds dominate") float free with no connector. All
 * facts are computed from the data so they stay true if the data is regenerated. */
function drawAnnotations(g, scene, x, y) {
  const top = topState(scene);
  const pct = d3.format(".0%");

  // shared across scenes: the leading state (Oaxaca) tops every group
  const items = [{
    ax: x(top.value),
    ay: y(top.state.state_name) + y.bandwidth() / 2,
    title: `${top.state.state_name}: ${top.value}`,
    label: "the most of any state, leading all four groups",
  }];

  if (scene.metric === "species") {
    const birdShare = groupTotal(scene, "birds") / d3.sum(states, s => stateTotal(s, scene));
    items.push(floatItem("Birds dominate",
      `birds are ${pct(birdShare)} of all species recorded nationwide`));
    // top 3 by species are all southern states
    const top3 = states.slice().sort((a, b) => stateTotal(b, scene) - stateTotal(a, scene)).slice(0, 3);
    items.push(item(x, y, top3[2].state_name, scene,
      "Southern Mexico leads in biodiversity",
      `${top3.map(s => s.state_name).join(", ")} lead in species count, all southern states`));
  }

  if (scene.metric === "endemic") {
    items.push(floatItem("Reptiles are the largest endemic group",
      `(${groupTotal(scene, "reptiles")}) total species of endemic reptiles`));
    // small states with the highest endemic SHARE by group (an angle the counts hide)
    items.push(pctItem(x, y, "Colima", "birds", "highest share of endemic birds"));
    items.push(pctItem(x, y, "Tlaxcala", "amphibians", "highest share of endemic amphibians"));
    items.push(pctItem(x, y, "Tlaxcala", "reptiles", "highest share of endemic reptiles"));
  }

  if (scene.metric === "threatened") {
    const total = d3.sum(states, s => stateTotal(s, scene));
    const reptShare = groupTotal(scene, "reptiles") / total;
    const amphThreat = groupTotal(scene, "amphibians") / total;
    const amphSpecies = d3.sum(states, s => s.species.amphibians) /
      d3.sum(states, s => d3.sum(GROUPS, k => s.species[k]));
    items.push(floatItem("Reptiles at risk",
      `${pct(reptShare)} of all at-risk endemic species are reptiles`));
    items.push(floatItem("Amphibian collapse",
      `${pct(amphThreat)} of at-risk endemics are amphibians - but only ${pct(amphSpecies)} of all species`));
    // state where the largest share of endemic species are at-risk
    const riskState = states.reduce((best, s) => {
      const r = stateTotal(s, "endemic") ? stateTotal(s, scene) / stateTotal(s, "endemic") : 0;
      const rb = stateTotal(best, "endemic") ? stateTotal(best, scene) / stateTotal(best, "endemic") : 0;
      return r > rb ? s : best;
    }, states[0]);
    const riskPct = stateTotal(riskState, scene) / stateTotal(riskState, "endemic");
    items.push(item(x, y, riskState.state_name, scene,
      `Highest risk ratio: ${pct(riskPct)}`, `${pct(riskPct)} of ${riskState.state_name}'s endemic species are at-risk`));
  }

  // All notes share one vertical spacing pass so nothing overlaps. Bar-linked
  // notes prefer their bar's level; floating notes (national aggregates, not one
  // state) get a preferred slot near the top and are drawn WITHOUT a connector.
  const MIN_GAP = 92;
  const MAX_Y = HEIGHT - 20;

  // give floating notes a preferred Y near the top (in the order added)
  let floatSlot = 0;
  items.forEach(it => { if (it.floating) it.ay = 20 + (floatSlot++) * MIN_GAP; });

  const ordered = items.slice().sort((a, b) => a.ay - b.ay);
  const placed = spread(ordered, MIN_GAP, MAX_Y);

  const linkedAnns = [];
  const floatAnns = [];
  placed.forEach(({ it, noteY }) => {
    const base = { note: { title: it.title, label: it.label, wrap: 200, align: "left" } };
    if (it.floating) {
      floatAnns.push({
        ...base, x: NOTE_X, y: noteY, dx: 0, dy: 0,
        disable: ["connector", "subject"],
      });
    } else {
      linkedAnns.push({
        ...base, x: it.ax, y: it.ay,
        dx: NOTE_X - it.ax, dy: noteY - it.ay,
        connector: { type: "line" },
      });
    }
  });

  g.append("g").call(
    d3.annotation().type(d3.annotationCallout).annotations(linkedAnns)
  );
  g.append("g").call(
    d3.annotation().type(d3.annotationLabel).annotations(floatAnns)
  );
}

// vertical spacing pass: keep notes within [minY, maxY] with a minimum gap.
// push notes down to clear the top edge (so titles are not clipped) and each
// other, then pull up if they run past the bottom.
function spread(sortedItems, minGap, maxY, minY = 30) {
  const ys = [];
  let prevY = minY - minGap;
  sortedItems.forEach(it => { prevY = Math.max(it.ay, minY, prevY + minGap); ys.push(prevY); });
  for (let i = ys.length - 1; i > 0; i--) {
    if (ys[i] > maxY) ys[i] = maxY - (ys.length - 1 - i) * minGap;
    if (ys[i - 1] > ys[i] - minGap) ys[i - 1] = ys[i] - minGap;
  }
  return sortedItems.map((it, i) => ({ it, noteY: ys[i] }));
}

// a floating note (national aggregate insight): not tied to any bar
function floatItem(title, label) {
  return { floating: true, title, label };
}

// a note anchored on a named state's bar for the active scene
function item(x, y, stateName, scene, title, label) {
  const s = states.find(d => d.state_name === stateName);
  return { ax: x(stateTotal(s, scene)), ay: y(stateName) + y.bandwidth() / 2, title, label };
}

// endemic-share data point: endemic / total species for one group, anchored on the bar
function pctItem(x, y, stateName, group, label) {
  const s = states.find(d => d.state_name === stateName);
  const pct = s.species[group] ? s.endemic[group] / s.species[group] : 0;
  return {
    ax: x(d3.sum(GROUPS, key => s.endemic[key])),
    ay: y(stateName) + y.bandwidth() / 2,
    title: `${stateName}: ${d3.format(".0%")(pct)}`,
    label,
  };
}

// tooltip: free-form interaction on each bar segment
function showTooltip(event, d, scene) {
  const group = d3.select(event.target.parentNode).datum().key;
  const value = d[1] - d[0];
  const barTotal = stateTotal(d.data, scene);   // whole bar = all groups for this state
  const metricLabel = scene.axisTitle.toLowerCase();
  d3.select("#tooltip")
    .html(`<h4>${d.data.state_name}</h4>` +
          `${GROUP_LABEL[group]}: ${value} ${metricLabel}<br>` +
          `Total: ${barTotal} ${metricLabel}`)
    .property("hidden", false);
  moveTooltip(event);
}

function moveTooltip(event) {
  d3.select("#tooltip")
    .style("left", (event.clientX + 14) + "px")
    .style("top", (event.clientY + 14) + "px");
}

function hideTooltip() {
  d3.select("#tooltip").property("hidden", true);
}
