/**
 * app.js
 * Main application orchestrator.
 * Handles: init, interaction, solving loop, comparison mode, tooltips.
 */

/* ──── DIFFICULTY CONFIG ──── */
const DIFFICULTY = { easy: 20, medium: 40, hard: 80 };

const EXPLANATIONS = {
  astar: {
    title: 'A* (A-Star)',
    text: 'A* finds the shortest path by calculating path cost g(n) + heuristic h(n). It is optimally efficient and guarantees the shortest path if an admissible heuristic is used.',
    time: 'O(E)',
    space: 'O(V)'
  },
  dijkstra: {
    title: 'Dijkstra',
    text: 'Dijkstra\'s algorithm finds the shortest path without heuristics by exploring all nodes based on path cost from the start node.',
    time: 'O(V + E log V)',
    space: 'O(V)'
  },
  bfs: {
    title: 'Breadth-First Search',
    text: 'BFS expands equally in all directions, guaranteeing the shortest path in unweighted grids like this one, but explores too many nodes.',
    time: 'O(V + E)',
    space: 'O(V)'
  },
  dfs: {
    title: 'Depth-First Search',
    text: 'DFS dives as deep as possible before backtracking. It does not guarantee the shortest path and often yields very suboptimal routes.',
    time: 'O(V + E)',
    space: 'O(V)'
  },
  greedy: {
    title: 'Greedy Best-First',
    text: 'Greedy only uses the heuristic h(n) to estimate distance to the goal. It is very fast but does not guarantee the shortest path.',
    time: 'O(E log V)',
    space: 'O(V)'
  },
  bellmanFord: {
    title: 'Bellman-Ford',
    text: 'Bellman-Ford repeatedly relaxes all edges. It is normally used for graphs with negative weights but runs slower on unweighted grids.',
    time: 'O(V × E)',
    space: 'O(V)'
  }
};

/* ──── STATE ──── */
const State = {
  isWorking: false,
  isStepMode: false,
  isCompareMode: false,
  abortFlag: false,
  pendingStep: false,
  grid: null,
  renderer: null,
  startCell: null,
  endCell: null,
  analytics: null,

  // Comparison state
  cmpGrids: [],
  cmpRenderers: [],

  // Interaction
  dragTarget: null, // 'start'|'end'
  wallPainting: null, // true=paint, false=erase
};

/* ──── DOM REFS ──── */
const $ = id => document.getElementById(id);

const dom = {
  canvas: $('mainCanvas'),
  workspace: $('workspace'),
  singleView: $('singleView'),
  compareView: $('compareView'),
  btnGenerate: $('btnGenerate'),
  btnSolve: $('btnSolve'),
  btnStop: $('btnStop'),
  btnReset: $('btnReset'),
  btnStep: $('btnStep'),
  btnCompare: $('btnCompare'),
  btnStepMode: $('btnStepMode'),
  
  algoSelect: $('algoSelect'),
  genSelect: $('genSelect'),
  difficultySelect: $('difficultySelect'),
  heuristicSelect: $('heuristicSelect'),
  heuristicRow: $('heuristicRow'),
  
  cmpAlgoA: $('cmpAlgoA'),
  cmpAlgoB: $('cmpAlgoB'),
  compareSettings: $('compareSettings'),
  singleSettings: $('singleSettings'),
  
  activeAlgoPill: $('activeAlgoPill'),
  exTitle: $('exTitle'),
  exText: $('exText'),
  exTime: $('exTime'),
  exSpace: $('exSpace'),
  
  speedSlider: $('speedSlider'),
  speedLabel: $('speedLabel'),
  statusBadge: $('statusBadge'),
  tooltip: $('nodeTooltip'),
  metricTime: $('metricTime'),
  metricNodes: $('metricNodes'),
  metricPath: $('metricPath'),
  metricAlgo: $('metricAlgo'),
  formulaPanel: $('formulaPanel'),
  formulaTitle: $('formulaTitle'),
  formulaMath: $('formulaMath'),
};

/* ──── HELPERS ──── */
function setStatus(text, cls) {
  dom.statusBadge.textContent = text;
  dom.statusBadge.className = `status-badge ${cls}`;
}

function updateMetrics(nodes, path, timeMs) {
  dom.metricNodes.textContent = nodes;
  dom.metricPath.textContent = path;
  if (timeMs !== undefined) dom.metricTime.textContent = `${timeMs.toFixed(1)} ms`;
}

function speedDelay() {
  const v = parseInt(dom.speedSlider.value); // 0=slow,100=fast
  if (v >= 98) return 0;
  return Math.round(Math.pow(1 - v / 100, 2) * 40);
}

