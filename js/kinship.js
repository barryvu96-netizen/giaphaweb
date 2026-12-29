/**
 * Gia Phả 2 Bên Nội – Ngoại
 * kinship.js — Bộ máy tra cứu xưng hô Việt Nam (BFS + LCA + Bắc/Nam + Tùy chỉnh từng vai trò)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  /**
   * Danh mục vai trò chuẩn có thể tùy chỉnh trong Cài đặt
   */
  const KINSHIP_ROLES = [
    // --- Tổ tiên & Bậc trên ---
    { key: 'father', label: 'Cha / Bố / Ba', group: 'Tổ tiên & Bậc trên', south: 'Ba', north: 'Bố', selfSouth: 'con', selfNorth: 'con' },
    { key: 'mother', label: 'Mẹ / Má', group: 'Tổ tiên & Bậc trên', south: 'Má', north: 'Mẹ', selfSouth: 'con', selfNorth: 'con' },
    { key: 'paternal_gf', label: 'Ông nội', group: 'Tổ tiên & Bậc trên', south: 'Ông nội', north: 'Ông nội', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'paternal_gm', label: 'Bà nội', group: 'Tổ tiên & Bậc trên', south: 'Bà nội', north: 'Bà nội', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'maternal_gf', label: 'Ông ngoại', group: 'Tổ tiên & Bậc trên', south: 'Ông ngoại', north: 'Ông ngoại', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'maternal_gm', label: 'Bà ngoại', group: 'Tổ tiên & Bậc trên', south: 'Bà ngoại', north: 'Bà ngoại', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'great_gf_pat', label: 'Cụ ông / Ông cố nội', group: 'Tổ tiên & Bậc trên', south: 'Ông cố nội', north: 'Cụ ông nội', selfSouth: 'chắt', selfNorth: 'chắt' },
    { key: 'great_gm_pat', label: 'Cụ bà / Bà cố nội', group: 'Tổ tiên & Bậc trên', south: 'Bà cố nội', north: 'Cụ bà nội', selfSouth: 'chắt', selfNorth: 'chắt' },
    { key: 'great_gf_mat', label: 'Cụ ông / Ông cố ngoại', group: 'Tổ tiên & Bậc trên', south: 'Ông cố ngoại', north: 'Cụ ông ngoại', selfSouth: 'chắt', selfNorth: 'chắt' },
    { key: 'great_gm_mat', label: 'Cụ bà / Bà cố ngoại', group: 'Tổ tiên & Bậc trên', south: 'Bà cố ngoại', north: 'Cụ bà ngoại', selfSouth: 'chắt', selfNorth: 'chắt' },
    { key: 'great_great_gf', label: 'Kỵ ông / Ông sơ (đời thứ 4)', group: 'Tổ tiên & Bậc trên', south: 'Ông sơ', north: 'Kỵ ông', selfSouth: 'chút', selfNorth: 'chút' },
    { key: 'great_great_gm', label: 'Kỵ bà / Bà sơ (đời thứ 4)', group: 'Tổ tiên & Bậc trên', south: 'Bà sơ', north: 'Kỵ bà', selfSouth: 'chút', selfNorth: 'chút' },
    { key: 'great_uncle_older', label: 'Anh của ông/bà', group: 'Tổ tiên & Bậc trên', south: 'Ông bác', north: 'Ông bác', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'great_uncle_younger_pat', label: 'Em trai của ông nội/bà nội', group: 'Tổ tiên & Bậc trên', south: 'Ông chú', north: 'Ông chú', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'great_aunt_pat', label: 'Chị/Em gái của ông nội', group: 'Tổ tiên & Bậc trên', south: 'Bà cô', north: 'Bà cô', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'great_uncle_mat', label: 'Anh/Em trai của bà/ông ngoại', group: 'Tổ tiên & Bậc trên', south: 'Ông cậu', north: 'Ông cậu', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'great_aunt_mat', label: 'Chị/Em gái của bà/ông ngoại', group: 'Tổ tiên & Bậc trên', south: 'Bà dì', north: 'Bà dì', selfSouth: 'cháu', selfNorth: 'cháu' },

    // --- Cô / Dì / Chú / Bác / Cậu ---
    { key: 'father_older_bro', label: 'Anh trai của bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Bác', north: 'Bác', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_older_bro_wife', label: 'Vợ của anh trai bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Bác gái', north: 'Bác gái', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_younger_bro', label: 'Em trai của bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Chú', north: 'Chú', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_younger_bro_wife', label: 'Vợ của em trai bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Thím', north: 'Thím', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_older_sis', label: 'Chị gái của bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Cô', north: 'Bác', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_older_sis_hus', label: 'Chồng của chị gái bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dượng', north: 'Bác rể', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_younger_sis', label: 'Em gái của bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Cô', north: 'Cô', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'father_younger_sis_hus', label: 'Chồng của em gái bố', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dượng', north: 'Chú', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_older_bro', label: 'Anh trai của mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Cậu', north: 'Bác', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_older_bro_wife', label: 'Vợ của anh trai mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Mợ', north: 'Bác gái', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_younger_bro', label: 'Em trai của mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Cậu', north: 'Cậu', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_younger_bro_wife', label: 'Vợ của em trai mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Mợ', north: 'Mợ', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_older_sis', label: 'Chị gái của mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dì', north: 'Bác', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_older_sis_hus', label: 'Chồng của chị gái mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dượng', north: 'Bác rể', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_younger_sis', label: 'Em gái của mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dì', north: 'Dì', selfSouth: 'cháu', selfNorth: 'cháu' },
    { key: 'mother_younger_sis_hus', label: 'Chồng của em gái mẹ', group: 'Cô / Dì / Chú / Bác / Cậu', south: 'Dượng', north: 'Chú', selfSouth: 'cháu', selfNorth: 'cháu' },

    // --- Anh / Chị / Em ---
    { key: 'older_bro', label: 'Anh trai', group: 'Anh / Chị / Em', south: 'Anh', north: 'Anh', selfSouth: 'em', selfNorth: 'em' },
    { key: 'older_sis', label: 'Chị gái', group: 'Anh / Chị / Em', south: 'Chị', north: 'Chị', selfSouth: 'em', selfNorth: 'em' },
    { key: 'younger_bro', label: 'Em trai', group: 'Anh / Chị / Em', south: 'Em', north: 'Em', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },
    { key: 'younger_sis', label: 'Em gái', group: 'Anh / Chị / Em', south: 'Em', north: 'Em', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },
    { key: 'cousin_older_m', label: 'Anh họ', group: 'Anh / Chị / Em', south: 'Anh họ', north: 'Anh họ', selfSouth: 'em', selfNorth: 'em' },
    { key: 'cousin_older_f', label: 'Chị họ', group: 'Anh / Chị / Em', south: 'Chị họ', north: 'Chị họ', selfSouth: 'em', selfNorth: 'em' },
    { key: 'cousin_younger_m', label: 'Em trai họ', group: 'Anh / Chị / Em', south: 'Em họ', north: 'Em họ', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },
    { key: 'cousin_younger_f', label: 'Em gái họ', group: 'Anh / Chị / Em', south: 'Em họ', north: 'Em họ', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },

    // --- Con / Cháu / Chắt ---
    { key: 'son', label: 'Con trai', group: 'Con / Cháu / Chắt', south: 'Con', north: 'Con', selfSouth: 'ba/má', selfNorth: 'bố/mẹ' },
    { key: 'daughter', label: 'Con gái', group: 'Con / Cháu / Chắt', south: 'Con', north: 'Con', selfSouth: 'ba/má', selfNorth: 'bố/mẹ' },
    { key: 'nephew_niece', label: 'Cháu (con anh/chị/em)', group: 'Con / Cháu / Chắt', south: 'Cháu', north: 'Cháu', selfSouth: 'bác/chú/cô/cậu/dì', selfNorth: 'bác/chú/cô/cậu/dì' },
    { key: 'grandchild', label: 'Cháu nội / Cháu ngoại', group: 'Con / Cháu / Chắt', south: 'Cháu', north: 'Cháu', selfSouth: 'ông/bà', selfNorth: 'ông/bà' },
    { key: 'great_grandchild', label: 'Chắt', group: 'Con / Cháu / Chắt', south: 'Chắt', north: 'Chắt', selfSouth: 'ông/bà cố', selfNorth: 'cụ' },
    { key: 'great_great_grandchild', label: 'Chút', group: 'Con / Cháu / Chắt', south: 'Chút', north: 'Chút', selfSouth: 'ông/bà sơ', selfNorth: 'kỵ' },

    // --- Vợ / Chồng & Dâu / Rể / Thông gia ---
    { key: 'husband', label: 'Chồng', group: 'Vợ / Chồng & Dâu / Rể', south: 'Chồng / Anh', north: 'Chồng / Anh', selfSouth: 'em', selfNorth: 'em' },
    { key: 'wife', label: 'Vợ', group: 'Vợ / Chồng & Dâu / Rể', south: 'Vợ / Em', north: 'Vợ / Em', selfSouth: 'anh', selfNorth: 'anh' },
    { key: 'sister_in_law_older', label: 'Chị dâu', group: 'Vợ / Chồng & Dâu / Rể', south: 'Chị dâu', north: 'Chị dâu', selfSouth: 'em', selfNorth: 'em' },
    { key: 'brother_in_law_older', label: 'Anh rể', group: 'Vợ / Chồng & Dâu / Rể', south: 'Anh rể', north: 'Anh rể', selfSouth: 'em', selfNorth: 'em' },
    { key: 'sister_in_law_younger', label: 'Em dâu', group: 'Vợ / Chồng & Dâu / Rể', south: 'Em dâu', north: 'Em dâu', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },
    { key: 'brother_in_law_younger', label: 'Em rể', group: 'Vợ / Chồng & Dâu / Rể', south: 'Em rể', north: 'Em rể', selfSouth: 'anh/chị', selfNorth: 'anh/chị' },
    { key: 'daughter_in_law', label: 'Con dâu', group: 'Vợ / Chồng & Dâu / Rể', south: 'Con dâu', north: 'Con dâu', selfSouth: 'ba/má', selfNorth: 'bố/mẹ' },
    { key: 'son_in_law', label: 'Con rể', group: 'Vợ / Chồng & Dâu / Rể', south: 'Con rể', north: 'Con rể', selfSouth: 'ba/má', selfNorth: 'bố/mẹ' },
    { key: 'granddaughter_in_law', label: 'Cháu dâu', group: 'Vợ / Chồng & Dâu / Rể', south: 'Cháu dâu', north: 'Cháu dâu', selfSouth: 'ông/bà', selfNorth: 'ông/bà' },
    { key: 'grandson_in_law', label: 'Cháu rể', group: 'Vợ / Chồng & Dâu / Rể', south: 'Cháu rể', north: 'Cháu rể', selfSouth: 'ông/bà', selfNorth: 'ông/bà' },
    { key: 'father_in_law_hus', label: 'Bố chồng / Ba chồng', group: 'Vợ / Chồng & Dâu / Rể', south: 'Ba chồng', north: 'Bố chồng', selfSouth: 'con', selfNorth: 'con' },
    { key: 'mother_in_law_hus', label: 'Mẹ chồng / Má chồng', group: 'Vợ / Chồng & Dâu / Rể', south: 'Má chồng', north: 'Mẹ chồng', selfSouth: 'con', selfNorth: 'con' },
    { key: 'father_in_law_wife', label: 'Bố vợ / Ba vợ', group: 'Vợ / Chồng & Dâu / Rể', south: 'Ba vợ', north: 'Bố vợ', selfSouth: 'con', selfNorth: 'con' },
    { key: 'mother_in_law_wife', label: 'Mẹ vợ / Má vợ', group: 'Vợ / Chồng & Dâu / Rể', south: 'Má vợ', north: 'Mẹ vợ', selfSouth: 'con', selfNorth: 'con' },
    { key: 'inlaw_parent_male', label: 'Thông gia (nam)', group: 'Vợ / Chồng & Dâu / Rể', south: 'Anh/Ông xui', north: 'Ông thông gia', selfSouth: 'tôi', selfNorth: 'tôi' },
    { key: 'inlaw_parent_female', label: 'Thông gia (nữ)', group: 'Vợ / Chồng & Dâu / Rể', south: 'Chị/Bà xui', north: 'Bà thông gia', selfSouth: 'tôi', selfNorth: 'tôi' }
  ];

  const ROLE_MAP = {};
  KINSHIP_ROLES.forEach((r) => {
    ROLE_MAP[r.key] = r;
  });

  function getRoleTerm(roleKey, settings) {
    const s = settings || {};
    const overrides = s.kinshipOverrides || {};
    if (overrides[roleKey] && String(overrides[roleKey]).trim() !== '') {
      return String(overrides[roleKey]).trim();
    }
    const role = ROLE_MAP[roleKey];
    if (!role) return roleKey;
    return s.regionPreset === 'north' ? role.north : role.south;
  }

  function getRoleDefaultTerm(roleKey, regionPreset) {
    const role = ROLE_MAP[roleKey];
    if (!role) return '';
    return regionPreset === 'north' ? role.north : role.south;
  }

  /**
   * Xây dựng danh sách kề cho đồ thị gia phả
   */
  function buildGraph(data) {
    const membersMap = {};
    (data.members || []).forEach((m) => {
      membersMap[m.id] = m;
    });
    const adj = {};
    (data.members || []).forEach((m) => {
      adj[m.id] = [];
    });

    (data.parentLinks || []).forEach((link) => {
      if (!adj[link.parentId] || !adj[link.childId]) return;
      adj[link.childId].push({ to: link.parentId, type: 'parent', linkType: link.type || 'biological' });
      adj[link.parentId].push({ to: link.childId, type: 'child', linkType: link.type || 'biological' });
    });

    (data.unions || []).forEach((u) => {
      if (!adj[u.partner1Id] || !adj[u.partner2Id]) return;
      adj[u.partner1Id].push({ to: u.partner2Id, type: 'spouse', unionStatus: u.status || 'married' });
      adj[u.partner2Id].push({ to: u.partner1Id, type: 'spouse', unionStatus: u.status || 'married' });
    });

    return { membersMap, adj };
  }

  /**
   * Tìm đường huyết thống thuần có Tổ tiên chung gần nhất (LCA) hợp lệ:
   * chỉ cho phép dạng [parent...parent, child...child], tuyệt đối không đi ngược child -> parent qua con cái.
   */
  function findPureBloodLCAPath(adj, startId, endId) {
    if (!adj[startId] || !adj[endId]) return null;
    if (startId === endId) return { nodes: [startId], edges: [] };

    const dist = {};
    const prev = {};
    const visited = new Set();
    // state key = id + '|' + phase (phase 0: đang đi lên hoặc tại LCA; phase 1: đã đi xuống)
    const startKey = startId + '|0';
    const queue = [{ id: startId, phase: 0, key: startKey, cost: 0 }];
    dist[startKey] = 0;

    let bestEndKey = null;
    let bestEndCost = Infinity;

    while (queue.length > 0) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();
      if (visited.has(cur.key)) continue;
      visited.add(cur.key);

      if (cur.id === endId && cur.cost < bestEndCost) {
        bestEndCost = cur.cost;
        bestEndKey = cur.key;
        continue;
      }
      if (cur.cost >= bestEndCost) continue;

      const neighbors = adj[cur.id] || [];
      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        if (edge.type === 'spouse') continue;
        let nextPhase = cur.phase;
        if (edge.type === 'parent') {
          if (cur.phase === 1) continue; // không cho phép đi ngược lên sau khi đã đi xuống
          nextPhase = 0;
        } else if (edge.type === 'child') {
          nextPhase = 1;
        }
        let weight = 10;
        if (edge.linkType === 'adopted') weight += 0.2;
        if (edge.linkType === 'step') weight += 0.5;
        const nextKey = edge.to + '|' + nextPhase;
        const nextCost = cur.cost + weight;
        if (dist[nextKey] === undefined || nextCost < dist[nextKey]) {
          dist[nextKey] = nextCost;
          prev[nextKey] = { fromKey: cur.key, fromId: cur.id, edge };
          queue.push({ id: edge.to, phase: nextPhase, key: nextKey, cost: nextCost });
        }
      }
    }

    if (!bestEndKey) return null;
    const nodes = [endId];
    const edges = [];
    let currKey = bestEndKey;
    while (currKey !== startKey) {
      const step = prev[currKey];
      edges.unshift(step.edge);
      nodes.unshift(step.fromId);
      currKey = step.fromKey;
    }
    return { nodes, edges };
  }

  /**
   * Tìm đường ngắn nhất có đi qua hôn nhân (spouse).
   * Tránh vòng qua con chung giữa 2 vợ chồng bằng cách phạt mạnh bước child -> parent.
   */
  function findShortestPath(adj, startId, endId) {
    if (!adj[startId] || !adj[endId]) return null;
    if (startId === endId) return { nodes: [startId], edges: [] };

    const dist = {};
    const prev = {};
    const visited = new Set();
    const startKey = startId + '|start';
    const queue = [{ id: startId, lastType: 'start', key: startKey, cost: 0 }];
    dist[startKey] = 0;

    let bestEndKey = null;
    let bestEndCost = Infinity;

    while (queue.length > 0) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();
      if (visited.has(cur.key)) continue;
      visited.add(cur.key);

      if (cur.id === endId && cur.cost < bestEndCost) {
        bestEndCost = cur.cost;
        bestEndKey = cur.key;
        continue;
      }
      if (cur.cost >= bestEndCost) continue;

      const neighbors = adj[cur.id] || [];
      for (let i = 0; i < neighbors.length; i++) {
        const edge = neighbors[i];
        let weight = 10;
        if (edge.type === 'spouse') {
          weight = edge.unionStatus === 'divorced' ? 13 : 11;
        }
        // Phạt nặng việc đi xuống con rồi đi ngược lên cha/mẹ khác (thay vì đi qua cạnh spouse)
        if (cur.lastType === 'child' && edge.type === 'parent') {
          weight += 40;
        }
        // Ưu tiên con ruột nhẹ hơn con nuôi/riêng nếu cùng độ dài
        if (edge.linkType === 'adopted') weight += 0.2;
        if (edge.linkType === 'step') weight += 0.5;
        const nextKey = edge.to + '|' + edge.type;
        const nextCost = cur.cost + weight;
        if (dist[nextKey] === undefined || nextCost < dist[nextKey]) {
          dist[nextKey] = nextCost;
          prev[nextKey] = { fromKey: cur.key, fromId: cur.id, edge };
          queue.push({ id: edge.to, lastType: edge.type, key: nextKey, cost: nextCost });
        }
      }
    }

    if (!bestEndKey) return null;
    const nodes = [endId];
    const edges = [];
    let currKey = bestEndKey;
    while (currKey !== startKey) {
      const step = prev[currKey];
      edges.unshift(step.edge);
      nodes.unshift(step.fromId);
      currKey = step.fromKey;
    }
    return { nodes, edges };
  }

  /**
   * Kiểm tra 2 người a, b ai vai vế lớn hơn (< 0: a lớn hơn b, > 0: a nhỏ hơn b, null: chưa rõ)
   */
  function compareSeniority(a, b, mode) {
    if (!a || !b) return null;
    if (mode === 'age') {
      const dCmp = GP.schema.comparePartialDates(a.birthDate, b.birthDate);
      if (dCmp !== null) return dCmp;
      if (a.birthOrder && b.birthOrder && a.birthOrder !== b.birthOrder) return a.birthOrder - b.birthOrder;
      return null;
    }
    // Mặc định: ưu tiên con thứ mấy (birthOrder), sau đó so ngày sinh
    if (a.birthOrder && b.birthOrder && a.birthOrder !== b.birthOrder) {
      return a.birthOrder - b.birthOrder;
    }
    const dCmp = GP.schema.comparePartialDates(a.birthDate, b.birthDate);
    if (dCmp !== null) return dCmp;
    return null;
  }

  function selfPronoun(member, defaultSelf) {
    if (defaultSelf) return defaultSelf;
    return member && member.gender === 'female' ? 'tôi' : 'tôi';
  }

  function makeSingleLabel(maleKey, femaleKey, member, settings) {
    return getRoleTerm(member.gender === 'female' ? femaleKey : maleKey, settings);
  }

  /**
   * Phân loại mối quan hệ huyết thống thuần (chỉ gồm parent/child): up bậc rồi down bậc
   * Lưu ý: đường đi phải có dạng [parent...parent, child...child] để có LCA chuẩn.
   */
  function resolvePureBlood(nodes, edges, membersMap, settings) {
    let up = 0;
    let down = 0;
    let sawDown = false;
    let validLCA = true;
    for (let i = 0; i < edges.length; i++) {
      if (edges[i].type === 'parent') {
        if (sawDown) { validLCA = false; break; }
        up++;
      } else if (edges[i].type === 'child') {
        sawDown = true;
        down++;
      } else {
        validLCA = false;
        break;
      }
    }
    if (!validLCA) return null;

    const A = membersMap[nodes[0]];
    const B = membersMap[nodes[nodes.length - 1]];
    const aIsMale = A.gender !== 'female';
    const bIsMale = B.gender !== 'female';
    const selfFatherMother = settings.regionPreset === 'north'
      ? (aIsMale ? 'bố' : 'mẹ')
      : (aIsMale ? 'ba' : 'má');

    // 1. Trực hệ đi lên: A là con/cháu/chắt/chút của B
    if (up > 0 && down === 0) {
      const sideNode = up >= 2 ? membersMap[nodes[1]] : null;
      const isPat = sideNode ? sideNode.gender !== 'female' : true;
      if (up === 1) {
        const key = bIsMale ? 'father' : 'mother';
        return {
          roleKey: key,
          call: getRoleTerm(key, settings),
          self: 'con'
        };
      }
      if (up === 2) {
        const key = isPat
          ? (bIsMale ? 'paternal_gf' : 'paternal_gm')
          : (bIsMale ? 'maternal_gf' : 'maternal_gm');
        return { roleKey: key, call: getRoleTerm(key, settings), self: 'cháu' };
      }
      if (up === 3) {
        const key = isPat
          ? (bIsMale ? 'great_gf_pat' : 'great_gm_pat')
          : (bIsMale ? 'great_gf_mat' : 'great_gm_mat');
        return { roleKey: key, call: getRoleTerm(key, settings), self: 'chắt' };
      }
      if (up === 4) {
        const key = bIsMale ? 'great_great_gf' : 'great_great_gm';
        return { roleKey: key, call: getRoleTerm(key, settings), self: 'chút' };
      }
      return {
        roleKey: null,
        call: (bIsMale ? 'Tổ tiên (Ông đời +' : 'Tổ tiên (Bà đời +') + up + ')',
        self: 'hậu duệ'
      };
    }

    // 2. Trực hệ đi xuống: B là con/cháu/chắt/chút của A
    if (up === 0 && down > 0) {
      if (down === 1) {
        const key = bIsMale ? 'son' : 'daughter';
        return { roleKey: key, call: getRoleTerm(key, settings), self: selfFatherMother };
      }
      if (down === 2) {
        const key = 'grandchild';
        const self = aIsMale ? 'ông' : 'bà';
        return { roleKey: key, call: getRoleTerm(key, settings), self };
      }
      if (down === 3) {
        const key = 'great_grandchild';
        const self = settings.regionPreset === 'north' ? 'cụ' : (aIsMale ? 'ông cố' : 'bà cố');
        return { roleKey: key, call: getRoleTerm(key, settings), self };
      }
      if (down === 4) {
        const key = 'great_great_grandchild';
        const self = settings.regionPreset === 'north' ? 'kỵ' : (aIsMale ? 'ông sơ' : 'bà sơ');
        return { roleKey: key, call: getRoleTerm(key, settings), self };
      }
      return { roleKey: null, call: 'Hậu duệ (đời -' + down + ')', self: aIsMale ? 'ông' : 'bà' };
    }

    // 3. Anh / Chị / Em ruột (up = 1, down = 1)
    if (up === 1 && down === 1) {
      const cmp = compareSeniority(B, A, 'parent_rank');
      if (cmp !== null && cmp < 0) {
        const key = bIsMale ? 'older_bro' : 'older_sis';
        return { roleKey: key, call: getRoleTerm(key, settings), self: 'em' };
      }
      if (cmp !== null && cmp > 0) {
        const key = bIsMale ? 'younger_bro' : 'younger_sis';
        return { roleKey: key, call: getRoleTerm(key, settings), self: aIsMale ? 'anh' : 'chị' };
      }
      return {
        roleKey: bIsMale ? 'older_bro' : 'younger_bro',
        call: (bIsMale ? 'Anh / Em trai' : 'Chị / Em gái'),
        self: 'em / ' + (aIsMale ? 'anh' : 'chị'),
        uncertain: true
      };
    }

    // 4. Bác / Chú / Cô / Cậu / Dì (up = 2, down = 1)
    if (up === 2 && down === 1) {
      const parentOfA = membersMap[nodes[1]];
      const isPaternal = parentOfA.gender !== 'female';
      const cmp = compareSeniority(B, parentOfA, 'parent_rank');
      const isOlder = cmp !== null ? cmp < 0 : null;

      let key;
      if (isPaternal) {
        if (bIsMale) key = isOlder === true ? 'father_older_bro' : 'father_younger_bro';
        else key = isOlder === true ? 'father_older_sis' : 'father_younger_sis';
      } else {
        if (bIsMale) key = isOlder === true ? 'mother_older_bro' : 'mother_younger_bro';
        else key = isOlder === true ? 'mother_older_sis' : 'mother_younger_sis';
      }

      if (isOlder === null && ((isPaternal && bIsMale) || settings.regionPreset === 'north')) {
        const olderKey = isPaternal
          ? (bIsMale ? 'father_older_bro' : 'father_older_sis')
          : (bIsMale ? 'mother_older_bro' : 'mother_older_sis');
        const youngerKey = isPaternal
          ? (bIsMale ? 'father_younger_bro' : 'father_younger_sis')
          : (bIsMale ? 'mother_younger_bro' : 'mother_younger_sis');
        const t1 = getRoleTerm(olderKey, settings);
        const t2 = getRoleTerm(youngerKey, settings);
        return {
          roleKey: olderKey,
          call: t1 === t2 ? t1 : t1 + ' / ' + t2,
          self: 'cháu',
          uncertain: t1 !== t2
        };
      }

      return { roleKey: key, call: getRoleTerm(key, settings), self: 'cháu' };
    }

    // 5. Cháu (con của anh/chị/em) (up = 1, down = 2)
    if (up === 1 && down === 2) {
      const siblingOfA = membersMap[nodes[2]];
      const isPaternal = A.gender !== 'female';
      const cmp = compareSeniority(A, siblingOfA, 'parent_rank');
      const aIsOlder = cmp !== null ? cmp < 0 : null;
      let self = 'chú/cô/cậu/dì';
      if (siblingOfA.gender !== 'female') {
        if (aIsMale) self = aIsOlder ? 'bác' : 'chú';
        else self = (settings.regionPreset === 'north' && aIsOlder) ? 'bác' : 'cô';
      } else {
        if (aIsMale) self = (settings.regionPreset === 'north' && aIsOlder) ? 'bác' : 'cậu';
        else self = (settings.regionPreset === 'north' && aIsOlder) ? 'bác' : 'dì';
      }
      return { roleKey: 'nephew_niece', call: getRoleTerm('nephew_niece', settings), self: isPaternal ? self : self };
    }

    // 6. Ông bà bàng hệ (up = 3, down = 1)
    if (up === 3 && down === 1) {
      const gpNode = membersMap[nodes[2]]; // ông hoặc bà của A
      const isPatGP = gpNode.gender !== 'female';
      const cmp = compareSeniority(B, gpNode, 'parent_rank');
      const isOlder = cmp !== null ? cmp < 0 : null;
      let key;
      if (isPatGP) {
        if (bIsMale) key = isOlder ? 'great_uncle_older' : 'great_uncle_younger_pat';
        else key = 'great_aunt_pat';
      } else {
        if (bIsMale) key = 'great_uncle_mat';
        else key = 'great_aunt_mat';
      }
      return { roleKey: key, call: getRoleTerm(key, settings), self: 'cháu' };
    }

    // 7. Cháu của ông bà bàng hệ (up = 1, down = 3)
    if (up === 1 && down === 3) {
      return { roleKey: 'grandchild', call: getRoleTerm('grandchild', settings), self: aIsMale ? 'ông' : 'bà' };
    }

    // 8. Anh / Chị / Em họ cùng thế hệ (up === down && up >= 2)
    if (up === down && up >= 2) {
      const cousinRule = settings.cousinRule === 'age' ? 'age' : 'parent_rank';
      let cmp = null;
      if (cousinRule === 'parent_rank') {
        const branchA = membersMap[nodes[up - 1]];
        const branchB = membersMap[nodes[up + 1]];
        cmp = compareSeniority(branchB, branchA, 'parent_rank');
        // Nếu không rõ thứ tự cha mẹ thì thử so tuổi 2 anh chị em họ
        if (cmp === null) cmp = compareSeniority(B, A, 'age');
      } else {
        cmp = compareSeniority(B, A, 'age');
      }
      const sideLabel = up === 2 ? (membersMap[nodes[1]].gender !== 'female' ? ' (nội)' : ' (ngoại)') : ' (họ xa)';
      if (cmp !== null && cmp < 0) {
        const key = bIsMale ? 'cousin_older_m' : 'cousin_older_f';
        return { roleKey: key, call: getRoleTerm(key, settings) + (up > 2 ? sideLabel : ''), self: 'em' };
      }
      if (cmp !== null && cmp > 0) {
        const key = bIsMale ? 'cousin_younger_m' : 'cousin_younger_f';
        return { roleKey: key, call: getRoleTerm(key, settings) + (up > 2 ? sideLabel : ''), self: aIsMale ? 'anh' : 'chị' };
      }
      return {
        roleKey: bIsMale ? 'cousin_older_m' : 'cousin_older_f',
        call: (bIsMale ? 'Anh / Em trai họ' : 'Chị / Em gái họ'),
        self: 'em / ' + (aIsMale ? 'anh' : 'chị'),
        uncertain: true
      };
    }

    // 9. Các trường hợp lệch thế hệ xa hơn (chênh đời)
    const diff = up - down;
    if (diff === 1) {
      return { roleKey: null, call: bIsMale ? 'Bác / Chú / Cậu họ' : 'Cô / Dì / Bác họ', self: 'cháu' };
    }
    if (diff === -1) {
      return { roleKey: 'nephew_niece', call: 'Cháu họ', self: aIsMale ? 'chú/bác/cậu' : 'cô/dì/bác' };
    }
    if (diff === 2) {
      return { roleKey: null, call: bIsMale ? 'Ông họ' : 'Bà họ', self: 'cháu' };
    }
    if (diff === -2) {
      return { roleKey: 'grandchild', call: 'Cháu họ (đời -2)', self: aIsMale ? 'ông' : 'bà' };
    }
    return {
      roleKey: null,
      call: diff > 0 ? 'Bậc trên (họ hàng)' : 'Con cháu (họ hàng)',
      self: 'tôi'
    };
  }

  /**
   * Ánh xạ vai trò huyết thống của X -> sang vợ/chồng của X
   */
  const SPOUSE_OF_ROLE_MAP = {
    father_older_bro: 'father_older_bro_wife',
    father_younger_bro: 'father_younger_bro_wife',
    father_older_sis: 'father_older_sis_hus',
    father_younger_sis: 'father_younger_sis_hus',
    mother_older_bro: 'mother_older_bro_wife',
    mother_younger_bro: 'mother_younger_bro_wife',
    mother_older_sis: 'mother_older_sis_hus',
    mother_younger_sis: 'mother_younger_sis_hus',
    older_bro: 'sister_in_law_older',
    older_sis: 'brother_in_law_older',
    younger_bro: 'sister_in_law_younger',
    younger_sis: 'brother_in_law_younger',
    son: 'daughter_in_law',
    daughter: 'son_in_law',
    cousin_older_m: 'sister_in_law_older',
    cousin_older_f: 'brother_in_law_older',
    cousin_younger_m: 'sister_in_law_younger',
    cousin_younger_f: 'brother_in_law_younger'
  };

  function resolveOneWay(nodes, edges, membersMap, settings) {
    const A = membersMap[nodes[0]];
    const B = membersMap[nodes[nodes.length - 1]];
    const bIsMale = B.gender !== 'female';
    const spouseIndices = [];
    for (let i = 0; i < edges.length; i++) {
      if (edges[i].type === 'spouse') spouseIndices.push(i);
    }

    // Trường hợp A: Thuần huyết thống
    if (spouseIndices.length === 0) {
      return resolvePureBlood(nodes, edges, membersMap, settings);
    }

    // Trường hợp B: Trực tiếp là Vợ / Chồng
    if (edges.length === 1 && edges[0].type === 'spouse') {
      const key = bIsMale ? 'husband' : 'wife';
      const isDivorced = edges[0].unionStatus === 'divorced';
      return {
        roleKey: key,
        call: getRoleTerm(key, settings) + (isDivorced ? ' (đã ly hôn)' : ''),
        self: bIsMale ? 'em' : 'anh'
      };
    }

    // Trường hợp C: B là vợ/chồng của người thân X (cạnh spouse nằm ở cuối)
    if (spouseIndices.length === 1 && spouseIndices[0] === edges.length - 1) {
      const rel = resolvePureBlood(nodes.slice(0, -1), edges.slice(0, -1), membersMap, settings);
      if (rel) {
        let mappedKey = SPOUSE_OF_ROLE_MAP[rel.roleKey];
        if (!mappedKey && rel.roleKey === 'grandchild') {
          mappedKey = bIsMale ? 'grandson_in_law' : 'granddaughter_in_law';
        }
        if (mappedKey) {
          return {
            roleKey: mappedKey,
            call: getRoleTerm(mappedKey, settings),
            self: rel.self
          };
        }
        // Trường hợp ông bà / cháu bàng hệ
        if (rel.roleKey === 'great_uncle_older' || rel.roleKey === 'great_uncle_younger_pat' || rel.roleKey === 'great_uncle_mat') {
          return { roleKey: null, call: 'Bà ' + rel.call.replace(/^Ông\s+/i, ''), self: 'cháu' };
        }
        if (rel.roleKey === 'great_aunt_pat' || rel.roleKey === 'great_aunt_mat') {
          return { roleKey: null, call: 'Ông dượng (chồng ' + rel.call + ')', self: 'cháu' };
        }
        return { roleKey: null, call: (bIsMale ? 'Chồng của ' : 'Vợ của ') + rel.call, self: rel.self };
      }
    }

    // Trường hợp D: A kết hôn vào nhà B (cạnh spouse nằm ở đầu)
    if (spouseIndices.length === 1 && spouseIndices[0] === 0) {
      const spouseA = membersMap[nodes[1]];
      const spouseIsMale = spouseA.gender !== 'female';
      const rel = resolvePureBlood(nodes.slice(1), edges.slice(1), membersMap, settings);
      if (rel) {
        if (rel.roleKey === 'father') {
          const key = spouseIsMale ? 'father_in_law_hus' : 'father_in_law_wife';
          return { roleKey: key, call: getRoleTerm(key, settings), self: 'con' };
        }
        if (rel.roleKey === 'mother') {
          const key = spouseIsMale ? 'mother_in_law_hus' : 'mother_in_law_wife';
          return { roleKey: key, call: getRoleTerm(key, settings), self: 'con' };
        }
        if (rel.roleKey === 'nephew_niece') {
          const revEdges = edges.slice(1).reverse().map((e) => (e.type === 'parent' ? { ...e, type: 'child' } : (e.type === 'child' ? { ...e, type: 'parent' } : e)));
          const revNodes = nodes.slice(1).reverse();
          const bToSpouse = resolvePureBlood(revNodes, revEdges, membersMap, settings);
          const mappedSelfKey = bToSpouse && bToSpouse.roleKey ? SPOUSE_OF_ROLE_MAP[bToSpouse.roleKey] : null;
          const selfTerm = mappedSelfKey
            ? getRoleTerm(mappedSelfKey, settings).toLowerCase()
            : (A.gender === 'female' ? 'mợ / thím / bác gái' : 'dượng / chú / bác');
          return {
            roleKey: 'nephew_niece',
            call: getRoleTerm('nephew_niece', settings),
            self: selfTerm
          };
        }
        if (rel.roleKey === 'grandchild') {
          return {
            roleKey: 'grandchild',
            call: getRoleTerm('grandchild', settings),
            self: A.gender === 'female' ? 'bà' : 'ông'
          };
        }
        const suffix = spouseIsMale ? ' chồng' : ' vợ';
        return {
          roleKey: rel.roleKey,
          call: rel.call + suffix,
          self: rel.self
        };
      }
    }

    // Trường hợp E: Thông gia (A -> con -> vợ/chồng của con -> bố/mẹ của vợ/chồng)
    if (
      edges.length === 3 &&
      edges[0].type === 'child' &&
      edges[1].type === 'spouse' &&
      edges[2].type === 'parent'
    ) {
      const key = bIsMale ? 'inlaw_parent_male' : 'inlaw_parent_female';
      return { roleKey: key, call: getRoleTerm(key, settings), self: 'tôi' };
    }

    // Trường hợp F: Chị em dâu / Anh em rể / Đồng hao (A -> spouse -> parent -> child -> spouse)
    if (spouseIndices.length === 2 && spouseIndices[0] === 0 && spouseIndices[1] === edges.length - 1) {
      const rel = resolvePureBlood(nodes.slice(1, -1), edges.slice(1, -1), membersMap, settings);
      if (rel && (rel.roleKey === 'older_bro' || rel.roleKey === 'older_sis' || rel.roleKey === 'younger_bro' || rel.roleKey === 'younger_sis')) {
        const isOlder = rel.roleKey === 'older_bro' || rel.roleKey === 'older_sis';
        const call = isOlder ? (bIsMale ? 'Anh' : 'Chị') : 'Em';
        const self = isOlder ? 'em' : (A.gender === 'female' ? 'chị' : 'anh');
        return { roleKey: null, call: call + (bIsMale ? ' (đồng hao/rể)' : ' (dâu)'), self };
      }
      if (rel) {
        return { roleKey: null, call: rel.call + ' (bên vợ/chồng)', self: rel.self };
      }
    }

    // Fallback: mô tả chuỗi ngắn gọn
    const hasDivorced = edges.some((e) => e.unionStatus === 'divorced');
    return {
      roleKey: null,
      call: 'Họ hàng / Thông gia' + (hasDivorced ? ' (qua hôn nhân cũ)' : ''),
      self: 'tôi'
    };
  }

  function buildExplanationSteps(nodes, edges, membersMap) {
    const steps = [];
    for (let i = 0; i < edges.length; i++) {
      const from = membersMap[nodes[i]];
      const to = membersMap[nodes[i + 1]];
      const e = edges[i];
      let relText = '';
      if (e.type === 'parent') {
        relText = to.gender === 'female' ? 'Mẹ của' : 'Cha/Bố của';
        if (e.linkType === 'adopted') relText += ' (nhận nuôi)';
        if (e.linkType === 'step') relText += ' (cha/mẹ kế)';
      } else if (e.type === 'child') {
        relText = to.gender === 'female' ? 'Con gái của' : 'Con trai của';
        if (e.linkType === 'adopted') relText = 'Con nuôi của';
        if (e.linkType === 'step') relText = 'Con riêng của';
      } else if (e.type === 'spouse') {
        relText = to.gender === 'female' ? 'Vợ của' : 'Chồng của';
        if (e.unionStatus === 'divorced') relText += ' (đã ly hôn)';
      }
      steps.push(to.fullName + ' là ' + relText + ' ' + from.fullName);
    }
    return steps;
  }

  /**
   * Tính toán xưng hô 2 chiều giữa Person A và Person B
   */
  function calculateKinship(personAId, personBId, data) {
    const settings = (data && data.settings) || {};
    const { membersMap, adj } = buildGraph(data || { members: [], unions: [], parentLinks: [] });
    const A = membersMap[personAId];
    const B = membersMap[personBId];

    if (!A || !B) {
      return { found: false, reason: 'Vui lòng chọn đầy đủ 2 thành viên.' };
    }
    if (personAId === personBId) {
      return {
        found: true,
        isSelf: true,
        personA: A,
        personB: B,
        aCallsB: 'Chính mình',
        aSelf: 'tôi',
        bCallsA: 'Chính mình',
        bSelf: 'tôi',
        explanationSteps: ['Hai người được chọn là cùng một nhân vật.'],
        pathNodeIds: [personAId],
        notes: []
      };
    }

    // Ưu tiên đường huyết thống trực tiếp có LCA hợp lệ trước (không đi qua con chung)
    let path = findPureBloodLCAPath(adj, personAId, personBId);
    if (!path) {
      path = findShortestPath(adj, personAId, personBId);
    }

    if (!path) {
      return {
        found: false,
        personA: A,
        personB: B,
        reason: 'Chưa có đường nối quan hệ giữa ' + A.fullName + ' và ' + B.fullName + ' trong cây gia phả.',
        pathNodeIds: []
      };
    }

    // Tính chiều ngược lại từ chính đường đi đảo ngược để luôn nhất quán
    const revNodes = path.nodes.slice().reverse();
    const revEdges = path.edges.slice().reverse().map((e) => {
      if (e.type === 'parent') return { ...e, type: 'child' };
      if (e.type === 'child') return { ...e, type: 'parent' };
      return { ...e };
    });

    const aToB = resolveOneWay(path.nodes, path.edges, membersMap, settings) || { call: 'Họ hàng', self: 'tôi', roleKey: null };
    const bToA = resolveOneWay(revNodes, revEdges, membersMap, settings) || { call: 'Họ hàng', self: 'tôi', roleKey: null };

    const notes = [];
    if (path.edges.some((e) => e.linkType === 'adopted')) {
      notes.push('Đường quan hệ có liên quan đến con nuôi.');
    }
    if (path.edges.some((e) => e.unionStatus === 'divorced')) {
      notes.push('Đường quan hệ đi qua một cuộc hôn nhân đã ly hôn.');
    }
    if (aToB.uncertain || bToA.uncertain) {
      notes.push('Chưa đủ thông tin thứ tự con hoặc năm sinh để phân biệt vai anh/chị/em chính xác.');
    }

    return {
      found: true,
      personA: A,
      personB: B,
      aCallsB: aToB.call,
      aSelf: selfPronoun(A, aToB.self),
      bCallsA: bToA.call,
      bSelf: selfPronoun(B, bToA.self),
      roleKeyAtoB: aToB.roleKey || null,
      roleKeyBtoA: bToA.roleKey || null,
      explanationSteps: buildExplanationSteps(path.nodes, path.edges, membersMap),
      pathNodeIds: path.nodes,
      notes
    };
  }

  GP.kinship = {
    KINSHIP_ROLES,
    ROLE_MAP,
    getRoleTerm,
    getRoleDefaultTerm,
    calculateKinship,
    buildGraph
  };
})(window);
