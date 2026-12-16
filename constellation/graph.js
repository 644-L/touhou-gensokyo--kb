/* Pure graph, search, and pathfinding logic for Touhou Gensokyo Constellation.
 * UMD-compatible: attaches window.ConstellationGraph in browser and exports for Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ConstellationGraph = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function norm(s) {
    return String(s || '').normalize('NFKC').toLowerCase().trim();
  }
  function compact(s) {
    return norm(s).replace(/[\s·・]/g, '');
  }

  function createGraph(data) {
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    const incidents = data.incidents || [];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const adj = new Map(nodes.map((n) => [n.id, []]));

    edges.forEach((e, idx) => {
      if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) return;
      adj.get(e.source).push({ to: e.target, edge: e, idx });
      adj.get(e.target).push({ to: e.source, edge: e, idx });
    });

    // Alias / name resolution map (exact & whitespace-insensitive match)
    const aliasMap = new Map();
    function addAliasKey(raw, targetId) {
      const k1 = norm(raw);
      const k2 = compact(raw);
      if (k1 && !aliasMap.has(k1)) aliasMap.set(k1, targetId);
      if (k2 && !aliasMap.has(k2)) aliasMap.set(k2, targetId);
    }
    for (const n of nodes) {
      addAliasKey(n.id, n.id);
      if (n.short) addAliasKey(n.short, n.id);
      if (n.jp) addAliasKey(n.jp.split('（')[0], n.id);
      if (n.en) addAliasKey(n.en, n.id);
      for (const a of n.aliases || []) addAliasKey(a, n.id);
    }

    function resolveName(input) {
      const q = norm(input);
      const qc = compact(input);
      if (!q) return null;
      if (aliasMap.has(q)) return aliasMap.get(q);
      if (aliasMap.has(qc)) return aliasMap.get(qc);
      // Fallback: unique substring match on full name or alias
      const matches = nodes.filter(
        (n) =>
          compact(n.id).includes(qc) ||
          compact(n.short).includes(qc) ||
          (n.aliases || []).some((a) => compact(a) === qc)
      );
      return matches.length === 1 ? matches[0].id : null;
    }

    function isEdgeAllowed(e, opts) {
      const onlyCanon = !!(opts && opts.onlyCanon);
      const showMatchup = opts && opts.showMatchup !== undefined ? !!opts.showMatchup : true;
      if (e.kind === 'matchup') return showMatchup;
      if (opts && opts.hideEncounters && e.encounter) return false;
      if (onlyCanon && e.level !== 'A') return false;
      return true;
    }

    function shortestPath(startInput, endInput, opts) {
      const startId = resolveName(startInput);
      const endId = resolveName(endInput);
      if (!startId || !endId) return { ok: false, reason: 'not_found', startId, endId };
      if (startId === endId) return { ok: true, nodes: [startId], edgeIndices: [] };

      const queue = [{ id: startId, path: [startId], edges: [] }];
      const visited = new Set([startId]);

      while (queue.length) {
        const cur = queue.shift();
        const neighbors = adj.get(cur.id) || [];
        // Prefer A-level canon edges first when lengths tie
        const sorted = [...neighbors].sort((a, b) => {
          const wa = a.edge.level === 'A' ? 0 : a.edge.kind === 'matchup' ? 1 : 2;
          const wb = b.edge.level === 'A' ? 0 : b.edge.kind === 'matchup' ? 1 : 2;
          return wa - wb;
        });

        for (const nb of sorted) {
          if (!isEdgeAllowed(nb.edge, opts) || visited.has(nb.to)) continue;
          const nextPath = [...cur.path, nb.to];
          const nextEdges = [...cur.edges, nb.idx];
          if (nb.to === endId) {
            return { ok: true, nodes: nextPath, edgeIndices: nextEdges };
          }
          visited.add(nb.to);
          queue.push({ id: nb.to, path: nextPath, edges: nextEdges });
        }
      }
      return { ok: false, reason: 'unreachable', startId, endId };
    }

    function searchCharacters(query, limit) {
      const q = norm(query);
      const qc = compact(query);
      if (!q) return [];
      const cap = limit || 16;
      const scored = [];
      for (const n of nodes) {
        const idC = compact(n.id);
        const shortC = compact(n.short);
        const jpC = compact(n.jp);
        const enC = compact(n.en);
        const aliasCs = (n.aliases || []).map(compact);
        let score = 99;
        if (idC === qc || shortC === qc || aliasCs.includes(qc)) score = 0;
        else if (idC.startsWith(qc) || shortC.startsWith(qc)) score = 1;
        else if (idC.includes(qc) || aliasCs.some((a) => a.includes(qc))) score = 2;
        else if (jpC.includes(qc) || enC.includes(qc)) score = 3;
        else if (norm(n.sectorName).includes(q) || norm(n.race).includes(q)) score = 4;
        else if (norm(n.ability).includes(q) || norm(n.debut).includes(q)) score = 5;

        if (score < 99) scored.push({ node: n, score });
      }
      scored.sort((a, b) => a.score - b.score || b.node.degree - a.node.degree || a.node.id.localeCompare(b.node.id, 'zh-CN'));
      return scored.slice(0, cap).map((x) => x.node);
    }

    function getIncident(id) {
      return incidents.find((i) => i.id === id) || null;
    }

    return {
      nodeMap,
      adj,
      resolveName,
      isEdgeAllowed,
      shortestPath,
      searchCharacters,
      getIncident,
    };
  }

  return { norm, createGraph };
});