function getGridSize() {
  return DIFFICULTY[dom.difficultySelect.value] || 40;
}

function updateExplainer() {
  const algo = dom.algoSelect.value;
  const ex = EXPLANATIONS[algo];
  if (ex) {
    dom.activeAlgoPill.textContent = ex.title;
    dom.exTitle.textContent = ex.title;
    dom.exText.textContent = ex.text;
    dom.exTime.textContent = ex.time;
    dom.exSpace.textContent = ex.space;
  }
  
  const showHeuristic = (algo === 'astar' || algo === 'greedy');
  dom.heuristicRow.classList.toggle('hidden', !showHeuristic);
  dom.formulaPanel.classList.toggle('hidden', !showHeuristic || State.isCompareMode);

  if (algo === 'astar') {
     dom.formulaTitle.textContent = 'A★ HEURISTIC';
     dom.formulaMath.textContent = 'f(n) = g(n) + h(n)';
  } else if (algo === 'greedy') {
     dom.formulaTitle.textContent = 'GREEDY HEURISTIC';
     dom.formulaMath.textContent = 'f(n) = h(n)';
  }
}

/* ──── INIT ──── */
function initGrid(size) {
  State.grid = new MazeGrid(size, size);
  State.renderer = new MazeRenderer(dom.canvas, State.grid);
  const ws = dom.workspace;
  State.renderer.resize(ws.clientWidth - 40, ws.clientHeight - 40);
}

function placeStartEnd() {
  const g = State.grid;
  State.startCell = g.cell(0, 0);
  State.endCell   = g.cell(g.rows - 1, g.cols - 1);
  State.startCell.state = 'start';
  State.endCell.state   = 'end';
}

function fullReset() {
  const size = getGridSize();
  initGrid(size);
  placeStartEnd();
  State.renderer.draw();
  updateMetrics(0, 0, 0);
  setStatus('IDLE', 'idle');
  dom.metricAlgo.textContent = Algorithms.label(dom.algoSelect.value);
  State.analytics.reset();
  updateExplainer();
}

/* ──── GENERATION ──── */
async function generateMaze() {
  if (State.isWorking) return;
  State.isWorking = true;
  State.abortFlag = false;
  setStatus('GENERATING…', 'generating');

  const size = getGridSize();
  initGrid(size);
  placeStartEnd();

  const genFn = MazeGenerator.getGenerator(dom.genSelect.value);
  const gen = genFn.call(MazeGenerator, State.grid);
  
  let i = 0;
  const drawEvery = Math.max(1, Math.floor(size * size / 100));

  for (const _ of gen) {
    if (State.abortFlag) break;
    if (i++ % drawEvery === 0) {
      State.renderer.draw();
      await sleep(0);
    }
  }

  placeStartEnd(); // Re-stamp after generation
  State.renderer.draw();
  State.isWorking = false;
  setStatus('READY', 'done');
  setTimeout(() => setStatus('IDLE', 'idle'), 1500);
}

/* ──── SOLVING ──── */
async function solveMaze() {
  if (State.isWorking || !State.grid) return;
  State.isWorking = true;
  State.abortFlag = false;

  const algoName = dom.algoSelect.value;
  dom.metricAlgo.textContent = Algorithms.label(algoName);
  setStatus('SOLVING…', 'solving');

  // Reset any previous path
  State.grid.resetPathState();
  State.startCell.state = 'start';
  State.endCell.state   = 'end';

  const algoFn = Algorithms.get(algoName);
  const gen = algoFn.call(Algorithms, State.grid, State.startCell, State.endCell, { heuristic: dom.heuristicSelect.value });

  const startTime = performance.now();
  let nodes = 0, pathLen = 0;

  for (const step of gen) {
    if (State.abortFlag) { setStatus('STOPPED', 'stopped'); State.isWorking = false; return; }

    if (step.type === 'explore') { nodes = step.nodes; }
    if (step.type === 'path')    { pathLen++; }

    updateMetrics(nodes, pathLen);

    if (State.isStepMode) {
      State.renderer.draw();
      State.pendingStep = false;
      await waitForStep();
    } else {
      const delay = speedDelay();
      if (delay > 0) {
        State.renderer.draw();
        await sleep(delay);
      } else if (nodes % 50 === 0) {
        State.renderer.draw();
        await sleep(0);
      }
    }
  }

  const elapsed = performance.now() - startTime;
  updateMetrics(nodes, pathLen, elapsed);
  State.analytics.record(algoName, nodes, pathLen, elapsed);

  State.renderer.draw(); // Final frame
  setStatus('CONQUERED ✓', 'done');
  State.isWorking = false;
}

