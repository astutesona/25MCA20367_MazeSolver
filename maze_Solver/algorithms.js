/**
 * algorithms.js
 * Generator-based pathfinding algorithms.
 * Each generator yields { type:'explore'|'path', cell, nodes, g, h, f } on each step.
 */

const Algorithms = {

  /** Manhattan distance heuristic */
  manhattan(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
  },

  /** Euclidean distance heuristic */
  euclidean(a, b) {
    return Math.sqrt(Math.pow(a.r - b.r, 2) + Math.pow(a.c - b.c, 2));
  },

  _getHeuristic(name) {
     return name === 'euclidean' ? this.euclidean : this.manhattan;
  },

  /** ── A* SEARCH ── */
  *aStar(grid, start, end, options = {}) {
    const heuristicFn = Algorithms._getHeuristic(options.heuristic);
    start.g = 0;
    start.h = heuristicFn(start, end);
    start.f = start.h;
    start.state = 'open';

    const openSet = [start];
    const closedSet = new Set();
    let nodesExplored = 0;

    while (openSet.length > 0) {
      openSet.sort((a, b) => a.f - b.f);
      const current = openSet.shift();

      if (current === end) {
        let node = current;
        while (node) {
          node.state = 'path';
          yield { type: 'path', cell: node, nodes: nodesExplored, g: node.g, h: node.h, f: node.f };
          node = node.parent;
        }
        return;
      }

      closedSet.add(current);
      current.state = 'closed';
      nodesExplored++;
      yield { type: 'explore', cell: current, nodes: nodesExplored, g: current.g, h: current.h, f: current.f };

      for (const neighbor of grid.passableNeighbors(current)) {
        if (closedSet.has(neighbor)) continue;
        const tentativeG = current.g + 1;
        const inOpen = openSet.includes(neighbor);
        if (!inOpen || tentativeG < neighbor.g) {
          neighbor.parent = current;
          neighbor.g = tentativeG;
          neighbor.h = heuristicFn(neighbor, end);
          neighbor.f = neighbor.g + neighbor.h;
          if (!inOpen) { openSet.push(neighbor); neighbor.state = 'open'; }
        }
      }
    }
  },

  /** ── GREEDY BEST-FIRST SEARCH ── */
  *greedy(grid, start, end, options = {}) {
    const heuristicFn = Algorithms._getHeuristic(options.heuristic);
    start.g = 0;
    start.h = heuristicFn(start, end);
    start.f = start.h; // Greedy only looks at h
    start.state = 'open';

    const openSet = [start];
    const closedSet = new Set();
    let nodesExplored = 0;

    while (openSet.length > 0) {
      openSet.sort((a, b) => a.h - b.h); // Sort strictly by heuristic
      const current = openSet.shift();

      if (current === end) {
        let node = current;
        while (node) {
          node.state = 'path';
          yield { type: 'path', cell: node, nodes: nodesExplored, g: node.g, h: node.h, f: node.f };
          node = node.parent;
        }
        return;
      }

      closedSet.add(current);
      current.state = 'closed';
      nodesExplored++;
      yield { type: 'explore', cell: current, nodes: nodesExplored, g: current.g, h: current.h, f: current.f };

      for (const neighbor of grid.passableNeighbors(current)) {
        if (closedSet.has(neighbor)) continue;
        const inOpen = openSet.includes(neighbor);
        if (!inOpen) {
          neighbor.parent = current;
          neighbor.g = current.g + 1;
          neighbor.h = heuristicFn(neighbor, end);
          neighbor.f = neighbor.h;
          openSet.push(neighbor);
          neighbor.state = 'open';
        }
      }
    }
  },

  /** ── DIJKSTRA ── */
  *dijkstra(grid, start, end) {
    const dist = new Map();
    grid.cells.flat().forEach(c => dist.set(c, Infinity));
    dist.set(start, 0);
    start.g = 0;

    const pq = [start];
    const visited = new Set();
    start.state = 'open';
    let nodesExplored = 0;

    while (pq.length > 0) {
      pq.sort((a, b) => dist.get(a) - dist.get(b));
      const current = pq.shift();
      if (visited.has(current)) continue;
      visited.add(current);
      current.state = 'closed';
      nodesExplored++;
      yield { type: 'explore', cell: current, nodes: nodesExplored, g: dist.get(current), h: 0, f: dist.get(current) };

      if (current === end) {
        let node = current;
        while (node) {
          node.state = 'path';
          yield { type: 'path', cell: node, nodes: nodesExplored, g: dist.get(node) || 0, h: 0, f: dist.get(node) || 0 };
          node = node.parent;
        }
        return;
      }

      for (const n of grid.passableNeighbors(current)) {
        const newDist = dist.get(current) + 1;
        if (newDist < dist.get(n)) {
          dist.set(n, newDist);
          n.parent = current;
          n.g = newDist;
          n.state = 'open';
          pq.push(n);
        }
      }
    }
  },

  /** ── BFS ── */
  *bfs(grid, start, end) {
    const queue = [start];
    const visited = new Set([start]);
    start.state = 'open';
    let nodesExplored = 0;

    while (queue.length > 0) {
      const current = queue.shift();
      current.state = 'closed';
      nodesExplored++;
      yield { type: 'explore', cell: current, nodes: nodesExplored, g: nodesExplored, h: 0, f: nodesExplored };

      if (current === end) {
        let node = current;
        while (node) {
          node.state = 'path';
          yield { type: 'path', cell: node, nodes: nodesExplored, g: node.g || 0, h: 0, f: node.g || 0 };
          node = node.parent;
        }
        return;
      }

      for (const n of grid.passableNeighbors(current)) {
        if (!visited.has(n)) {
          visited.add(n);
          n.parent = current;
          n.g = (current.g || 0) + 1;
          n.state = 'open';
          queue.push(n);
        }
      }
    }
  },

  /** ── DFS ── */
  *dfs(grid, start, end) {
    const stack = [start];
    const visited = new Set([start]);
    start.state = 'open';
    let nodesExplored = 0;

    while (stack.length > 0) {
      const current = stack.pop();
      current.state = 'closed';
      nodesExplored++;
      yield { type: 'explore', cell: current, nodes: nodesExplored, g: nodesExplored, h: 0, f: nodesExplored };

      if (current === end) {
        let node = current;
        while (node) {
          node.state = 'path';
          yield { type: 'path', cell: node, nodes: nodesExplored, g: 0, h: 0, f: 0 };
          node = node.parent;
        }
        return;
      }

      for (const n of grid.passableNeighbors(current)) {
        if (!visited.has(n)) {
          visited.add(n);
          n.parent = current;
          stack.push(n);
          n.state = 'open';
        }
      }
    }
  },

  /** ── BELLMAN-FORD ── */
  *bellmanFord(grid, start, end) {
    // Note: Bellman-Ford on a non-negative unweighted grid is basically breadth exploration
    // but classically edge relaxes V-1 times. To visualize smoothly, we'll do an optimized
    // version yielding on changes.
    const dist = new Map();
    const cells = grid.cells.flat();
    cells.forEach(c => dist.set(c, Infinity));
    dist.set(start, 0);
    start.g = 0;
    start.state = 'open';
    
    let nodesExplored = 0;
    let anyUpdate = true;
    
    // Max V-1 iterations. We stop early if no updates (optimization).
    for (let i = 0; i < cells.length - 1 && anyUpdate; i++) {
      anyUpdate = false;
      for (const u of cells) {
        if (dist.get(u) === Infinity) continue;
        
        for (const v of grid.passableNeighbors(u)) {
          const newDist = dist.get(u) + 1;
          if (newDist < dist.get(v)) {
            dist.set(v, newDist);
            v.parent = u;
            v.g = newDist;
            v.state = 'closed';
            anyUpdate = true;
            nodesExplored++;
            yield { type: 'explore', cell: v, nodes: nodesExplored, g: newDist, h: 0, f: newDist };
            if (v === end) break; // Early exit animation purely for UX
          }
        }
      }
    }
    
    // Trace path
    if (dist.get(end) !== Infinity) {
      let node = end;
      while (node) {
        node.state = 'path';
        yield { type: 'path', cell: node, nodes: nodesExplored, g: dist.get(node), h: 0, f: dist.get(node) };
        node = node.parent;
      }
    }
  },

  /** Get algorithm generator by name */
  get(name) {
    const map = { 
      astar: this.aStar, 
      bfs: this.bfs, 
      dfs: this.dfs, 
      dijkstra: this.dijkstra,
      greedy: this.greedy,
      bellmanFord: this.bellmanFord
    };
    return map[name] || this.aStar;
  },

  /** Human-readable algorithm names */
  label(name) {
    const labels = { 
      astar: 'A*', 
      bfs: 'BFS', 
      dfs: 'DFS', 
      dijkstra: 'Dijkstra',
      greedy: 'Greedy Best-First',
      bellmanFord: 'Bellman-Ford'
    };
    return labels[name] || name.toUpperCase();
  }
};
