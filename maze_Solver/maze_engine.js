/**
 * maze_engine.js
 * Core grid, rendering, wall editing, and maze generation engine.
 * Uses Recursive Backtracking (DFS) for perfect maze creation.
 */

class MazeGrid {
  constructor(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    this.cells = [];
    this._init();
  }

  _init() {
    this.cells = [];
    for (let r = 0; r < this.rows; r++) {
      const row = [];
      for (let c = 0; c < this.cols; c++) {
        row.push({
          r, c,
          walls: [true, true, true, true], // N E S W
          isWall: false,
          state: 'empty', // empty|open|closed|path|start|end
          g: 0, h: 0, f: 0,
          parent: null,
          visited: false,
        });
      }
      this.cells.push(row);
    }
  }

  cell(r, c) {
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return null;
    return this.cells[r][c];
  }

  /** Deep-copy wall and wall-state (not path state) from another grid */
  copyStructureFrom(other) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const src = other.cells[r][c];
        const dst = this.cells[r][c];
        dst.walls = [...src.walls];
        dst.isWall = src.isWall;
      }
    }
  }

  resetPathState() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        if (cell.state !== 'start' && cell.state !== 'end') {
          cell.state = 'empty';
        }
        cell.g = 0; cell.h = 0; cell.f = 0;
        cell.parent = null;
        cell.visited = false;
      }
    }
  }

  wallNeighbors(cell) {
    const {r, c} = cell;
    const dirs = [[-1,0],[0,1],[1,0],[0,-1]];
    return dirs.map(([dr,dc]) => this.cell(r+dr, c+dc)).filter(n => n && !n.visited);
  }

  passableNeighbors(cell) {
    const {r, c, walls} = cell;
    const result = [];
    if (!walls[0] && this.cell(r-1,c)) result.push(this.cell(r-1,c));
    if (!walls[1] && this.cell(r,c+1)) result.push(this.cell(r,c+1));
    if (!walls[2] && this.cell(r+1,c)) result.push(this.cell(r+1,c));
    if (!walls[3] && this.cell(r,c-1)) result.push(this.cell(r,c-1));
    return result.filter(n => !n.isWall);
  }

  removeWallBetween(a, b) {
    const dr = b.r - a.r, dc = b.c - a.c;
    if (dr === -1) { a.walls[0] = false; b.walls[2] = false; }
    else if (dc === 1)  { a.walls[1] = false; b.walls[3] = false; }
    else if (dr === 1)  { a.walls[2] = false; b.walls[0] = false; }
    else if (dc === -1) { a.walls[3] = false; b.walls[1] = false; }
  }
}

class MazeRenderer {
  constructor(canvas, grid) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grid = grid;
    this.cs = 0; // cell size
  }

  attach(grid) { this.grid = grid; }

  resize(maxW, maxH) {
    const {rows, cols} = this.grid;
    this.cs = Math.floor(Math.min(maxW / cols, maxH / rows));
    this.canvas.width = this.cs * cols;
    this.canvas.height = this.cs * rows;
  }

  draw() {
    const {ctx, cs, grid} = this;
    const {rows, cols} = grid;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid.cells[r][c];
        const x = c * cs, y = r * cs;

        // Fill cell
        const fill = this._cellFill(cell.state);
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect(x+1, y+1, cs-1, cs-1);
        }

        // Glow for path
        if (cell.state === 'path') {
          ctx.shadowColor = '#FF7A00';
          ctx.shadowBlur = cs > 6 ? 8 : 4;
          ctx.fillStyle = '#FF7A00';
          ctx.fillRect(x+1, y+1, cs-1, cs-1);
          ctx.shadowBlur = 0;
        }

        // Walls (light gray lines)
        ctx.strokeStyle = '#E5E5E5';
        ctx.lineWidth = 1;
        if (cell.walls[0]) this._line(ctx, x, y, x+cs, y);
        if (cell.walls[1]) this._line(ctx, x+cs, y, x+cs, y+cs);
        if (cell.walls[2]) this._line(ctx, x, y+cs, x+cs, y+cs);
        if (cell.walls[3]) this._line(ctx, x, y, x, y+cs);
      }
    }
  }

  _cellFill(state) {
    switch (state) {
      case 'start':  return '#22c55e';
      case 'end':    return '#7C3AED';
      case 'open':   return 'rgba(255, 122, 0, 0.15)';
      case 'closed': return 'rgba(255, 122, 0, 0.3)';
      case 'path':   return '#FF7A00';
      default:       return null;
    }
  }

  _line(ctx, x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
}