function waitForStep() {
  return new Promise(resolve => {
    const check = () => { if (State.pendingStep) resolve(); else requestAnimationFrame(check); };
    check();
  });
}

/* ──── COMPARISON MODE ──── */
function initCompareMode() {
  State.cmpGrids = [];
  State.cmpRenderers = [];

  const cmpView = dom.compareView;
  const panels = cmpView.querySelectorAll('.cmp-panel');
  const algosToCompare = [dom.cmpAlgoA.value, dom.cmpAlgoB.value];

  algosToCompare.forEach((algo, i) => {
    const g = new MazeGrid(State.grid.rows, State.grid.cols);
    g.copyStructureFrom(State.grid);

    // Set start/end states
    g.cell(0, 0).state = 'start';
    g.cell(g.rows-1, g.cols-1).state = 'end';

    const canvas = $(`cmpCanvas${i}`);
    const panelEl = panels[i];
    const pw = panelEl.clientWidth - 20;
    const ph = panelEl.clientHeight - 60;
    const r = new MazeRenderer(canvas, g);
    r.resize(pw, ph);
    r.draw();

    $(`cmpLabel${i}`).textContent = Algorithms.label(algo);
    State.cmpGrids.push(g);
    State.cmpRenderers.push(r);
  });
}

async function runCompare() {
  if (State.isWorking || !State.grid) return;
  State.isWorking = true;
  State.abortFlag = false;
  setStatus('COMPARING…', 'solving');
  initCompareMode();

  const startTime = performance.now();
  const algosToCompare = [dom.cmpAlgoA.value, dom.cmpAlgoB.value];

  // Run all algorithms concurrently
  const runners = algosToCompare.map((algo, i) => {
    const g = State.cmpGrids[i];
    const start = g.cell(0, 0);
    const end   = g.cell(g.rows-1, g.cols-1);
    const algoFn = Algorithms.get(algo);
    return { gen: algoFn.call(Algorithms, g, start, end, { heuristic: dom.heuristicSelect.value }), i, algo, done: false, nodes: 0, path: 0 };
  });

  while (runners.some(r => !r.done)) {
    if (State.abortFlag) break;

    for (const runner of runners) {
      if (runner.done) continue;
      const { value, done } = runner.gen.next();
      if (done) { runner.done = true; continue; }
      if (value.type === 'explore') runner.nodes = value.nodes;
      if (value.type === 'path')    runner.path++;
    }

    // Throttle redraws
    if (runners[0].nodes % 3 === 0) {
      State.cmpRenderers.forEach(r => r.draw());
      await sleep(speedDelay());
    }
  }

  State.cmpRenderers.forEach(r => r.draw());

  const elapsed = performance.now() - startTime;
  runners.forEach((runner, i) => {
    $(`cmpTime${i}`).textContent = `~${(elapsed / algosToCompare.length).toFixed(0)}ms`;
    $(`cmpNodes${i}`).textContent = runner.nodes;
    $(`cmpPath${i}`).textContent  = runner.path;
    State.analytics.record(runner.algo, runner.nodes, runner.path, elapsed / algosToCompare.length);
  });

  setStatus('DONE ✓', 'done');
  State.isWorking = false;
}

/* ──── TOOLTIP ──── */
function showTooltip(cell, canvasX, canvasY, rect) {
  if (!cell || (cell.g === 0 && cell.h === 0 && cell.f === 0)) {
    dom.tooltip.classList.add('hidden');
    return;
  }
  $('tt_g').textContent = cell.g.toFixed(1);
  $('tt_h').textContent = cell.h.toFixed ? cell.h.toFixed(1) : cell.h;
  $('tt_f').textContent = cell.f.toFixed ? cell.f.toFixed(1) : cell.f;
  dom.tooltip.style.left = (canvasX + 14) + 'px';
  dom.tooltip.style.top  = (canvasY - 10) + 'px';
  dom.tooltip.classList.remove('hidden');
}

/* ──── CANVAS INTERACTION (Wall paint, Drag Start/End) ──── */
function canvasCell(canvas, renderer, e) {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const c = Math.floor(mx / renderer.cs);
  const r = Math.floor(my / renderer.cs);
  return { cell: renderer.grid.cell(r, c), mx, my };
}

