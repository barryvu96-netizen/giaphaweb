/**
 * Gia Phả 2 Bên Nội – Ngoại
 * tree-layout.js — Thuật toán chia tầng theo đời & bố cục cây 2 bên Nội – Ngoại không chồng lấn
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  const NODE_W = 180;
  const NODE_H = 80;
  const COUPLE_GAP = 30;
  const CLUSTER_GAP = 42;
  const GEN_GAP = 148;
  const PADDING = 70;

  function computeLayout(state, options) {
    const opts = options || {};
    const lineageFilter = opts.lineageFilter || 'both';
    const collapsedIds = opts.collapsedIds instanceof Set ? opts.collapsedIds : new Set();

    const members = state.members || [];
    const unions = state.unions || [];
    const parentLinks = state.parentLinks || [];

    if (members.length === 0) {
      return {
        nodes: [],
        edges: [],
        genLabels: [],
        bounds: { x: 0, y: 0, width: 600, height: 300 }
      };
    }

    const memberMap = {};
    const parentsOf = {};
    const childrenOf = {};
    const unionsOf = {};
    const spousesOf = {};

    members.forEach((m) => {
      memberMap[m.id] = m;
      parentsOf[m.id] = [];
      childrenOf[m.id] = [];
      unionsOf[m.id] = [];
      spousesOf[m.id] = [];
    });

    unions.forEach((u) => {
      if (!memberMap[u.partner1Id] || !memberMap[u.partner2Id]) return;
      unionsOf[u.partner1Id].push(u);
      unionsOf[u.partner2Id].push(u);
      spousesOf[u.partner1Id].push({ id: u.partner2Id, union: u });
      spousesOf[u.partner2Id].push({ id: u.partner1Id, union: u });
    });

    parentLinks.forEach((p) => {
      if (!memberMap[p.parentId] || !memberMap[p.childId]) return;
      parentsOf[p.childId].push(p);
      childrenOf[p.parentId].push(p);
    });

    // 1. Gán thế hệ (generation) bằng BFS từ rootPersonId
    const rootId = memberMap[state.settings.rootPersonId]
      ? state.settings.rootPersonId
      : members[0].id;
    const genMap = {};
    const assignComponent = (startId) => {
      const q = [{ id: startId, g: 0 }];
      genMap[startId] = 0;
      while (q.length > 0) {
        const cur = q.shift();
        parentsOf[cur.id].forEach((p) => {
          if (genMap[p.parentId] === undefined) {
            genMap[p.parentId] = cur.g - 1;
            q.push({ id: p.parentId, g: cur.g - 1 });
          }
        });
        childrenOf[cur.id].forEach((c) => {
          if (genMap[c.childId] === undefined) {
            genMap[c.childId] = cur.g + 1;
            q.push({ id: c.childId, g: cur.g + 1 });
          }
        });
        spousesOf[cur.id].forEach((s) => {
          if (genMap[s.id] === undefined) {
            genMap[s.id] = cur.g;
            q.push({ id: s.id, g: cur.g });
          }
        });
      }
    };
    assignComponent(rootId);
    members.forEach((m) => {
      if (genMap[m.id] === undefined) assignComponent(m.id);
    });

    // Chuẩn hóa gen bắt đầu từ 0
    let minGen = Infinity;
    Object.values(genMap).forEach((g) => { if (g < minGen) minGen = g; });
    Object.keys(genMap).forEach((id) => { genMap[id] -= minGen; });

    // 2. Lọc theo Nội / Ngoại
    const visibleSet = new Set();
    if (lineageFilter === 'both') {
      members.forEach((m) => visibleSet.add(m.id));
    } else {
      const target = lineageFilter === 'maternal' ? 'maternal' : 'paternal';
      members.forEach((m) => {
        if (m.lineage === target || m.lineage === 'both') {
          visibleSet.add(m.id);
        }
      });
      // Thêm vợ/chồng trực tiếp của các thành viên đã chọn
      const baseIds = Array.from(visibleSet);
      baseIds.forEach((id) => {
        spousesOf[id].forEach((s) => {
          const sm = memberMap[s.id];
          // Không kéo cả nhánh ông bà của bên đối diện vào
          if (sm && (sm.lineage === 'inlaw' || sm.lineage === target || sm.lineage === 'both')) {
            visibleSet.add(s.id);
          } else if (sm && genMap[sm.id] >= genMap[rootId] - 1) {
            // Vẫn giữ cặp Bố-Mẹ trung tâm để nối liền gia đình gốc
            visibleSet.add(s.id);
          }
        });
      });
    }

    // 3. Ẩn con cháu của các node đang bị thu gọn (collapsedIds)
    const hiddenByCollapse = new Set();
    collapsedIds.forEach((cid) => {
      if (!visibleSet.has(cid)) return;
      const queue = [];
      childrenOf[cid].forEach((c) => queue.push(c.childId));
      while (queue.length > 0) {
        const ch = queue.shift();
        if (hiddenByCollapse.has(ch) || ch === cid) continue;
        // Không ẩn nếu còn cha/mẹ khác nhìn thấy và không bị thu gọn
        hiddenByCollapse.add(ch);
        spousesOf[ch].forEach((s) => {
          if (visibleSet.has(s.id) && parentsOf[s.id].length === 0) {
            hiddenByCollapse.add(s.id);
          }
        });
        childrenOf[ch].forEach((gc) => queue.push(gc.childId));
      }
    });
    hiddenByCollapse.forEach((id) => visibleSet.delete(id));

    // 4. Gom các thành viên cùng gen thành các Cluster (cặp vợ chồng / tái hôn liền nhau)
    const byGen = {};
    let maxGen = 0;
    visibleSet.forEach((id) => {
      const g = genMap[id];
      if (g > maxGen) maxGen = g;
      if (!byGen[g]) byGen[g] = [];
      byGen[g].push(id);
    });

    function getSideScore(id) {
      const m = memberMap[id];
      if (!m) return 0;
      if (m.lineage === 'paternal') return -1;
      if (m.lineage === 'both') return 0;
      if (m.lineage === 'maternal') return 1;
      // inlaw: bám theo bạn đời
      const visibleSpouses = spousesOf[id].filter((s) => visibleSet.has(s.id));
      for (let i = 0; i < visibleSpouses.length; i++) {
        const sm = memberMap[visibleSpouses[i].id];
        if (sm && sm.lineage !== 'inlaw') {
          if (sm.lineage === 'paternal') return -0.95;
          if (sm.lineage === 'maternal') return 0.95;
          if (sm.lineage === 'both') return 0.05;
        }
      }
      return 0;
    }

    function compareMembersInFamily(aId, bId) {
      const a = memberMap[aId];
      const b = memberMap[bId];
      if (a.birthOrder && b.birthOrder && a.birthOrder !== b.birthOrder) {
        return a.birthOrder - b.birthOrder;
      }
      const dCmp = GP.schema.comparePartialDates(a.birthDate, b.birthDate);
      if (dCmp !== null) return dCmp;
      return a.fullName.localeCompare(b.fullName, 'vi');
    }

    const clustersByGen = {};
    const memberCluster = {};

    for (let g = 0; g <= maxGen; g++) {
      const ids = (byGen[g] || []).slice();
      const visited = new Set();
      const clusters = [];

      // Sắp xếp để thành viên có huyết thống đứng làm seed
      ids.sort((a, b) => {
        const sa = getSideScore(a);
        const sb = getSideScore(b);
        if (Math.abs(sa - sb) > 0.2) return sa - sb;
        return compareMembersInFamily(a, b);
      });

      ids.forEach((id) => {
        if (visited.has(id)) return;
        // BFS gom những người nối nhau bằng spouse trong cùng gen
        const comp = [];
        const q = [id];
        visited.add(id);
        while (q.length > 0) {
          const cur = q.shift();
          comp.push(cur);
          spousesOf[cur].forEach((s) => {
            if (visibleSet.has(s.id) && genMap[s.id] === g && !visited.has(s.id)) {
              visited.add(s.id);
              q.push(s.id);
            }
          });
        }

        // Sắp xếp thành viên trong 1 cluster:
        // Bên Nội luôn bên trái, Nội-Ngoại ở giữa, Bên Ngoại luôn bên phải;
        // Nếu cùng nhánh (hoặc inlaw), nam bên trái, nữ bên phải (tái hôn: vợ cũ trước/ngoài)
        comp.sort((aId, bId) => {
          const ma = memberMap[aId];
          const mb = memberMap[bId];
          if (ma.lineage === 'paternal' && mb.lineage === 'maternal') return -1;
          if (ma.lineage === 'maternal' && mb.lineage === 'paternal') return 1;
          if (ma.gender !== mb.gender) {
            return ma.gender === 'male' ? -1 : 1;
          }
          return aId.localeCompare(bId);
        });

        // Xử lý người có 2 vợ/chồng: đưa người chung nằm giữa để 2 đường hôn nhân không cắt chéo
        if (comp.length === 3) {
          const counts = {};
          comp.forEach((x) => {
            counts[x] = spousesOf[x].filter((s) => comp.includes(s.id)).length;
          });
          const hub = comp.find((x) => counts[x] >= 2);
          if (hub) {
            const others = comp.filter((x) => x !== hub);
            comp.length = 0;
            // Sắp xếp vợ/chồng theo thứ tự kết hôn (order)
            others.sort((x, y) => {
              const ux = spousesOf[hub].find((s) => s.id === x);
              const uy = spousesOf[hub].find((s) => s.id === y);
              return ((ux && ux.union.order) || 1) - ((uy && uy.union.order) || 1);
            });
            comp.push(others[0], hub, others[1]);
          }
        }

        const sideScore = comp.reduce((acc, x) => acc + getSideScore(x), 0) / comp.length;
        const primaryId = comp.find((x) => memberMap[x].lineage !== 'inlaw') || comp[0];
        const width = comp.length * NODE_W + (comp.length - 1) * COUPLE_GAP;
        const cluster = {
          id: 'cl_' + g + '_' + clusters.length,
          gen: g,
          memberIds: comp,
          primaryId,
          width,
          x: 0,
          sideScore,
          preferredX: null
        };
        comp.forEach((x) => { memberCluster[x] = cluster; });
        clusters.push(cluster);
      });

      clusters.sort((a, b) => {
        if (Math.abs(a.sideScore - b.sideScore) > 0.15) return a.sideScore - b.sideScore;
        return compareMembersInFamily(a.primaryId, b.primaryId);
      });
      clustersByGen[g] = clusters;
    }

    // 5. Định vị tọa độ X ban đầu và tối ưu Barycenter + Chống chồng lấn
    const posX = {};
    function syncMemberPos(g) {
      (clustersByGen[g] || []).forEach((cl) => {
        cl.memberIds.forEach((mid, idx) => {
          posX[mid] = cl.x + idx * (NODE_W + COUPLE_GAP);
        });
      });
    }

    // Khóa cố định thứ tự trái -> phải của từng đời một lần duy nhất (từ trên xuống dưới)
    // để khi thu gọn / mở rộng bất kỳ nhánh nào, anh em KHÔNG BAO GIỜ bị nhảy thứ tự.
    const clusterOrderIndex = {};
    for (let g = 0; g <= maxGen; g++) {
      const clusters = clustersByGen[g] || [];
      if (g === 0) {
        clusters.sort((a, b) => {
          if (lineageFilter === 'both') {
            const bandA = a.sideScore < -0.25 ? -1 : (a.sideScore > 0.25 ? 1 : 0);
            const bandB = b.sideScore < -0.25 ? -1 : (b.sideScore > 0.25 ? 1 : 0);
            if (bandA !== bandB) return bandA - bandB;
          }
          return compareMembersInFamily(a.primaryId, b.primaryId);
        });
      } else {
        const getParentOrder = (cl) => {
          const parentIdx = [];
          cl.memberIds.forEach((mid) => {
            parentsOf[mid].forEach((p) => {
              if (visibleSet.has(p.parentId) && memberCluster[p.parentId]) {
                const idx = clusterOrderIndex[memberCluster[p.parentId].id];
                if (idx !== undefined) parentIdx.push(idx);
              }
            });
          });
          if (parentIdx.length === 0) return Infinity;
          return parentIdx.reduce((a, b) => a + b, 0) / parentIdx.length;
        };
        clusters.sort((a, b) => {
          if (lineageFilter === 'both') {
            const bandA = a.sideScore < -0.25 ? -1 : (a.sideScore > 0.25 ? 1 : 0);
            const bandB = b.sideScore < -0.25 ? -1 : (b.sideScore > 0.25 ? 1 : 0);
            if (bandA !== bandB) return bandA - bandB;
          }
          const pa = getParentOrder(a);
          const pb = getParentOrder(b);
          if (pa !== pb) return pa - pb;
          return compareMembersInFamily(a.primaryId, b.primaryId);
        });
      }
      clusters.forEach((cl, idx) => {
        clusterOrderIndex[cl.id] = idx;
      });
    }

    function packRow(g, centerAroundZero) {
      const clusters = clustersByGen[g] || [];
      if (clusters.length === 0) return;

      // KHÔNG sắp xếp lại clusters ở đây — giữ nguyên thứ tự chuẩn theo cha mẹ & con thứ mấy!

      // Đặt vị trí mong muốn
      clusters.forEach((cl) => {
        if (cl.preferredX !== null) cl.x = cl.preferredX;
      });

      // Quét trái -> phải chống chồng lấn
      for (let i = 1; i < clusters.length; i++) {
        const prev = clusters[i - 1];
        const cur = clusters[i];
        const minX = prev.x + prev.width + CLUSTER_GAP;
        if (cur.x < minX) cur.x = minX;
      }

      if (centerAroundZero) {
        // Chỉ căn giữa quanh 0 ở bước khởi tạo ban đầu
        const left = clusters[0].x;
        const right = clusters[clusters.length - 1].x + clusters[clusters.length - 1].width;
        const mid = (left + right) / 2;
        clusters.forEach((cl) => { cl.x -= mid; });
      } else {
        // Cân bằng lại từng nhóm va chạm quanh preferredX trung bình để con luôn bám đúng dưới cha mẹ
        let start = 0;
        while (start < clusters.length) {
          let end = start;
          while (end + 1 < clusters.length) {
            const cur = clusters[end];
            const next = clusters[end + 1];
            if (next.x <= cur.x + cur.width + CLUSTER_GAP + 0.5) {
              end++;
            } else {
              break;
            }
          }
          if (end > start) {
            let sumShift = 0;
            for (let k = start; k <= end; k++) {
              const target = clusters[k].preferredX !== null ? clusters[k].preferredX : clusters[k].x;
              sumShift += clusters[k].x - target;
            }
            let pullLeft = sumShift / (end - start + 1);
            if (start > 0 && pullLeft > 0) {
              const prevRight = clusters[start - 1].x + clusters[start - 1].width + CLUSTER_GAP;
              const slackLeft = clusters[start].x - prevRight;
              pullLeft = Math.min(pullLeft, Math.max(0, slackLeft));
            }
            if (pullLeft !== 0) {
              for (let k = start; k <= end; k++) {
                clusters[k].x -= pullLeft;
              }
            }
          }
          start = end + 1;
        }
      }
      syncMemberPos(g);
    }

    // Khởi tạo ban đầu
    for (let g = 0; g <= maxGen; g++) {
      let cursor = 0;
      (clustersByGen[g] || []).forEach((cl) => {
        cl.x = cursor;
        cl.preferredX = cursor;
        cursor += cl.width + CLUSTER_GAP;
      });
      packRow(g, true);
    }

    // Lặp cân bằng trên-xuống & dưới-lên (KHÔNG re-center từng hàng để nhánh thu gọn không kéo lệch nhánh khác)
    for (let iter = 0; iter < 6; iter++) {
      // Top-down: kéo con về dưới cha mẹ
      for (let g = 1; g <= maxGen; g++) {
        (clustersByGen[g] || []).forEach((cl) => {
          const parentCenters = [];
          cl.memberIds.forEach((mid) => {
            parentsOf[mid].forEach((p) => {
              if (visibleSet.has(p.parentId) && posX[p.parentId] !== undefined) {
                parentCenters.push(posX[p.parentId] + NODE_W / 2);
              }
            });
          });
          if (parentCenters.length > 0) {
            const avg = parentCenters.reduce((a, b) => a + b, 0) / parentCenters.length;
            cl.preferredX = avg - cl.width / 2;
          } else {
            cl.preferredX = cl.x;
          }
        });
        packRow(g, false);
      }

      // Bottom-up: kéo cha mẹ về giữa các con
      for (let g = maxGen - 1; g >= 0; g--) {
        (clustersByGen[g] || []).forEach((cl) => {
          const childCenters = [];
          cl.memberIds.forEach((mid) => {
            childrenOf[mid].forEach((c) => {
              if (visibleSet.has(c.childId) && posX[c.childId] !== undefined) {
                childCenters.push(posX[c.childId] + NODE_W / 2);
              }
            });
          });
          if (childCenters.length > 0) {
            const avg = childCenters.reduce((a, b) => a + b, 0) / childCenters.length;
            cl.preferredX = avg - cl.width / 2;
          } else {
            cl.preferredX = cl.x;
          }
        });
        packRow(g, false);
      }
    }

    // 6. Xuất nodes + chuẩn hóa bounds
    let minX = Infinity;
    let maxX = -Infinity;
    visibleSet.forEach((id) => {
      if (posX[id] < minX) minX = posX[id];
      if (posX[id] + NODE_W > maxX) maxX = posX[id] + NODE_W;
    });
    if (!Number.isFinite(minX)) { minX = 0; maxX = NODE_W; }

    const offsetX = PADDING - minX;
    const nodes = [];
    const nodeById = {};

    visibleSet.forEach((id) => {
      const m = memberMap[id];
      const g = genMap[id];
      const x = posX[id] + offsetX;
      const y = PADDING + g * GEN_GAP;
      const hasChildren = childrenOf[id].length > 0;
      const allChildrenHidden = hasChildren && childrenOf[id].every((c) => !visibleSet.has(c.childId));
      const node = {
        id,
        member: m,
        x,
        y,
        width: NODE_W,
        height: NODE_H,
        gen: g,
        hasChildren,
        isCollapsed: collapsedIds.has(id) || allChildrenHidden,
        isRoot: id === rootId
      };
      nodes.push(node);
      nodeById[id] = node;
    });

    // 7. Tạo các đường nối (edges): union & parent-child orthogonal buses
    const edges = [];

    // Union edges
    unions.forEach((u) => {
      const n1 = nodeById[u.partner1Id];
      const n2 = nodeById[u.partner2Id];
      if (!n1 || !n2) return;
      const left = n1.x <= n2.x ? n1 : n2;
      const right = n1.x <= n2.x ? n2 : n1;
      const midY = left.y + left.height / 2;
      edges.push({
        type: 'union',
        id: u.id,
        status: u.status || 'married',
        fromId: left.id,
        toId: right.id,
        points: [
          { x: left.x + left.width, y: midY },
          { x: right.x, y: midY }
        ]
      });
    });

    // Gom nhóm parent-child theo (unionId hoặc cặp vợ/chồng chung hoặc single parentId)
    // Tự phát hiện cặp vợ/chồng khi cả 2 đều là cha/mẹ hiển thị của con dù unionId bị null
    const visibleLinksByChild = {};
    parentLinks.forEach((link) => {
      if (!nodeById[link.parentId] || !nodeById[link.childId]) return;
      if (!visibleLinksByChild[link.childId]) visibleLinksByChild[link.childId] = [];
      visibleLinksByChild[link.childId].push(link);
    });

    const resolvedUnionByChild = {};
    Object.keys(visibleLinksByChild).forEach((childId) => {
      const links = visibleLinksByChild[childId];
      // 1. Ưu tiên unionId tường minh nếu cả 2 vợ/chồng đang hiển thị
      const explicitLink = links.find((l) => {
        if (!l.unionId) return false;
        const u = unions.find((x) => x.id === l.unionId);
        return u && nodeById[u.partner1Id] && nodeById[u.partner2Id];
      });
      if (explicitLink) {
        resolvedUnionByChild[childId] = unions.find((x) => x.id === explicitLink.unionId);
        return;
      }
      // 2. Tự động ghép nếu con có từ 2 cha/mẹ hiển thị trở lên và 2 người đó có union
      if (links.length >= 2) {
        const pidSet = new Set(links.map((l) => l.parentId));
        const matched = unions.filter((u) =>
          pidSet.has(u.partner1Id) && pidSet.has(u.partner2Id) &&
          nodeById[u.partner1Id] && nodeById[u.partner2Id]
        );
        if (matched.length > 0) {
          matched.sort((a, b) => {
            const rank = (s) => (s === 'married' ? 0 : (s === 'widowed' ? 1 : 2));
            return rank(a.status) - rank(b.status);
          });
          resolvedUnionByChild[childId] = matched[0];
        }
      }
    });

    const familyGroups = {};
    parentLinks.forEach((link) => {
      if (!nodeById[link.parentId] || !nodeById[link.childId]) return;
      let key = 'single_' + link.parentId;
      let anchorX = nodeById[link.parentId].x + NODE_W / 2;
      let anchorY = nodeById[link.parentId].y + NODE_H;
      let gen = nodeById[link.parentId].gen;

      const u = resolvedUnionByChild[link.childId];
      if (u && (u.partner1Id === link.parentId || u.partner2Id === link.parentId)) {
        key = 'union_' + u.id;
        const a = nodeById[u.partner1Id];
        const b = nodeById[u.partner2Id];
        const left = a.x <= b.x ? a : b;
        const right = a.x <= b.x ? b : a;
        anchorX = (left.x + left.width + right.x) / 2;
        anchorY = left.y + left.height / 2;
      }

      if (!familyGroups[key]) {
        familyGroups[key] = { key, gen, anchorX, anchorY, parentIds: new Set(), children: {} };
      }
      familyGroups[key].parentIds.add(link.parentId);
      const prevLink = familyGroups[key].children[link.childId];
      if (!prevLink || link.type === 'biological') {
        familyGroups[key].children[link.childId] = { childId: link.childId, linkType: link.type || 'biological' };
      }
    });

    // Phân tầng đường bus ngang giữa các gen để tránh đè lên nhau
    const groupsByGen = {};
    Object.values(familyGroups).forEach((fg) => {
      if (!groupsByGen[fg.gen]) groupsByGen[fg.gen] = [];
      groupsByGen[fg.gen].push(fg);
    });

    Object.keys(groupsByGen).forEach((gKey) => {
      const list = groupsByGen[gKey];
      list.sort((a, b) => a.anchorX - b.anchorX);
      const rowYBase = PADDING + Number(gKey) * GEN_GAP + NODE_H;
      const gap = GEN_GAP - NODE_H;
      list.forEach((fg, idx) => {
        const laneCount = Math.min(list.length, 4);
        const lane = idx % laneCount;
        const busY = rowYBase + 20 + (lane / Math.max(1, laneCount)) * (gap - 34);
        const childList = Object.values(fg.children);

        childList.forEach((ch) => {
          const cn = nodeById[ch.childId];
          const cx = cn.x + cn.width / 2;
          const cy = cn.y;
          edges.push({
            type: 'parent-child',
            linkType: ch.linkType,
            fromIds: Array.from(fg.parentIds),
            toId: ch.childId,
            points: [
              { x: fg.anchorX, y: fg.anchorY },
              { x: fg.anchorX, y: busY },
              { x: cx, y: busY },
              { x: cx, y: cy }
            ]
          });
        });
      });
    });

    const genLabels = [];
    for (let g = 0; g <= maxGen; g++) {
      if (clustersByGen[g] && clustersByGen[g].length > 0) {
        genLabels.push({
          gen: g,
          label: 'Đời ' + (g + 1),
          y: PADDING + g * GEN_GAP + NODE_H / 2
        });
      }
    }

    const totalW = maxX - minX + PADDING * 2;
    const totalH = (maxGen + 1) * GEN_GAP - (GEN_GAP - NODE_H) + PADDING * 2;

    return {
      nodes,
      edges,
      genLabels,
      bounds: { x: 0, y: 0, width: Math.max(600, totalW), height: Math.max(320, totalH) }
    };
  }

  GP.treeLayout = {
    computeLayout,
    NODE_W,
    NODE_H
  };
})(window);