class MazeGenerator {
  
  static _resetVisited(grid) {
    for (let r = 0; r < grid.rows; r++)
      for (let c = 0; c < grid.cols; c++)
        grid.cells[r][c].visited = false;
  }

  /** Recursive Backtracking */
  static *generateBacktrack(grid) {
    grid._init();
    const start = grid.cell(0, 0);
    start.visited = true;
    const stack = [start];

    while (stack.length) {
      const current = stack[stack.length - 1];
      const neighbors = grid.wallNeighbors(current);
      if (neighbors.length) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        next.visited = true;
        grid.removeWallBetween(current, next);
        stack.push(next);
      } else {
        stack.pop();
      }
      yield current;
    }
    this._resetVisited(grid);
  }

  /** Prim's Algorithm */
  static *generatePrim(grid) {
    grid._init();
    const start = grid.cell(0, 0);
    start.visited = true;
    let front = [...grid.wallNeighbors(start).map(n => ({ cell: n, parent: start }))];

    while (front.length > 0) {
      const idx = Math.floor(Math.random() * front.length);
      const { cell, parent } = front.splice(idx, 1)[0];
      
      if (!cell.visited) {
        cell.visited = true;
        grid.removeWallBetween(cell, parent);
        const neighbors = grid.wallNeighbors(cell);
        for (const n of neighbors) {
          if (!n.visited) front.push({ cell: n, parent: cell });
        }
      }
      yield cell;
    }
    this._resetVisited(grid);
  }

  /** Random Wall Carving (messy/open maze) */
  static *generateRandom(grid) {
    grid._init();
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const cell = grid.cell(r, c);
        const neighbors = grid.wallNeighbors(cell);
        if (neighbors.length > 0) {
          // carve 1 to 2 random walls
          const numCarve = 1 + Math.floor(Math.random() * 2);
          for(let i=0; i<numCarve; i++) {
             const next = neighbors[Math.floor(Math.random() * neighbors.length)];
             grid.removeWallBetween(cell, next);
          }
        }
        if (c % 2 === 0) yield cell; // yield occasionally to animate
      }
    }
    this._resetVisited(grid);
  }

  /** Recursive Division */
  static *generateDivision(grid) {
    // 1. Remove all inner walls first
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const cell = grid.cells[r][c];
        cell.walls = [r===0, c===grid.cols-1, r===grid.rows-1, c===0];
      }
    }
    yield grid.cell(0,0);

    // 2. Divide
    function* divide(r, c, h, w) {
      if (w <= 1 || h <= 1) return;
      const horizontal = h > w;
      
      if (horizontal) {
        const splitR = r + 1 + Math.floor(Math.random() * (h - 2));
        const holeC = c + Math.floor(Math.random() * w);
        for (let i = 0; i < w; i++) {
          if (i !== holeC - c) {
            const cellAbove = grid.cell(splitR, c + i);
            const cellBelow = grid.cell(splitR + 1, c + i);
            if(cellAbove) cellAbove.walls[2] = true; // S
            if(cellBelow) cellBelow.walls[0] = true; // N
            yield cellAbove;
          }
        }
        yield* divide(r, c, splitR - r + 1, w);
        yield* divide(splitR + 1, c, r + h - splitR - 1, w);
      } else {
        const splitC = c + 1 + Math.floor(Math.random() * (w - 2));
        const holeR = r + Math.floor(Math.random() * h);
        for (let i = 0; i < h; i++) {
          if (i !== holeR - r) {
            const cellLeft = grid.cell(r + i, splitC);
            const cellRight = grid.cell(r + i, splitC + 1);
            if(cellLeft) cellLeft.walls[1] = true; // E
            if(cellRight) cellRight.walls[3] = true; // W
            yield cellLeft;
          }
        }
        yield* divide(r, c, h, splitC - c + 1);
        yield* divide(r, splitC + 1, h, c + w - splitC - 1);
      }
    }

    yield* divide(0, 0, grid.rows, grid.cols);
    this._resetVisited(grid);
  }

  static getGenerator(type) {
    if (type === 'prim') return this.generatePrim;
    if (type === 'random') return this.generateRandom;
    if (type === 'division') return this.generateDivision;
    return this.generateBacktrack;
  }
}

/** Utility sleep used by animation controllers */
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