function setupCanvasInteraction() {
  const canvas = dom.canvas;

  canvas.addEventListener('mousedown', e => {
    if (State.isWorking) return;
    const {cell} = canvasCell(canvas, State.renderer, e);
    if (!cell) return;

    if (cell === State.startCell) { State.dragTarget = 'start'; return; }
    if (cell === State.endCell)   { State.dragTarget = 'end';   return; }

    // Toggle wall
    const newWall = !cell.isWall;
    cell.isWall = newWall;
    cell.state  = newWall ? 'closed' : 'empty'; // Tint removed walls
    State.wallPainting = newWall;
    State.renderer.draw();
  });

  canvas.addEventListener('mousemove', e => {
    if (State.isWorking) return;
    const {cell, mx, my} = canvasCell(canvas, State.renderer, e);
    if (!cell) return;

    // Tooltip
    showTooltip(cell, mx, my);

    // Drag
    if (e.buttons === 1) {
      if (State.dragTarget) {
        if (cell.isWall || cell === State.startCell || cell === State.endCell) return;
        if (State.dragTarget === 'start') {
          State.startCell.state = 'empty';
          State.startCell = cell;
          cell.state = 'start';
        } else {
          State.endCell.state = 'empty';
          State.endCell = cell;
          cell.state = 'end';
        }
        State.renderer.draw();
        return;
      }

      // Paint walls
      if (State.wallPainting !== null && cell !== State.startCell && cell !== State.endCell) {
        cell.isWall = State.wallPainting;
        cell.state  = State.wallPainting ? 'closed' : 'empty';
        State.renderer.draw();
      }
    }
  });

  canvas.addEventListener('mouseup', () => {
    State.dragTarget   = null;
    State.wallPainting = null;
  });

  canvas.addEventListener('mouseleave', () => {
    dom.tooltip.classList.add('hidden');
    State.dragTarget   = null;
    State.wallPainting = null;
  });
}

/* ──── BOOTSTRAP ──── */
window.onload = () => {
  State.analytics = new AnalyticsUI('analyticsChart');

  fullReset();
  setupCanvasInteraction();

  // Bind controls
  dom.btnGenerate.addEventListener('click', generateMaze);

  dom.btnSolve.addEventListener('click', () => {
    if (State.isCompareMode) runCompare();
    else solveMaze();
  });

  dom.btnStop.addEventListener('click', () => {
    State.abortFlag = true;
    State.pendingStep = true; // Unblock step waits
  });

  dom.btnReset.addEventListener('click', () => {
    State.abortFlag = true;
    State.isWorking = false;
    State.grid.resetPathState();
    placeStartEnd();
    State.renderer.draw();
    updateMetrics(0, 0, 0);
    setStatus('IDLE', 'idle');
  });

  dom.btnStep.addEventListener('click', () => { State.pendingStep = true; });

  dom.btnStepMode.addEventListener('click', () => {
    State.isStepMode = !State.isStepMode;
    dom.btnStepMode.classList.toggle('active', State.isStepMode);
    dom.btnStep.classList.toggle('hidden', !State.isStepMode);
  });

  dom.btnCompare.addEventListener('click', () => {
    State.isCompareMode = !State.isCompareMode;
    dom.btnCompare.classList.toggle('active', State.isCompareMode);
    dom.singleView.classList.toggle('active', !State.isCompareMode);
    dom.singleView.classList.toggle('hidden', State.isCompareMode);
    dom.compareView.classList.toggle('hidden', !State.isCompareMode);
    
    // Toggle settings panel side
    dom.singleSettings.classList.toggle('hidden', State.isCompareMode);
    dom.compareSettings.classList.toggle('hidden', !State.isCompareMode);
    
    updateExplainer();
    if (State.isCompareMode) initCompareMode();
  });

  dom.algoSelect.addEventListener('change', updateExplainer);
  dom.cmpAlgoA.addEventListener('change', () => { if(State.isCompareMode) initCompareMode(); });
  dom.cmpAlgoB.addEventListener('change', () => { if(State.isCompareMode) initCompareMode(); });
  
  dom.difficultySelect.addEventListener('change', () => {
    State.abortFlag = true;
    State.isWorking = false;
    generateMaze();
  });

  dom.speedSlider.addEventListener('input', () => {
    dom.speedLabel.textContent = dom.speedSlider.value + '%';
  });

  window.addEventListener('resize', () => {
    if (State.isCompareMode && State.cmpRenderers.length) {
      const cmpView = dom.compareView;
      const panels = cmpView.querySelectorAll('.cmp-panel');
      State.cmpRenderers.forEach((r, i) => {
        const panelEl = panels[i];
        r.resize(panelEl.clientWidth - 20, panelEl.clientHeight - 60);
        r.draw();
      });
    } else if (State.renderer) {
      const ws = dom.workspace;
      State.renderer.resize(ws.clientWidth - 40, ws.clientHeight - 40);
      State.renderer.draw();
    }
  });
};
