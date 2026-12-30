/**
 * Gia Phả 2 Bên Nội – Ngoại
 * app.js — Điều phối toàn bộ trạng thái, sự kiện giao diện, modal, tìm kiếm & chế độ Chỉ xem
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});
  const S = GP.schema;

  // ================= STATE =================
  let state = null;
  let currentTab = 'tree';
  let treeLineageFilter = 'both';
  let treeViewMode = 'horizontal'; // 'svg' | 'horizontal' | 'list'
  let focusBranchId = null;
  const isSvgTreeMode = () => treeViewMode === 'svg' || treeViewMode === 'horizontal';
  let listGenFilter = 'all';
  let annivLineageFilter = 'both';
  let collapsedIds = new Set();
  let selectedMemberId = null;
  let kinshipPickMode = false;
  let kinshipPickAId = null;
  let highlightPathIds = [];
  let pendingAvatarDataUrl = '';
  let pendingRelationCreateNew = null; // { sourceId, kind, unionStatus, unionOrder, linkType, unionId }
  let urlLocked = false;
  let cloudMode = false;
  let cloudIsAdmin = false;
  let cloudHasDoc = false;
  let cloudStatusText = '';
  let cloudSaveTimer = null;
  let isApplyingCloudUpdate = false;
  let renderer = null;
  let lastLayout = null;

  // ================= HELPERS =================
  function $(id) {
    return document.getElementById(id);
  }

  function getMember(id) {
    return state.members.find((m) => m.id === id) || null;
  }

  function isViewOnly() {
    if (cloudMode) return !cloudIsAdmin;
    return urlLocked || Boolean(state && state.settings && state.settings.viewOnly);
  }

  function showToast(msg, type) {
    const container = $('toast-container');
    if (!container) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type ? ' is-' + type : '');
    t.textContent = msg;
    container.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 220);
    }, 3200);
  }

  function persist() {
    const res = GP.storage.saveState(state);
    if (!res.ok) showToast(res.error, 'error');

    if (cloudMode && cloudIsAdmin && !isApplyingCloudUpdate) {
      cloudStatusText = 'Đang lưu Cloud...';
      updateHeaderAndLock();
      if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
      cloudSaveTimer = setTimeout(async () => {
        const cRes = await GP.cloud.saveToCloud(state);
        if (cRes.ok) {
          cloudHasDoc = true;
          cloudStatusText = 'Đã đồng bộ Cloud';
        } else {
          cloudStatusText = 'Lỗi lưu Cloud';
          showToast(cRes.error, 'error');
        }
        updateHeaderAndLock();
      }, 400);
    }
  }

  function openModal(id) {
    const el = $(id);
    if (el) el.classList.add('open');
  }

  function resetMobileScroll() {
    if (global.innerWidth <= 768) {
      global.scrollTo(0, 0);
      setTimeout(() => global.scrollTo(0, 0), 80);
    }
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.remove('open');
    if (currentTab === 'tree') resetMobileScroll();
  }

  function renderAvatarHtml(member, cls) {
    const c = cls || 'avatar-sm';
    if (member && member.avatar) {
      return '<img class="' + c + '" src="' + S.escapeHtml(member.avatar) + '" alt="' + S.escapeHtml(member.fullName) + '">';
    }
    const bg = member && member.gender === 'female' ? '#F3DFDA' : '#DCE6E1';
    const fg = member && member.gender === 'female' ? '#8E3B3B' : '#2E594A';
    return '<div class="' + c + '" style="background:' + bg + ';color:' + fg + '">' + S.escapeHtml(S.getInitials(member ? member.fullName : '?')) + '</div>';
  }

  function lineageBadgeHtml(lineage) {
    const cls = 'badge badge-' + (lineage || 'paternal');
    return '<span class="' + cls + '">' + S.escapeHtml(S.LINEAGE_LABELS[lineage] || '') + '</span>';
  }

  function updateHeaderAndLock() {
    $('brand-family-name').textContent = state.settings.familyName || 'Gia Phả Nội – Ngoại';
    const metaParts = [state.members.length + ' thành viên'];
    if (cloudMode && cloudStatusText) {
      metaParts.push(cloudStatusText);
    } else {
      metaParts.push('Giỗ Dương lịch');
    }
    $('brand-meta').textContent = metaParts.join(' • ');
    document.title = state.settings.familyName || 'Gia Phả Nội – Ngoại';

    const locked = isViewOnly();
    document.body.classList.toggle('is-view-only', locked);
    const lockBtn = $('btn-toggle-lock');
    const authBtn = $('btn-cloud-auth');
    const banner = $('view-only-banner');

    if (cloudMode) {
      lockBtn.style.display = 'none';
      if (authBtn) {
        authBtn.style.display = 'inline-flex';
        authBtn.classList.toggle('is-locked', !cloudIsAdmin);
        const isMobileNarrow = global.innerWidth <= 768;
        $('cloud-auth-label').textContent = cloudIsAdmin
          ? (isMobileNarrow ? '✓ QT' : '✓ Quản trị • Đăng xuất')
          : (isMobileNarrow ? '🔒' : '🔒 Khóa / QT');
        authBtn.title = cloudIsAdmin
          ? 'Đang đăng nhập Quản trị viên — bấm để đăng xuất'
          : 'Khóa lại hoặc đăng nhập Quản trị viên';
      }
      if (banner) {
        banner.innerHTML = 'Chế độ <strong>Chỉ xem</strong> — Chỉ quản trị viên đăng nhập mới được chỉnh sửa.';
      }
    } else {
      lockBtn.style.display = 'inline-flex';
      if (authBtn) authBtn.style.display = 'none';
      lockBtn.classList.toggle('is-locked', locked);
      const isMobileNarrow = global.innerWidth <= 768;
      $('lock-label').textContent = locked
        ? (isMobileNarrow ? '🔒' : '🔒 Chỉ xem')
        : (isMobileNarrow ? '✎' : '✎ Chỉnh sửa');
      lockBtn.title = urlLocked
        ? 'Đường dẫn này được khóa ở chế độ Chỉ xem (?mode=view)'
        : (locked ? 'Bấm để mở khóa chỉnh sửa' : 'Bấm để khóa chế độ Chỉ xem');
      if (banner) {
        banner.innerHTML = 'Đang ở chế độ <strong>Chỉ xem</strong> — mọi thao tác thêm, sửa, xóa đã được khóa để tránh bấm nhầm.';
      }
    }
  }

  // ================= TABS =================
  function switchTab(tabName) {
    currentTab = tabName;
    document.querySelectorAll('.nav-tab, .mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === 'tab-' + tabName);
    });
    const sw = $('search-wrap');
    if (sw) sw.classList.remove('is-mobile-open');
    global.scrollTo(0, 0);

    if (tabName === 'tree') {
      renderTree(false);
    } else if (tabName === 'anniversaries') {
      renderAnniversaries();
    } else if (tabName === 'kinship') {
      renderKinshipSelectors();
      renderKinshipResult();
    } else if (tabName === 'stats') {
      renderStats();
    }
  }

  // ================= TREE =================
  function renderTree(shouldFit) {
    if (focusBranchId && !getMember(focusBranchId)) {
      focusBranchId = null;
    }

    lastLayout = GP.treeLayout.computeLayout(state, {
      lineageFilter: treeLineageFilter,
      orientation: treeViewMode === 'horizontal' ? 'horizontal' : 'vertical',
      focusBranchId,
      collapsedIds: treeViewMode === 'list' ? new Set() : collapsedIds
    });

    const focusBanner = $('focus-branch-banner');
    const focusText = $('focus-branch-text');
    if (focusBanner && focusText) {
      if (focusBranchId) {
        const fm = getMember(focusBranchId);
        focusText.textContent = 'Đang lọc nhánh: ' + (fm ? fm.fullName : '') + ' (' + lastLayout.nodes.length + ' người)';
        focusBanner.classList.add('open');
      } else {
        focusBanner.classList.remove('open');
      }
    }

    const svgEl = $('tree-svg');
    const listEl = $('tree-list-view');
    const legendEl = $('tree-legend');
    const zoomEl = $('zoom-controls');

    if (treeViewMode === 'list') {
      svgEl.style.display = 'none';
      if (legendEl) legendEl.style.display = 'none';
      if (zoomEl) zoomEl.style.display = 'none';
      listEl.style.display = 'block';
      renderTreeListView();
      return;
    }

    svgEl.style.display = 'block';
    listEl.style.display = 'none';
    if (legendEl) legendEl.style.display = '';
    if (zoomEl) zoomEl.style.display = '';

    renderer.render(lastLayout, {
      selectedId: selectedMemberId,
      kinshipPickAId,
      highlightIds: highlightPathIds
    });
    if (shouldFit) {
      requestAnimationFrame(() => {
        if (global.innerWidth <= 768 && state.settings.rootPersonId) {
          renderer.focusMember(state.settings.rootPersonId, 0.78);
        } else {
          renderer.fitToScreen();
        }
      });
    }
  }

  function renderTreeListView() {
    const listEl = $('tree-list-view');
    if (!listEl || !lastLayout) return;

    const fullLayout = GP.treeLayout.computeLayout(state, {
      lineageFilter: treeLineageFilter,
      focusBranchId,
      collapsedIds: new Set()
    });
    const nodeMap = {};
    const byGen = {};
    fullLayout.nodes.forEach((n) => {
      nodeMap[n.id] = n;
      if (!byGen[n.gen]) byGen[n.gen] = [];
      byGen[n.gen].push(n);
    });

    const gens = fullLayout.genLabels.map((gl) => gl.gen);
    if (listGenFilter !== 'all' && !gens.includes(Number(listGenFilter))) {
      listGenFilter = 'all';
    }

    const pillsHtml = '<div class="gen-pills">' +
      '<button class="gen-pill' + (listGenFilter === 'all' ? ' active' : '') + '" data-gen-pill="all">Tất cả (' + fullLayout.nodes.length + ')</button>' +
      fullLayout.genLabels.map((gl) => {
        const count = (byGen[gl.gen] || []).length;
        return '<button class="gen-pill' + (String(listGenFilter) === String(gl.gen) ? ' active' : '') + '" data-gen-pill="' + gl.gen + '">' +
          gl.label + ' (' + count + ')</button>';
      }).join('') +
      '</div>';

    const visibleGens = listGenFilter === 'all' ? gens : [Number(listGenFilter)];
    let bodyHtml = '';

    visibleGens.forEach((g) => {
      const nodesInGen = (byGen[g] || []).slice().sort((a, b) => a.x - b.x);
      if (nodesInGen.length === 0) return;
      bodyHtml += '<div class="list-gen-heading"><span>Đời ' + (g + 1) + '</span><span style="font-size:12px;color:var(--text-soft);font-family:inherit">' + nodesInGen.length + ' người</span></div>';

      const shownInHead = new Set();
      nodesInGen.forEach((n) => {
        if (shownInHead.has(n.id)) return;
        const m = n.member;
        // Tìm vợ/chồng cùng thế hệ để gom chung 1 thẻ gia đình
        const spouseIds = [];
        state.unions.forEach((u) => {
          if (u.partner1Id === m.id && nodeMap[u.partner2Id] && nodeMap[u.partner2Id].gen === g) {
            spouseIds.push({ id: u.partner2Id, status: u.status });
          } else if (u.partner2Id === m.id && nodeMap[u.partner1Id] && nodeMap[u.partner1Id].gen === g) {
            spouseIds.push({ id: u.partner1Id, status: u.status });
          }
        });
        // Nếu người này là inlaw và có bạn đời huyết thống chưa vẽ, nhường cho bạn đời huyết thống làm đầu thẻ
        if (m.lineage === 'inlaw' && spouseIds.some((sp) => nodeMap[sp.id].member.lineage !== 'inlaw' && !shownInHead.has(sp.id))) {
          return;
        }
        shownInHead.add(m.id);
        spouseIds.forEach((sp) => shownInHead.add(sp.id));

        const parentGroup = [m.id, ...spouseIds.map((sp) => sp.id)];
        const childIdSet = new Set();
        state.parentLinks.forEach((p) => {
          if (parentGroup.includes(p.parentId) && nodeMap[p.childId]) childIdSet.add(p.childId);
        });
        const children = Array.from(childIdSet)
          .map((cid) => nodeMap[cid].member)
          .sort((a, b) => (a.birthOrder || 99) - (b.birthOrder || 99) || a.fullName.localeCompare(b.fullName, 'vi'));

        const memberRowHtml = (mem, extraTag) => {
          const life = S.formatLifespan(mem);
          return '<div class="family-member-row" data-list-member="' + mem.id + '">' +
            renderAvatarHtml(mem, 'avatar-sm') +
            '<div class="family-member-info">' +
            '<div class="family-member-name">' + (mem.isDeceased ? '✦ ' : '') + S.escapeHtml(mem.fullName) + (mem.nickname ? ' <span style="font-weight:500;color:var(--text-soft)">(' + S.escapeHtml(mem.nickname) + ')</span>' : '') + '</div>' +
            '<div class="family-member-meta">' + lineageBadgeHtml(mem.lineage) +
            (extraTag ? '<span>' + S.escapeHtml(extraTag) + '</span>' : '') +
            (life ? '<span>' + S.escapeHtml(life) + '</span>' : '') +
            '</div></div>' +
            '<span style="color:var(--text-soft);font-size:16px">›</span></div>';
        };

        bodyHtml += '<div class="family-list-card"><div class="family-head">' +
          memberRowHtml(m, children.length > 0 ? children.length + ' con' : '') +
          spouseIds.map((sp) => {
            const sm = getMember(sp.id);
            if (!sm) return '';
            const tag = sp.status === 'divorced' ? 'Đã ly hôn' : (sp.status === 'widowed' ? 'Vợ/Chồng (góa)' : 'Vợ/Chồng');
            return memberRowHtml(sm, tag);
          }).join('') +
          '</div>';

        if (children.length > 0) {
          bodyHtml += '<div class="family-children">' +
            children.map((ch, idx) => {
              const ord = ch.birthOrder ? 'Con ' + ch.birthOrder : 'Con ' + (idx + 1);
              const life = S.formatLifespan(ch);
              return '<div class="family-child-row" data-list-member="' + ch.id + '">' +
                '<span class="child-order-pill">' + ord + '</span>' +
                renderAvatarHtml(ch, 'avatar-sm') +
                '<div class="family-member-info">' +
                '<div class="family-member-name" style="font-size:13.5px">' + (ch.isDeceased ? '✦ ' : '') + S.escapeHtml(ch.fullName) + '</div>' +
                '<div class="family-member-meta">' + (ch.gender === 'female' ? 'Nữ' : 'Nam') + (life ? ' • ' + S.escapeHtml(life) : '') + '</div>' +
                '</div><span style="color:var(--text-soft)">›</span></div>';
            }).join('') +
            '</div>';
        }
        bodyHtml += '</div>';
      });
    });

    listEl.innerHTML = pillsHtml + (bodyHtml || '<p style="color:var(--text-soft);text-align:center;padding:24px 0">Không có thành viên nào theo bộ lọc này.</p>');

    listEl.querySelectorAll('[data-gen-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        listGenFilter = btn.dataset.genPill;
        renderTreeListView();
      });
    });
    listEl.querySelectorAll('[data-list-member]').forEach((row) => {
      row.addEventListener('click', () => handleNodeClick(row.dataset.listMember));
    });
  }

  function handleNodeClick(memberId) {
    if (kinshipPickMode) {
      if (!kinshipPickAId) {
        kinshipPickAId = memberId;
        const mA = getMember(memberId);
        $('kinship-pick-text').textContent = 'Người A: ' + (mA ? mA.fullName : '') + ' — Bấm tiếp người thứ 2 trên cây';
        renderTree(false);
      } else {
        const aId = kinshipPickAId;
        const bId = memberId;
        kinshipPickMode = false;
        kinshipPickAId = null;
        $('kinship-pick-banner').classList.remove('open');
        showQuickKinshipCard(aId, bId);
      }
      return;
    }

    selectedMemberId = memberId;
    openProfileDrawer(memberId);
    renderTree(false);
  }

  function startQuickKinship(prefillAId) {
    kinshipPickMode = true;
    kinshipPickAId = prefillAId || null;
    highlightPathIds = [];
    $('kinship-float-card').classList.remove('open');
    closeProfileDrawer();
    if (currentTab !== 'tree') switchTab('tree');

    if (kinshipPickAId) {
      const mA = getMember(kinshipPickAId);
      $('kinship-pick-text').textContent = 'Người A: ' + (mA ? mA.fullName : '') + ' — Bấm chọn người thứ 2 trên cây';
    } else {
      $('kinship-pick-text').textContent = 'Bước 1/2: Bấm chọn nhân vật thứ nhất (A) trên cây';
    }
    $('kinship-pick-banner').classList.add('open');
    renderTree(false);
  }

  function cancelQuickKinship() {
    kinshipPickMode = false;
    kinshipPickAId = null;
    $('kinship-pick-banner').classList.remove('open');
    renderTree(false);
  }

  function showQuickKinshipCard(aId, bId) {
    const res = GP.kinship.calculateKinship(aId, bId, state);
    const card = $('kinship-float-card');
    if (!res.found) {
      highlightPathIds = [];
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
        '<strong>Kết quả xưng hô</strong>' +
        '<button class="btn btn-icon btn-sm" id="btn-close-float-kin">✕</button></div>' +
        '<p style="margin:0;color:var(--text-muted);font-size:13px">' + S.escapeHtml(res.reason || 'Không tìm thấy quan hệ.') + '</p>';
    } else {
      highlightPathIds = res.pathNodeIds || [];
      card.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<strong style="color:var(--paternal-dark)">Kết quả xưng hô</strong>' +
        '<div style="display:flex;gap:5px">' +
        '<button class="btn btn-sm" id="btn-float-swap">⇄</button>' +
        '<button class="btn btn-icon btn-sm" id="btn-close-float-kin">✕</button>' +
        '</div></div>' +
        '<div style="background:var(--bg);padding:9px 11px;border-radius:9px;margin-bottom:8px">' +
        '<div style="font-size:12px;color:var(--text-muted)"><strong>' + S.escapeHtml(res.personA.fullName) + '</strong> gọi <strong>' + S.escapeHtml(res.personB.fullName) + '</strong> là:</div>' +
        '<div class="serif" style="font-size:21px;font-weight:700;color:var(--paternal-dark)">' + S.escapeHtml(res.aCallsB) + ' <span style="font-size:12.5px;font-weight:500;color:var(--text-soft)">(xưng ' + S.escapeHtml(res.aSelf) + ')</span></div>' +
        '</div>' +
        '<div style="background:var(--maternal-soft);padding:9px 11px;border-radius:9px;margin-bottom:8px">' +
        '<div style="font-size:12px;color:var(--text-muted)"><strong>' + S.escapeHtml(res.personB.fullName) + '</strong> gọi lại là:</div>' +
        '<div class="serif" style="font-size:18px;font-weight:700;color:var(--maternal-dark)">' + S.escapeHtml(res.bCallsA) + ' <span style="font-size:12px;font-weight:500;color:var(--text-soft)">(xưng ' + S.escapeHtml(res.bSelf) + ')</span></div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<button class="btn btn-sm btn-gold" id="btn-float-detail">Xem chi tiết giải thích</button>' +
        '<button class="btn btn-sm" id="btn-float-pick-again">Chọn cặp khác</button>' +
        '</div>';
    }
    card.classList.add('open');
    renderTree(false);

    const closeBtn = $('btn-close-float-kin');
    if (closeBtn) {
      closeBtn.onclick = () => {
        card.classList.remove('open');
        highlightPathIds = [];
        renderTree(false);
      };
    }
    const swapBtn = $('btn-float-swap');
    if (swapBtn) swapBtn.onclick = () => showQuickKinshipCard(bId, aId);
    const pickAgain = $('btn-float-pick-again');
    if (pickAgain) pickAgain.onclick = () => startQuickKinship(null);
    const detailBtn = $('btn-float-detail');
    if (detailBtn) {
      detailBtn.onclick = () => {
        card.classList.remove('open');
        switchTab('kinship');
        $('kinship-select-a').value = aId;
        $('kinship-select-b').value = bId;
        renderKinshipResult();
      };
    }
  }

  // ================= PROFILE DRAWER =================
  function openProfileDrawer(memberId) {
    const m = getMember(memberId);
    if (!m) return;
    selectedMemberId = memberId;

    $('drawer-person-head').innerHTML =
      '<div id="dr-avatar-trigger" style="cursor:pointer;flex-shrink:0" title="Bấm để xem ảnh lớn / Đổi ảnh">' +
      renderAvatarHtml(m, 'avatar-lg') +
      '</div>' +
      '<div style="min-width:0">' +
      '<div class="serif" style="font-size:18px;font-weight:700;color:var(--text);line-height:1.25">' + S.escapeHtml(m.fullName) + '</div>' +
      (m.nickname ? '<div style="font-size:12.5px;color:var(--text-muted);margin-top:1px">' + S.escapeHtml(m.nickname) + '</div>' : '') +
      '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">' +
      lineageBadgeHtml(m.lineage) +
      (m.isDeceased ? '<span class="badge" style="background:#EAE1D7;color:#5C4A3B">✦ Đã mất</span>' : '') +
      (m.id === state.settings.rootPersonId ? '<span class="badge badge-both">Người gốc</span>' : '') +
      '</div></div>';

    // Quan hệ liên kết
    const parents = state.parentLinks.filter((p) => p.childId === m.id);
    const children = state.parentLinks.filter((p) => p.parentId === m.id);
    const unions = state.unions.filter((u) => u.partner1Id === m.id || u.partner2Id === m.id);

    const anniv = m.isDeceased ? GP.anniversary.getNextSolarAnniversary(m) : null;
    const birthStr = S.formatDate(m.birthDate) || 'Chưa rõ';
    const deathStr = m.isDeceased ? (S.formatDate(m.deathDate) || 'Chưa rõ') : '';

    // Quan hệ với người gốc nếu khác
    let rootKinHtml = '';
    if (state.settings.rootPersonId && state.settings.rootPersonId !== m.id) {
      const rootM = getMember(state.settings.rootPersonId);
      const kin = GP.kinship.calculateKinship(state.settings.rootPersonId, m.id, state);
      if (rootM && kin.found) {
        rootKinHtml =
          '<div style="background:var(--gold-soft);border:1px solid #E4CFA3;border-radius:10px;padding:9px 12px;margin-bottom:14px;font-size:12.5px">' +
          '<strong>' + S.escapeHtml(rootM.fullName) + '</strong> gọi người này là <strong style="color:var(--paternal-dark)">' + S.escapeHtml(kin.aCallsB) + '</strong> (xưng <em>' + S.escapeHtml(kin.aSelf) + '</em>)' +
          '</div>';
      }
    }

    const body = $('drawer-body');
    body.innerHTML =
      rootKinHtml +
      '<div class="drawer-actions">' +
      '<button class="btn btn-gold btn-sm" id="dr-btn-kinship">⇄ Tra xưng hô</button>' +
      '<button class="btn btn-sm" id="dr-btn-focus-branch">' + (focusBranchId === m.id ? '✕ Bỏ lọc nhánh' : '⑂ Xem nhánh này') + '</button>' +
      '<button class="btn btn-sm" id="dr-btn-set-root">◎ Đặt làm gốc</button>' +
      '<button class="btn btn-primary btn-sm edit-only" id="dr-btn-edit">✎ Sửa hồ sơ</button>' +
      '<button class="btn btn-danger btn-sm edit-only" id="dr-btn-delete">Xóa thành viên</button>' +
      '</div>' +

      '<div class="drawer-section">' +
      '<h4 class="drawer-section-title">Thông tin cơ bản</h4>' +
      '<div class="meta-row"><span class="meta-label">Giới tính</span><span class="meta-val">' + (m.gender === 'female' ? 'Nữ' : 'Nam') + '</span></div>' +
      '<div class="meta-row"><span class="meta-label">Ngày sinh</span><span class="meta-val">' + S.escapeHtml(birthStr) + '</span></div>' +
      (m.birthOrder ? '<div class="meta-row"><span class="meta-label">Con thứ</span><span class="meta-val">Thứ ' + m.birthOrder + (m.isTwin ? ' (Sinh đôi)' : '') + '</span></div>' : '') +
      (m.isDeceased ? '<div class="meta-row"><span class="meta-label">Ngày giỗ (Dương)</span><span class="meta-val">' + S.escapeHtml(deathStr) + (anniv && anniv.hasExactDate ? ' • ' + GP.anniversary.formatDaysUntil(anniv.daysUntil) : '') + '</span></div>' : '') +
      (anniv && anniv.ageAtDeath ? '<div class="meta-row"><span class="meta-label">Hưởng thọ / dương</span><span class="meta-val">' + anniv.ageAtDeath + ' tuổi</span></div>' : '') +
      (m.worshipPlace ? '<div class="meta-row"><span class="meta-label">Nơi cúng giỗ</span><span class="meta-val">' + S.escapeHtml(m.worshipPlace) + '</span></div>' : '') +
      (m.graveLocation ? '<div class="meta-row"><span class="meta-label">Mộ phần</span><span class="meta-val">' + S.escapeHtml(m.graveLocation) + '</span></div>' : '') +
      (m.phone ? '<div class="meta-row"><span class="meta-label">Điện thoại</span><span class="meta-val">' + S.escapeHtml(m.phone) + '</span></div>' : '') +
      (m.occupation ? '<div class="meta-row"><span class="meta-label">Nghề nghiệp</span><span class="meta-val">' + S.escapeHtml(m.occupation) + '</span></div>' : '') +
      (m.hometown ? '<div class="meta-row"><span class="meta-label">Quê quán</span><span class="meta-val">' + S.escapeHtml(m.hometown) + '</span></div>' : '') +
      (m.address ? '<div class="meta-row"><span class="meta-label">Nơi ở</span><span class="meta-val">' + S.escapeHtml(m.address) + '</span></div>' : '') +
      '</div>' +

      (m.biography ? '<div class="drawer-section"><h4 class="drawer-section-title">Tiểu sử / Ghi chú</h4><p style="margin:0;font-size:13px;color:var(--text-muted);white-space:pre-line">' + S.escapeHtml(m.biography) + '</p></div>' : '') +

      '<div class="drawer-section">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<h4 class="drawer-section-title" style="margin:0">Cha / Mẹ (' + parents.length + ')</h4>' +
      '<button class="btn btn-sm edit-only" id="dr-add-parent">+ Thêm</button></div>' +
      '<div class="rel-chips">' +
      (parents.length === 0 ? '<span style="color:var(--text-soft);font-size:12.5px">Chưa cập nhật</span>' :
        parents.map((p) => {
          const pm = getMember(p.parentId);
          if (!pm) return '';
          const tag = p.type !== 'biological' ? ' (' + S.PARENT_LINK_LABELS[p.type] + ')' : '';
          return '<span class="rel-chip" data-jump="' + pm.id + '">' + S.escapeHtml(pm.fullName + tag) +
            '<span class="rel-del edit-only" data-del-plink="' + p.id + '" title="Gỡ liên kết">×</span></span>';
        }).join('')) +
      '</div></div>' +

      '<div class="drawer-section">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<h4 class="drawer-section-title" style="margin:0">Vợ / Chồng (' + unions.length + ')</h4>' +
      '<button class="btn btn-sm edit-only" id="dr-add-spouse">+ Thêm</button></div>' +
      '<div class="rel-chips">' +
      (unions.length === 0 ? '<span style="color:var(--text-soft);font-size:12.5px">Chưa cập nhật</span>' :
        unions.map((u) => {
          const spId = u.partner1Id === m.id ? u.partner2Id : u.partner1Id;
          const sm = getMember(spId);
          if (!sm) return '';
          const st = u.status !== 'married' ? ' (' + S.UNION_STATUS_LABELS[u.status] + ')' : '';
          return '<span class="rel-chip" data-jump="' + sm.id + '">' + S.escapeHtml(sm.fullName + st) +
            '<span class="rel-del edit-only" data-del-union="' + u.id + '" title="Gỡ hôn nhân">×</span></span>';
        }).join('')) +
      '</div></div>' +

      '<div class="drawer-section">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<h4 class="drawer-section-title" style="margin:0">Con (' + children.length + ')</h4>' +
      '<button class="btn btn-sm edit-only" id="dr-add-child">+ Thêm</button></div>' +
      '<div class="rel-chips">' +
      (children.length === 0 ? '<span style="color:var(--text-soft);font-size:12.5px">Chưa cập nhật</span>' :
        children.map((c) => {
          const cm = getMember(c.childId);
          if (!cm) return '';
          const tag = c.type !== 'biological' ? ' (' + S.PARENT_LINK_LABELS[c.type] + ')' : '';
          return '<span class="rel-chip" data-jump="' + cm.id + '">' + S.escapeHtml(cm.fullName + tag) +
            '<span class="rel-del edit-only" data-del-plink="' + c.id + '" title="Gỡ liên kết">×</span></span>';
        }).join('')) +
      '</div></div>';

    // Bind avatar lightbox click
    const avTrig = $('dr-avatar-trigger');
    if (avTrig) avTrig.onclick = () => openPhotoLightbox(m.id);

    // Bind events
    $('dr-btn-kinship').onclick = () => startQuickKinship(m.id);
    const focusBranchBtn = $('dr-btn-focus-branch');
    if (focusBranchBtn) {
      focusBranchBtn.onclick = () => {
        focusBranchId = focusBranchId === m.id ? null : m.id;
        if (focusBranchId) {
          collapsedIds.clear();
          showToast('Đang lọc nhánh của ' + m.fullName + '.', 'success');
        } else {
          showToast('Đã hiển thị lại toàn bộ gia phả.');
        }
        if (global.innerWidth <= 768) {
          closeProfileDrawer();
        } else {
          openProfileDrawer(m.id);
        }
        switchTab('tree');
        renderTree(true);
      };
    }
    $('dr-btn-set-root').onclick = () => {
      state.settings.rootPersonId = m.id;
      persist();
      showToast('Đã đặt ' + m.fullName + ' làm người gốc.', 'success');
      renderTree(true);
      openProfileDrawer(m.id);
    };
    const editBtn = $('dr-btn-edit');
    if (editBtn) editBtn.onclick = () => openMemberModal(m.id);
    const delBtn = $('dr-btn-delete');
    if (delBtn) delBtn.onclick = () => deleteMember(m.id);

    const addP = $('dr-add-parent');
    if (addP) addP.onclick = () => openRelationModal(m.id, 'parent');
    const addS = $('dr-add-spouse');
    if (addS) addS.onclick = () => openRelationModal(m.id, 'spouse');
    const addC = $('dr-add-child');
    if (addC) addC.onclick = () => openRelationModal(m.id, 'child');

    body.querySelectorAll('[data-jump]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target && e.target.classList.contains('rel-del')) return;
        const tid = el.dataset.jump;
        openProfileDrawer(tid);
        if (currentTab === 'tree') {
          renderer.focusMember(tid);
          renderTree(false);
        }
      });
    });

    body.querySelectorAll('[data-del-plink]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm('Gỡ liên kết cha mẹ – con này?')) return;
        state.parentLinks = state.parentLinks.filter((p) => p.id !== el.dataset.delPlink);
        persist();
        renderTree(false);
        openProfileDrawer(m.id);
        showToast('Đã gỡ liên kết.');
      });
    });

    body.querySelectorAll('[data-del-union]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm('Gỡ mối quan hệ vợ/chồng này?')) return;
        const uid = el.dataset.delUnion;
        state.unions = state.unions.filter((u) => u.id !== uid);
        state.parentLinks.forEach((p) => { if (p.unionId === uid) p.unionId = null; });
        persist();
        renderTree(false);
        openProfileDrawer(m.id);
        showToast('Đã gỡ quan hệ hôn nhân.');
      });
    });

    $('profile-drawer').classList.add('open');
  }

  function closeProfileDrawer() {
    $('profile-drawer').classList.remove('open');
    if (currentTab === 'tree') resetMobileScroll();
  }

  // ================= MEMBER CRUD MODAL =================
  function toggleDeathFields() {
    const show = $('fm-isDeceased').checked;
    $('fm-death-group').style.display = show ? 'flex' : 'none';
    $('fm-worship-group').style.display = show ? 'flex' : 'none';
    $('fm-grave-group').style.display = show ? 'flex' : 'none';
  }

  function updateAvatarPreview(dataUrl, name, gender) {
    const box = $('fm-avatar-preview');
    if (dataUrl) {
      box.innerHTML = '<img src="' + S.escapeHtml(dataUrl) + '" class="avatar-lg" style="width:60px;height:60px;border:2px solid var(--gold)">';
    } else {
      const bg = gender === 'female' ? '#F3DFDA' : '#DCE6E1';
      const fg = gender === 'female' ? '#8E3B3B' : '#2E594A';
      box.style.background = bg;
      box.style.color = fg;
      box.textContent = S.getInitials(name || '?');
    }
  }

  const VIEW_MODE_KEY = 'gia_pha_view_mode_v1';
  let lightboxMemberId = null;

  async function processAvatarFile(file, memberName) {
    const useDrive = GP.storage.isDriveUploadConfigured && GP.storage.isDriveUploadConfigured();
    const cropped = GP.avatarCropper
      ? await GP.avatarCropper.open(file, {
          outputSize: useDrive ? 400 : 160,
          quality: useDrive ? 0.84 : 0.72
        })
      : await GP.storage.compressImageFile(file, useDrive ? 400 : 160, useDrive ? 0.84 : 0.72);
    if (!cropped) return null; // người dùng bấm Hủy cắt ảnh

    if (useDrive) {
      showToast('Đang tải ảnh lên Google Drive...');
      const driveUrl = await GP.storage.uploadImageToDrive(cropped, memberName || 'thanh_vien');
      showToast('Đã lưu ảnh lên Google Drive!', 'success');
      return driveUrl;
    }
    showToast('Đã cắt ảnh chân dung.', 'success');
    return cropped;
  }

  function openPhotoLightbox(memberId) {
    const m = getMember(memberId);
    if (!m) return;
    lightboxMemberId = memberId;
    $('lightbox-name').textContent = m.fullName;
    const stage = $('lightbox-stage');
    if (m.avatar) {
      stage.innerHTML = '<img class="lightbox-img" src="' + S.escapeHtml(m.avatar) + '" alt="' + S.escapeHtml(m.fullName) + '">';
    } else {
      const bg = m.gender === 'female' ? '#F3DFDA' : '#DCE6E1';
      const fg = m.gender === 'female' ? '#8E3B3B' : '#2E594A';
      stage.innerHTML = '<div class="lightbox-initials" style="background:' + bg + ';color:' + fg + '">' + S.escapeHtml(S.getInitials(m.fullName)) + '</div>' +
        '<div style="font-size:12.5px;color:var(--text-soft)">Chưa có ảnh chân dung</div>';
    }
    const lbInput = $('lightbox-avatar-file');
    if (lbInput) lbInput.value = '';
    openModal('modal-photo-lightbox');
  }

  function openMemberModal(memberId, presetDefaults) {
    if (isViewOnly()) return;
    const m = memberId ? getMember(memberId) : null;
    $('modal-member-title').textContent = m ? 'Chỉnh sửa hồ sơ' : 'Thêm thành viên mới';
    const hintEl = $('fm-avatar-hint');
    if (hintEl) {
      const useDrive = GP.storage.isDriveUploadConfigured && GP.storage.isDriveUploadConfigured();
      hintEl.textContent = useDrive
        ? 'Ảnh cắt tròn 400×400px, tự lưu lên Google Drive.'
        : 'Ảnh cắt tròn 160×160px, lưu gọn trong file JSON.';
    }
    $('fm-id').value = m ? m.id : '';
    $('fm-fullName').value = m ? m.fullName : '';
    $('fm-nickname').value = m ? m.nickname : '';
    $('fm-gender').value = m ? m.gender : (presetDefaults && presetDefaults.gender) || 'male';
    $('fm-lineage').value = m ? m.lineage : (presetDefaults && presetDefaults.lineage) || 'paternal';
    $('fm-bday').value = m && m.birthDate.day ? m.birthDate.day : '';
    $('fm-bmonth').value = m && m.birthDate.month ? m.birthDate.month : '';
    $('fm-byear').value = m && m.birthDate.year ? m.birthDate.year : '';
    $('fm-birthOrder').value = m && m.birthOrder ? m.birthOrder : '';
    $('fm-isTwin').checked = m ? m.isTwin : false;
    $('fm-isDeceased').checked = m ? m.isDeceased : false;
    $('fm-dday').value = m && m.deathDate.day ? m.deathDate.day : '';
    $('fm-dmonth').value = m && m.deathDate.month ? m.deathDate.month : '';
    $('fm-dyear').value = m && m.deathDate.year ? m.deathDate.year : '';
    $('fm-worshipPlace').value = m ? m.worshipPlace : '';
    $('fm-graveLocation').value = m ? m.graveLocation : '';
    $('fm-phone').value = m ? m.phone : '';
    $('fm-occupation').value = m ? m.occupation : '';
    $('fm-hometown').value = m ? m.hometown : '';
    $('fm-address').value = m ? m.address : '';
    $('fm-biography').value = m ? m.biography : '';
    $('fm-avatar-file').value = '';
    pendingAvatarDataUrl = m ? m.avatar : '';
    toggleDeathFields();
    updateAvatarPreview(pendingAvatarDataUrl, m ? m.fullName : '', $('fm-gender').value);
    openModal('modal-member');
  }

  function saveMemberForm(e) {
    e.preventDefault();
    if (isViewOnly()) return;
    const existingId = $('fm-id').value;
    const isDeceased = $('fm-isDeceased').checked;
    const data = S.createMember({
      id: existingId || S.uid('m'),
      fullName: $('fm-fullName').value,
      nickname: $('fm-nickname').value,
      gender: $('fm-gender').value,
      lineage: $('fm-lineage').value,
      birthDate: {
        day: $('fm-bday').value,
        month: $('fm-bmonth').value,
        year: $('fm-byear').value
      },
      deathDate: isDeceased ? {
        day: $('fm-dday').value,
        month: $('fm-dmonth').value,
        year: $('fm-dyear').value
      } : { day: null, month: null, year: null },
      isDeceased,
      birthOrder: $('fm-birthOrder').value,
      isTwin: $('fm-isTwin').checked,
      worshipPlace: isDeceased ? $('fm-worshipPlace').value : '',
      graveLocation: isDeceased ? $('fm-graveLocation').value : '',
      phone: $('fm-phone').value,
      occupation: $('fm-occupation').value,
      hometown: $('fm-hometown').value,
      address: $('fm-address').value,
      biography: $('fm-biography').value,
      avatar: pendingAvatarDataUrl
    });

    if (existingId) {
      const idx = state.members.findIndex((x) => x.id === existingId);
      if (idx !== -1) state.members[idx] = data;
      showToast('Đã cập nhật hồ sơ ' + data.fullName + '.', 'success');
    } else {
      state.members.push(data);
      if (!state.settings.rootPersonId) state.settings.rootPersonId = data.id;
      // Nếu vừa tạo từ hộp thoại Thêm quan hệ
      if (pendingRelationCreateNew) {
        const pr = pendingRelationCreateNew;
        pendingRelationCreateNew = null;
        applyRelation(pr.sourceId, data.id, pr.kind, pr.unionStatus, pr.unionOrder, pr.linkType, pr.unionId, pr.autoLinkCo !== false);
      }
      showToast('Đã thêm thành viên ' + data.fullName + '.', 'success');
    }

    persist();
    closeModal('modal-member');
    updateHeaderAndLock();
    refreshActiveTab();
    if (selectedMemberId === data.id || !existingId) {
      openProfileDrawer(data.id);
    }
  }

  function deleteMember(memberId) {
    if (isViewOnly()) return;
    const m = getMember(memberId);
    if (!m) return;
    if (!confirm('Bạn có chắc muốn xóa "' + m.fullName + '" cùng toàn bộ liên kết của người này?')) return;
    state.members = state.members.filter((x) => x.id !== memberId);
    state.unions = state.unions.filter((u) => u.partner1Id !== memberId && u.partner2Id !== memberId);
    state.parentLinks = state.parentLinks.filter((p) => p.parentId !== memberId && p.childId !== memberId);
    if (state.settings.rootPersonId === memberId) {
      state.settings.rootPersonId = state.members[0] ? state.members[0].id : null;
    }
    if (selectedMemberId === memberId) {
      selectedMemberId = null;
      closeProfileDrawer();
    }
    persist();
    updateHeaderAndLock();
    refreshActiveTab();
    showToast('Đã xóa ' + m.fullName + '.');
  }

  // ================= RELATION MODAL =================
  let relationCandidatesAll = [];

  function inferChildLineage(parentIds) {
    const ids = Array.isArray(parentIds) ? parentIds.filter(Boolean) : [];
    const seen = new Set();
    ids.forEach((pid) => {
      seen.add(pid);
      // Nếu người được chọn là dâu/rể (inlaw), xét luôn nhánh huyết thống của bạn đời
      const pm = getMember(pid);
      if (pm && pm.lineage === 'inlaw') {
        state.unions.forEach((u) => {
          if (u.partner1Id === pid) seen.add(u.partner2Id);
          else if (u.partner2Id === pid) seen.add(u.partner1Id);
        });
      }
    });
    const lineages = Array.from(seen).map((pid) => {
      const m = getMember(pid);
      return m ? m.lineage : null;
    }).filter(Boolean);

    if (lineages.includes('both') || (lineages.includes('paternal') && lineages.includes('maternal'))) {
      return 'both';
    }
    if (lineages.includes('paternal')) return 'paternal';
    if (lineages.includes('maternal')) return 'maternal';
    return 'paternal';
  }

  function normalizeAllLineages() {
    if (isViewOnly()) return { fixed: [] };
    // Chạy nhiều lượt để lan truyền đúng từ trên xuống (đời 2 -> đời 3 -> đời 4)
    const fixedNames = [];
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      state.members.forEach((m) => {
        if (m.lineage !== 'inlaw') return;
        const pIds = state.parentLinks.filter((p) => p.childId === m.id).map((p) => p.parentId);
        if (pIds.length === 0) return;
        // Chỉ sửa nếu ít nhất 1 cha/mẹ (hoặc bạn đời của cha/mẹ) có nhánh huyết thống rõ ràng
        const inferred = inferChildLineage(pIds);
        const hasBloodParent = pIds.some((pid) => {
          const pm = getMember(pid);
          return pm && pm.lineage !== 'inlaw';
        });
        if (hasBloodParent && inferred !== 'inlaw') {
          m.lineage = inferred;
          if (!fixedNames.includes(m.fullName)) fixedNames.push(m.fullName);
          changed = true;
        }
      });
      if (!changed) break;
    }
    return { fixed: fixedNames };
  }

  function getSingleParentChildren(parentId) {
    const childLinks = state.parentLinks.filter((p) => p.parentId === parentId);
    return childLinks
      .map((l) => l.childId)
      .filter((cid, idx, arr) => arr.indexOf(cid) === idx)
      .filter((cid) => state.parentLinks.filter((p) => p.childId === cid).length <= 1)
      .map((cid) => getMember(cid))
      .filter(Boolean);
  }

  function updateRelationSmartBox() {
    const sourceId = $('fr-source-id').value;
    const kind = $('fr-kind').value;
    const targetId = $('fr-target-id').value;
    const box = $('fr-smart-box');
    const chk = $('fr-smart-auto');
    const lbl = $('fr-smart-label');
    if (!box || !chk || !lbl) return;

    const src = getMember(sourceId);
    if (!src) { box.style.display = 'none'; return; }

    if (kind === 'spouse') {
      const soloKids = getSingleParentChildren(sourceId);
      if (soloKids.length > 0) {
        const names = soloKids.map((k) => k.fullName).join(', ');
        lbl.innerHTML = 'Tự động nhận làm cha/mẹ chung của <strong>' + soloKids.length + ' con hiện có</strong> của ' +
          S.escapeHtml(src.fullName) + ' (' + S.escapeHtml(names) + ')';
        chk.checked = true;
        box.style.display = 'block';
        return;
      }
    } else if (kind === 'parent' && targetId) {
      const activeUnion = state.unions.find((u) =>
        (u.partner1Id === targetId || u.partner2Id === targetId) &&
        (u.status === 'married' || u.status === 'widowed')
      );
      if (activeUnion) {
        const coId = activeUnion.partner1Id === targetId ? activeUnion.partner2Id : activeUnion.partner1Id;
        const alreadyLinked = state.parentLinks.some((p) => p.parentId === coId && p.childId === sourceId);
        const coMember = getMember(coId);
        if (coMember && !alreadyLinked) {
          lbl.innerHTML = 'Tự động thêm luôn vợ/chồng (<strong>' + S.escapeHtml(coMember.fullName) + '</strong>) làm cha/mẹ còn lại của ' + S.escapeHtml(src.fullName);
          chk.checked = true;
          box.style.display = 'block';
          return;
        }
      }
    }

    box.style.display = 'none';
  }

  function renderRelationTargetOptions(query) {
    const select = $('fr-target-id');
    const countEl = $('fr-search-count');
    const prevVal = select.value;
    const q = S.normalizeSearch(query || '');
    const filtered = q
      ? relationCandidatesAll.filter((m) =>
          S.normalizeSearch(m.fullName).includes(q) ||
          S.normalizeSearch(m.nickname).includes(q) ||
          (m.birthDate.year && String(m.birthDate.year).includes(q))
        )
      : relationCandidatesAll;

    if (filtered.length === 0) {
      select.innerHTML = '<option value="">— Không tìm thấy ai khớp —</option>';
    } else {
      select.innerHTML = filtered
        .map((m) => '<option value="' + m.id + '">' + S.escapeHtml(m.fullName) + (m.nickname ? ' (' + S.escapeHtml(m.nickname) + ')' : '') + (m.birthDate.year ? ' — ' + m.birthDate.year : '') + '</option>')
        .join('');
      if (filtered.some((m) => m.id === prevVal)) select.value = prevVal;
    }
    if (countEl) {
      countEl.textContent = q ? ('Tìm thấy ' + filtered.length + ' / ' + relationCandidatesAll.length + ' người') : ('Có ' + relationCandidatesAll.length + ' thành viên để chọn');
    }
    updateRelationSmartBox();
  }

  function openRelationModal(sourceId, kind) {
    if (isViewOnly()) return;
    const src = getMember(sourceId);
    if (!src) return;
    $('fr-source-id').value = sourceId;
    $('fr-kind').value = kind;
    pendingRelationCreateNew = null;

    const titles = {
      parent: 'Thêm Cha / Mẹ cho ' + src.fullName,
      spouse: 'Thêm Vợ / Chồng cho ' + src.fullName,
      child: 'Thêm Con cho ' + src.fullName
    };
    const descs = {
      parent: 'Gõ tên tìm nhanh hoặc tạo mới — tự động nối cả cặp cha/mẹ nếu có.',
      spouse: 'Hỗ trợ kết hôn nhiều lần, góa hoặc ly hôn — tự động nhận chung con hiện có.',
      child: 'Tự động chọn cặp vợ/chồng hiện tại để nối cả cha lẫn mẹ.'
    };
    $('modal-rel-title').textContent = titles[kind];
    $('fr-desc').textContent = descs[kind];

    relationCandidatesAll = state.members
      .filter((m) => m.id !== sourceId)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
    const srch = $('fr-search');
    if (srch) srch.value = '';
    renderRelationTargetOptions('');

    $('fr-union-status-group').style.display = kind === 'spouse' ? 'flex' : 'none';
    $('fr-union-order-group').style.display = kind === 'spouse' ? 'flex' : 'none';
    $('fr-link-type-group').style.display = kind === 'spouse' ? 'none' : 'flex';
    $('fr-union-pick-group').style.display = kind === 'child' ? 'flex' : 'none';

    if (kind === 'child') {
      const myUnions = state.unions
        .filter((u) => u.partner1Id === sourceId || u.partner2Id === sourceId)
        .sort((a, b) => {
          const rank = (s) => (s === 'married' ? 0 : (s === 'widowed' ? 1 : 2));
          return rank(a.status) - rank(b.status);
        });
      const uSel = $('fr-union-id');
      uSel.innerHTML = '<option value="">— Không chọn cặp vợ/chồng —</option>' +
        myUnions.map((u) => {
          const sp = getMember(u.partner1Id === sourceId ? u.partner2Id : u.partner1Id);
          return '<option value="' + u.id + '">' + S.escapeHtml(src.fullName + ' & ' + (sp ? sp.fullName : '?')) + '</option>';
        }).join('');
      // Tự động chọn cặp vợ/chồng chính để 1 chạm nối cả cha lẫn mẹ
      if (myUnions.length > 0) uSel.value = myUnions[0].id;
    }
    if (kind === 'spouse') {
      const existingCount = state.unions.filter((u) => u.partner1Id === sourceId || u.partner2Id === sourceId).length;
      $('fr-union-order').value = String(existingCount + 1);
    }

    updateRelationSmartBox();
    openModal('modal-relation');
  }

  function applyRelation(sourceId, targetId, kind, unionStatus, unionOrder, linkType, unionId, autoLinkCo) {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const shouldAutoLink = autoLinkCo !== false;

    if (kind === 'spouse') {
      let union = state.unions.find((u) =>
        (u.partner1Id === sourceId && u.partner2Id === targetId) ||
        (u.partner1Id === targetId && u.partner2Id === sourceId)
      );
      if (!union) {
        union = S.createUnion({
          partner1Id: sourceId,
          partner2Id: targetId,
          status: unionStatus || 'married',
          order: parseInt(unionOrder, 10) || 1
        });
        state.unions.push(union);
      }
      // Tự động nhận làm cha/mẹ chung của các con hiện có chưa có cha/mẹ thứ 2
      if (shouldAutoLink) {
        const soloKids = getSingleParentChildren(sourceId);
        soloKids.forEach((kid) => {
          const existingSrcLink = state.parentLinks.find((p) => p.parentId === sourceId && p.childId === kid.id);
          if (existingSrcLink && !existingSrcLink.unionId) {
            existingSrcLink.unionId = union.id;
          }
          const dup = state.parentLinks.some((p) => p.parentId === targetId && p.childId === kid.id);
          if (!dup) {
            state.parentLinks.push(S.createParentLink({
              parentId: targetId,
              childId: kid.id,
              unionId: union.id,
              type: (existingSrcLink && existingSrcLink.type) || 'biological'
            }));
          }
        });
      }
    } else if (kind === 'parent') {
      let matchedUnion = null;
      if (shouldAutoLink) {
        matchedUnion = state.unions.find((u) =>
          (u.partner1Id === targetId || u.partner2Id === targetId) &&
          (u.status === 'married' || u.status === 'widowed')
        ) || null;
      }
      const dup = state.parentLinks.some((p) => p.parentId === targetId && p.childId === sourceId);
      if (!dup) {
        state.parentLinks.push(S.createParentLink({
          parentId: targetId,
          childId: sourceId,
          unionId: matchedUnion ? matchedUnion.id : null,
          type: linkType || 'biological'
        }));
      }
      if (matchedUnion) {
        const coId = matchedUnion.partner1Id === targetId ? matchedUnion.partner2Id : matchedUnion.partner1Id;
        const dupCo = state.parentLinks.some((p) => p.parentId === coId && p.childId === sourceId);
        if (!dupCo) {
          state.parentLinks.push(S.createParentLink({
            parentId: coId,
            childId: sourceId,
            unionId: matchedUnion.id,
            type: linkType || 'biological'
          }));
        }
      }
    } else if (kind === 'child') {
      const uid = unionId || null;
      const dup1 = state.parentLinks.some((p) => p.parentId === sourceId && p.childId === targetId);
      if (!dup1) {
        state.parentLinks.push(S.createParentLink({
          parentId: sourceId,
          childId: targetId,
          unionId: uid,
          type: linkType || 'biological'
        }));
      }
      // Nếu chọn thuộc cặp vợ/chồng thì tự nối luôn người còn lại
      if (uid) {
        const u = state.unions.find((x) => x.id === uid);
        if (u) {
          const otherId = u.partner1Id === sourceId ? u.partner2Id : u.partner1Id;
          const dup2 = state.parentLinks.some((p) => p.parentId === otherId && p.childId === targetId);
          if (!dup2) {
            state.parentLinks.push(S.createParentLink({
              parentId: otherId,
              childId: targetId,
              unionId: uid,
              type: linkType || 'biological'
            }));
          }
        }
      }
    }
  }

  function saveRelationForm(e) {
    e.preventDefault();
    if (isViewOnly()) return;
    const sourceId = $('fr-source-id').value;
    const targetId = $('fr-target-id').value;
    const kind = $('fr-kind').value;
    if (!targetId) {
      showToast('Vui lòng chọn một thành viên hoặc bấm "+ Tạo người mới".', 'error');
      return;
    }
    const smartChk = $('fr-smart-auto');
    const autoLinkCo = smartChk ? smartChk.checked : true;
    applyRelation(
      sourceId,
      targetId,
      kind,
      $('fr-union-status').value,
      $('fr-union-order').value,
      $('fr-link-type').value,
      $('fr-union-id').value,
      autoLinkCo
    );
    persist();
    closeModal('modal-relation');
    renderTree(false);
    openProfileDrawer(sourceId);
    showToast('Đã lưu quan hệ.', 'success');
  }

  // ================= TAB 2: ANNIVERSARIES =================
  function renderAnniversaries() {
    const withinDays = parseInt($('anniv-window').value, 10) || 90;
    const upcoming = GP.anniversary.getUpcomingAnniversaries(state.members, withinDays, annivLineageFilter);
    const upEl = $('anniv-upcoming');

    if (upcoming.length === 0) {
      upEl.innerHTML = '<p style="color:var(--text-soft);margin:8px 0 0;grid-column:1/-1">Không có ngày giỗ nào trong ' + withinDays + ' ngày tới theo bộ lọc này.</p>';
    } else {
      upEl.innerHTML = upcoming.map((item) => {
        const m = item.member;
        const cls = 'anniv-card' +
          (m.lineage === 'maternal' ? ' is-maternal' : (m.lineage === 'both' ? ' is-both' : '')) +
          (item.daysUntil === 0 ? ' is-today' : '');
        const dayBadge = item.daysUntil === 0
          ? '<span class="badge badge-today">Hôm nay</span>'
          : '<span class="badge badge-soon">' + GP.anniversary.formatDaysUntil(item.daysUntil) + '</span>';
        const dStr = S.pad2(item.day) + '/' + S.pad2(item.month);
        return '<div class="' + cls + '" data-open-member="' + m.id + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span class="anniv-date-big">' + dStr + '</span>' + dayBadge + '</div>' +
          '<div style="font-weight:700;font-size:14.5px">' + S.escapeHtml(m.fullName) + '</div>' +
          '<div style="font-size:12px;color:var(--text-muted);margin:2px 0 6px">' +
          S.LINEAGE_LABELS[m.lineage] +
          (item.anniversaryNumber ? ' • Giỗ lần thứ ' + item.anniversaryNumber : '') +
          (item.ageAtDeath ? ' • Thọ ' + item.ageAtDeath + 't' : '') +
          (item.isLeapFallback ? ' • (Gốc 29/02)' : '') +
          '</div>' +
          (m.worshipPlace ? '<div style="font-size:12px;color:var(--text-soft)">📍 ' + S.escapeHtml(m.worshipPlace) + '</div>' : '') +
          '</div>';
      }).join('');
    }

    const monthly = GP.anniversary.getMonthlyAnniversaries(state.members, annivLineageFilter);
    const monthsEl = $('anniv-months');
    let mHtml = '';
    for (let mo = 1; mo <= 12; mo++) {
      const list = monthly.months[mo];
      mHtml += '<div class="month-card' + (list.length > 0 ? ' has-items' : '') + '">' +
        '<div class="month-card-head"><span>Tháng ' + mo + '</span><span>' + (list.length > 0 ? list.length + ' ngày giỗ' : '') + '</span></div>';
      if (list.length === 0) {
        mHtml += '<div class="month-empty">Không có ngày giỗ</div>';
      } else {
        mHtml += list.map((it) => {
          const m = it.member;
          return '<div class="month-item" data-open-member="' + m.id + '">' +
            '<div class="month-day-pill' + (m.lineage === 'maternal' ? ' is-maternal' : '') + '">' + S.pad2(it.day) + '</div>' +
            '<div style="min-width:0">' +
            '<div style="font-weight:600;font-size:13.5px">' + S.escapeHtml(m.fullName) + '</div>' +
            '<div style="font-size:11.5px;color:var(--text-muted)">' + S.LINEAGE_LABELS[m.lineage] +
            (it.anniversaryNumber ? ' • Lần ' + it.anniversaryNumber : '') +
            (m.deathDate.year ? ' • mất ' + m.deathDate.year : '') + '</div>' +
            (m.worshipPlace ? '<div style="font-size:11.5px;color:var(--text-soft)">' + S.escapeHtml(m.worshipPlace) + '</div>' : '') +
            '</div></div>';
        }).join('');
      }
      mHtml += '</div>';
    }
    monthsEl.innerHTML = mHtml;

    const unkWrap = $('anniv-unknown-wrap');
    if (monthly.unknown.length > 0) {
      unkWrap.style.display = 'block';
      $('anniv-unknown').innerHTML = '<div class="rel-chips">' +
        monthly.unknown.map((it) =>
          '<span class="rel-chip" data-open-member="' + it.member.id + '">✦ ' +
          S.escapeHtml(it.member.fullName + (it.member.deathDate.year ? ' (mất năm ' + it.member.deathDate.year + ')' : '')) +
          '</span>'
        ).join('') + '</div>';
    } else {
      unkWrap.style.display = 'none';
    }

    document.querySelectorAll('#tab-anniversaries [data-open-member]').forEach((el) => {
      el.addEventListener('click', () => openProfileDrawer(el.dataset.openMember));
    });
  }

  // ================= TAB 3: KINSHIP =================
  function renderKinshipSelectors() {
    const selA = $('kinship-select-a');
    const selB = $('kinship-select-b');
    const prevA = selA.value;
    const prevB = selB.value;
    const sorted = state.members.slice().sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
    const opts = sorted.map((m) =>
      '<option value="' + m.id + '">' + S.escapeHtml(m.fullName + (m.nickname ? ' — ' + m.nickname : '')) + '</option>'
    ).join('');
    selA.innerHTML = opts;
    selB.innerHTML = opts;

    selA.value = getMember(prevA) ? prevA : (state.settings.rootPersonId || (sorted[0] ? sorted[0].id : ''));
    if (getMember(prevB)) {
      selB.value = prevB;
    } else {
      const other = sorted.find((m) => m.id !== selA.value);
      selB.value = other ? other.id : selA.value;
    }

    const presetText = state.settings.regionPreset === 'north' ? 'Miền Bắc' : 'Miền Nam';
    const ruleText = state.settings.cousinRule === 'age' ? 'anh/chị/em họ theo tuổi' : 'anh/chị/em họ theo vai vế cha mẹ';
    const customCount = Object.keys(state.settings.kinshipOverrides || {}).filter((k) => state.settings.kinshipOverrides[k]).length;
    $('kinship-active-preset-label').textContent =
      'Chuẩn hiện tại: ' + presetText + ' • ' + ruleText + (customCount > 0 ? ' • Đã tùy chỉnh ' + customCount + ' vai trò' : '');
  }

  function renderKinshipResult() {
    const aId = $('kinship-select-a').value;
    const bId = $('kinship-select-b').value;
    const out = $('kinship-output');
    if (!aId || !bId) {
      out.innerHTML = '';
      return;
    }

    const res = GP.kinship.calculateKinship(aId, bId, state);
    if (!res.found) {
      out.innerHTML = '<div style="margin-top:18px;padding:16px;border-radius:10px;background:var(--bg);color:var(--text-muted)">' + S.escapeHtml(res.reason) + '</div>';
      return;
    }

    const stepsHtml = res.explanationSteps.map((s, i) =>
      '<li><span class="step-num">' + (i + 1) + '</span><span>' + S.escapeHtml(s) + '</span></li>'
    ).join('');

    const notesHtml = (res.notes || []).length > 0
      ? '<div style="margin-top:10px;font-size:12.5px;color:#8A530B;background:#FDF4E3;padding:8px 12px;border-radius:8px">' +
        res.notes.map((n) => '• ' + S.escapeHtml(n)).join('<br>') + '</div>'
      : '';

    out.innerHTML =
      '<div class="kinship-result-grid">' +
      '<div class="kinship-box">' +
      '<div style="font-size:12.5px;color:var(--text-muted)"><strong>' + S.escapeHtml(res.personA.fullName) + '</strong> gọi <strong>' + S.escapeHtml(res.personB.fullName) + '</strong> là:</div>' +
      '<div class="kinship-term">' + S.escapeHtml(res.aCallsB) + '</div>' +
      '<div style="font-size:13px;color:var(--text-muted)">và tự xưng là: <strong>' + S.escapeHtml(res.aSelf) + '</strong></div>' +
      '</div>' +
      '<div class="kinship-box alt">' +
      '<div style="font-size:12.5px;color:var(--text-muted)"><strong>' + S.escapeHtml(res.personB.fullName) + '</strong> gọi lại <strong>' + S.escapeHtml(res.personA.fullName) + '</strong> là:</div>' +
      '<div class="kinship-term">' + S.escapeHtml(res.bCallsA) + '</div>' +
      '<div style="font-size:13px;color:var(--text-muted)">và tự xưng là: <strong>' + S.escapeHtml(res.bSelf) + '</strong></div>' +
      '</div></div>' +

      '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--bg-subtle)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<strong style="font-size:13.5px">Giải thích đường nối quan hệ</strong>' +
      '<button class="btn btn-gold btn-sm" id="btn-show-path-on-tree">Xem đường nối trên sơ đồ cây</button>' +
      '</div>' +
      '<ul class="kinship-steps">' + stepsHtml + '</ul>' +
      notesHtml +
      '</div>';

    $('btn-show-path-on-tree').onclick = () => {
      highlightPathIds = res.pathNodeIds || [];
      switchTab('tree');
      renderTree(false);
      renderer.focusMember(aId);
      showToast('Đã tô sáng đường nối trên sơ đồ cây.', 'success');
    };
  }

  // ================= TAB 4: STATS =================
  function renderStats() {
    const members = state.members;
    const total = members.length;
    const alive = members.filter((m) => !m.isDeceased).length;
    const deceased = total - alive;
    const male = members.filter((m) => m.gender === 'male').length;
    const female = total - male;
    const paternal = members.filter((m) => m.lineage === 'paternal' || m.lineage === 'both').length;
    const maternal = members.filter((m) => m.lineage === 'maternal' || m.lineage === 'both').length;

    const layout = GP.treeLayout.computeLayout(state, { lineageFilter: 'both' });
    const genCount = layout.genLabels.length;

    $('stats-kpis').innerHTML = [
      { v: total, l: 'Tổng thành viên' },
      { v: genCount, l: 'Số thế hệ (Đời)' },
      { v: paternal, l: 'Thuộc Bên Nội' },
      { v: maternal, l: 'Thuộc Bên Ngoại' },
      { v: alive, l: 'Còn sống' },
      { v: deceased, l: 'Đã mất (ngày giỗ)' },
      { v: male + ' / ' + female, l: 'Nam / Nữ' }
    ].map((k) => '<div class="kpi-card"><div class="kpi-value">' + k.v + '</div><div class="kpi-label">' + k.l + '</div></div>').join('');

    const byGen = {};
    layout.nodes.forEach((n) => {
      byGen[n.gen] = (byGen[n.gen] || 0) + 1;
    });
    const maxG = Math.max(1, ...Object.values(byGen));
    $('stats-generations').innerHTML = layout.genLabels.map((gl) => {
      const c = byGen[gl.gen] || 0;
      const pct = Math.round((c / maxG) * 100);
      return '<div class="bar-row"><span>' + gl.label + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
        '<strong style="text-align:right">' + c + '</strong></div>';
    }).join('');

    const lineageCounts = [
      { l: 'Bên Nội', c: members.filter((m) => m.lineage === 'paternal').length, cls: '' },
      { l: 'Bên Ngoại', c: members.filter((m) => m.lineage === 'maternal').length, cls: 'jade' },
      { l: 'Nội – Ngoại', c: members.filter((m) => m.lineage === 'both').length, cls: '' },
      { l: 'Dâu / Rể', c: members.filter((m) => m.lineage === 'inlaw').length, cls: 'jade' }
    ];
    const maxL = Math.max(1, ...lineageCounts.map((x) => x.c));
    $('stats-lineages').innerHTML = lineageCounts.map((x) => {
      const pct = Math.round((x.c / maxL) * 100);
      return '<div class="bar-row"><span>' + x.l + '</span>' +
        '<div class="bar-track"><div class="bar-fill ' + x.cls + '" style="width:' + pct + '%"></div></div>' +
        '<strong style="text-align:right">' + x.c + '</strong></div>';
    }).join('');
  }

  // ================= KINSHIP SETTINGS & OVERRIDES MODAL =================
  function renderKinshipSettingsRoles(regionPreset, overrides) {
    const groups = {};
    GP.kinship.KINSHIP_ROLES.forEach((r) => {
      if (!groups[r.group]) groups[r.group] = [];
      groups[r.group].push(r);
    });

    const html = Object.keys(groups).map((gName) => {
      const rows = groups[gName].map((r) => {
        const def = regionPreset === 'north' ? r.north : r.south;
        const val = overrides[r.key] || '';
        return '<tr>' +
          '<td>' + S.escapeHtml(r.label) + '</td>' +
          '<td>Mặc định: <strong>' + S.escapeHtml(def) + '</strong></td>' +
          '<td><input class="form-control ks-override-input" data-role-key="' + r.key + '" value="' + S.escapeHtml(val) + '" placeholder="' + S.escapeHtml(def) + '" style="padding:5px 9px;font-size:12.5px"></td>' +
          '</tr>';
      }).join('');
      return '<div class="role-group-title">' + S.escapeHtml(gName) + '</div>' +
        '<table class="role-table"><tbody>' + rows + '</tbody></table>';
    }).join('');

    $('ks-roles-container').innerHTML = html;
  }

  function openKinshipSettingsModal() {
    $('ks-region').value = state.settings.regionPreset || 'south';
    $('ks-cousin-rule').value = state.settings.cousinRule || 'parent_rank';
    renderKinshipSettingsRoles(state.settings.regionPreset, state.settings.kinshipOverrides || {});
    openModal('modal-kinship-settings');
  }

  function saveKinshipSettings() {
    if (isViewOnly()) return;
    const region = $('ks-region').value === 'north' ? 'north' : 'south';
    const cousinRule = $('ks-cousin-rule').value === 'age' ? 'age' : 'parent_rank';
    const overrides = {};
    document.querySelectorAll('.ks-override-input').forEach((inp) => {
      const v = inp.value.trim();
      if (v) overrides[inp.dataset.roleKey] = v;
    });
    state.settings.regionPreset = region;
    state.settings.cousinRule = cousinRule;
    state.settings.kinshipOverrides = overrides;
    persist();
    closeModal('modal-kinship-settings');
    showToast('Đã lưu cài đặt xưng hô.', 'success');
    refreshActiveTab();
    if (selectedMemberId) openProfileDrawer(selectedMemberId);
  }

  // ================= SEARCH =================
  function bindSearch() {
    const input = $('global-search');
    const dd = $('search-dropdown');

    input.addEventListener('input', () => {
      const q = S.normalizeSearch(input.value);
      if (!q) {
        dd.classList.remove('open');
        return;
      }
      const matches = state.members.filter((m) =>
        S.normalizeSearch(m.fullName).includes(q) ||
        S.normalizeSearch(m.nickname).includes(q) ||
        S.normalizeSearch(m.hometown).includes(q)
      ).slice(0, 12);

      if (matches.length === 0) {
        dd.innerHTML = '<div class="search-item" style="color:var(--text-soft)">Không tìm thấy thành viên phù hợp.</div>';
      } else {
        dd.innerHTML = matches.map((m) =>
          '<div class="search-item" data-pick-search="' + m.id + '">' +
          renderAvatarHtml(m, 'avatar-sm') +
          '<div><div style="font-weight:600;font-size:13px">' + S.escapeHtml(m.fullName) + '</div>' +
          '<div class="search-item-meta">' + S.LINEAGE_LABELS[m.lineage] + (m.birthDate.year ? ' • ' + S.formatLifespan(m) : '') + '</div></div></div>'
        ).join('');
      }
      dd.classList.add('open');

      dd.querySelectorAll('[data-pick-search]').forEach((el) => {
        el.addEventListener('click', () => {
          const id = el.dataset.pickSearch;
          dd.classList.remove('open');
          input.value = '';
          if (currentTab !== 'tree') switchTab('tree');
          openProfileDrawer(id);
          renderTree(false);
          renderer.focusMember(id);
        });
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) dd.classList.remove('open');
    });
  }

  function refreshActiveTab() {
    if (currentTab === 'tree') renderTree(false);
    if (currentTab === 'anniversaries') renderAnniversaries();
    if (currentTab === 'kinship') { renderKinshipSelectors(); renderKinshipResult(); }
    if (currentTab === 'stats') renderStats();
  }

  // ================= INIT =================
  function init() {
    urlLocked = GP.storage.isUrlViewOnly();
    cloudMode = Boolean(GP.cloud && GP.cloud.isConfigured());
    const loaded = GP.storage.loadState();
    state = loaded || GP.seed.createSeedData();
    if (!loaded) GP.storage.saveState(state);

    // Tự nhớ chế độ xem (Sơ đồ / Danh sách) riêng theo từng thiết bị
    try {
      const savedMode = global.localStorage.getItem(VIEW_MODE_KEY);
      if (savedMode === 'svg' || savedMode === 'horizontal' || savedMode === 'list') {
        treeViewMode = savedMode;
      } else {
        treeViewMode = global.innerWidth <= 768 ? 'list' : 'horizontal';
      }
    } catch (err) {
      treeViewMode = global.innerWidth <= 768 ? 'list' : 'horizontal';
    }
    document.querySelectorAll('#tree-view-mode .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === treeViewMode);
    });

    renderer = new GP.TreeRenderer($('tree-svg'), {
      onNodeClick: handleNodeClick,
      onToggleCollapse: (id) => {
        // Đồng bộ thu gọn/mở rộng cho cả cặp vợ chồng có chung con
        const myChildIds = new Set(state.parentLinks.filter((p) => p.parentId === id).map((p) => p.childId));
        const coParents = new Set([id]);
        state.parentLinks.forEach((p) => {
          if (myChildIds.has(p.childId)) coParents.add(p.parentId);
        });
        const anyCollapsed = Array.from(coParents).some((pid) => collapsedIds.has(pid));
        if (anyCollapsed) {
          coParents.forEach((pid) => collapsedIds.delete(pid));
        } else {
          collapsedIds.add(id);
        }
        renderTree(false);
      }
    });

    // Navigation tabs (desktop + mobile bottom nav)
    document.querySelectorAll('.nav-tab, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Mobile search toggle
    const mobileSearchBtn = $('btn-mobile-search');
    if (mobileSearchBtn) {
      mobileSearchBtn.addEventListener('click', () => {
        const sw = $('search-wrap');
        if (!sw) return;
        const willOpen = !sw.classList.contains('is-mobile-open');
        sw.classList.toggle('is-mobile-open', willOpen);
        if (willOpen) {
          setTimeout(() => $('global-search').focus(), 60);
        }
      });
    }

    // Lineage filters on Tree
    document.querySelectorAll('#tree-lineage-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tree-lineage-filter .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        treeLineageFilter = btn.dataset.lineage;
        renderTree(true);
      });
    });

    // View mode toggle on Tree (Sơ đồ SVG | Danh sách theo Đời)
    document.querySelectorAll('#tree-view-mode .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tree-view-mode .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        treeViewMode = btn.dataset.view;
        try { global.localStorage.setItem(VIEW_MODE_KEY, treeViewMode); } catch (err) {}
        renderTree(isSvgTreeMode());
      });
    });

    // Lineage filters on Anniversaries
    document.querySelectorAll('#anniv-lineage-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#anniv-lineage-filter .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        annivLineageFilter = btn.dataset.lineage;
        renderAnniversaries();
      });
    });
    $('anniv-window').addEventListener('change', renderAnniversaries);

    // Tree controls
    $('btn-add-member').addEventListener('click', () => openMemberModal(null));
    $('btn-start-quick-kinship').addEventListener('click', () => startQuickKinship(null));
    $('btn-cancel-pick').addEventListener('click', cancelQuickKinship);
    const clearFocusBtn = $('btn-clear-focus-branch');
    if (clearFocusBtn) {
      clearFocusBtn.addEventListener('click', () => {
        focusBranchId = null;
        renderTree(true);
      });
    }
    const collapseGen2Btn = $('btn-collapse-gen2');
    if (collapseGen2Btn) {
      collapseGen2Btn.addEventListener('click', () => {
        const full = GP.treeLayout.computeLayout(state, {
          lineageFilter: treeLineageFilter,
          focusBranchId,
          collapsedIds: new Set()
        });
        collapsedIds.clear();
        full.nodes.forEach((n) => {
          if (n.gen >= 1 && n.hasChildren) {
            collapsedIds.add(n.id);
          }
        });
        renderTree(true);
      });
    }
    $('btn-expand-all').addEventListener('click', () => {
      collapsedIds.clear();
      renderTree(true);
    });
    $('btn-zoom-in').addEventListener('click', () => renderer.zoomBy(1.22));
    $('btn-zoom-out').addEventListener('click', () => renderer.zoomBy(0.82));
    $('btn-zoom-fit').addEventListener('click', () => renderer.fitToScreen());
    $('btn-zoom-root').addEventListener('click', () => {
      if (state.settings.rootPersonId) renderer.focusMember(state.settings.rootPersonId);
    });

    // Lock / View-only toggle
    $('btn-toggle-lock').addEventListener('click', () => {
      if (urlLocked) {
        showToast('Link này đang cố định ở chế độ Chỉ xem (?mode=view).');
        return;
      }
      state.settings.viewOnly = !state.settings.viewOnly;
      persist();
      updateHeaderAndLock();
      showToast(state.settings.viewOnly ? 'Đã khóa sang chế độ Chỉ xem.' : 'Đã mở chế độ Chỉnh sửa.');
    });

    // Profile drawer close
    $('btn-close-drawer').addEventListener('click', () => {
      closeProfileDrawer();
      selectedMemberId = null;
      renderTree(false);
    });

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.remove('open');
      });
    });

    // Member form events
    $('fm-isDeceased').addEventListener('change', toggleDeathFields);
    $('fm-gender').addEventListener('change', () => updateAvatarPreview(pendingAvatarDataUrl, $('fm-fullName').value, $('fm-gender').value));
    $('fm-fullName').addEventListener('input', () => updateAvatarPreview(pendingAvatarDataUrl, $('fm-fullName').value, $('fm-gender').value));
    $('fm-avatar-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const resultUrl = await processAvatarFile(file, $('fm-fullName').value || 'thanh_vien');
        if (resultUrl) {
          pendingAvatarDataUrl = resultUrl;
          updateAvatarPreview(pendingAvatarDataUrl, $('fm-fullName').value, $('fm-gender').value);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    const lbAvatarInput = $('lightbox-avatar-file');
    if (lbAvatarInput) {
      lbAvatarInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file || !lightboxMemberId || isViewOnly()) return;
        const m = getMember(lightboxMemberId);
        if (!m) return;
        try {
          const resultUrl = await processAvatarFile(file, m.fullName);
          if (!resultUrl) return;
          m.avatar = resultUrl;
          persist();
          openPhotoLightbox(m.id);
          openProfileDrawer(m.id);
          refreshActiveTab();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    $('fm-avatar-clear').addEventListener('click', () => {
      pendingAvatarDataUrl = '';
      $('fm-avatar-file').value = '';
      updateAvatarPreview('', $('fm-fullName').value, $('fm-gender').value);
    });
    $('form-member').addEventListener('submit', saveMemberForm);

    // Relation form events
    const frSearch = $('fr-search');
    if (frSearch) {
      frSearch.addEventListener('input', () => renderRelationTargetOptions(frSearch.value));
    }
    const frTarget = $('fr-target-id');
    if (frTarget) {
      frTarget.addEventListener('change', updateRelationSmartBox);
    }
    $('form-relation').addEventListener('submit', saveRelationForm);
    $('btn-rel-create-new').addEventListener('click', () => {
      const smartChk = $('fr-smart-auto');
      pendingRelationCreateNew = {
        sourceId: $('fr-source-id').value,
        kind: $('fr-kind').value,
        unionStatus: $('fr-union-status').value,
        unionOrder: $('fr-union-order').value,
        linkType: $('fr-link-type').value,
        unionId: $('fr-union-id').value,
        autoLinkCo: smartChk ? smartChk.checked : true
      };
      const src = getMember(pendingRelationCreateNew.sourceId);
      closeModal('modal-relation');
      let autoLineage = 'paternal';
      if (pendingRelationCreateNew.kind === 'spouse') {
        autoLineage = 'inlaw';
      } else if (pendingRelationCreateNew.kind === 'child') {
        const pIds = [pendingRelationCreateNew.sourceId];
        if (pendingRelationCreateNew.unionId) {
          const u = state.unions.find((x) => x.id === pendingRelationCreateNew.unionId);
          if (u) pIds.push(u.partner1Id === pendingRelationCreateNew.sourceId ? u.partner2Id : u.partner1Id);
        }
        autoLineage = inferChildLineage(pIds);
      } else if (pendingRelationCreateNew.kind === 'parent') {
        autoLineage = src && src.lineage !== 'inlaw' && src.lineage !== 'both' ? src.lineage : 'paternal';
      }
      openMemberModal(null, { lineage: autoLineage });
    });

    // Kinship tab events
    $('kinship-select-a').addEventListener('change', renderKinshipResult);
    $('kinship-select-b').addEventListener('change', renderKinshipResult);
    $('btn-kinship-swap').addEventListener('click', () => {
      const a = $('kinship-select-a').value;
      const b = $('kinship-select-b').value;
      $('kinship-select-a').value = b;
      $('kinship-select-b').value = a;
      renderKinshipResult();
    });
    $('btn-kinship-from-root').addEventListener('click', () => {
      if (state.settings.rootPersonId) {
        $('kinship-select-a').value = state.settings.rootPersonId;
        renderKinshipResult();
      }
    });
    $('btn-kinship-customize').addEventListener('click', openKinshipSettingsModal);

    // Kinship settings modal
    $('btn-open-kinship-settings').addEventListener('click', openKinshipSettingsModal);
    $('ks-region').addEventListener('change', () => {
      const curOverrides = {};
      document.querySelectorAll('.ks-override-input').forEach((inp) => {
        if (inp.value.trim()) curOverrides[inp.dataset.roleKey] = inp.value.trim();
      });
      renderKinshipSettingsRoles($('ks-region').value, curOverrides);
    });
    $('btn-reset-kinship-overrides').addEventListener('click', () => {
      renderKinshipSettingsRoles($('ks-region').value, {});
    });
    $('btn-save-kinship-settings').addEventListener('click', saveKinshipSettings);

    // Data modal
    $('btn-open-data').addEventListener('click', () => {
      $('data-family-name').value = state.settings.familyName || '';
      openModal('modal-data');
    });
    $('btn-save-family-name').addEventListener('click', () => {
      state.settings.familyName = $('data-family-name').value.trim() || 'Gia Phả Nội – Ngoại';
      persist();
      updateHeaderAndLock();
      showToast('Đã đổi tên gia phả.', 'success');
    });
    $('btn-export-json').addEventListener('click', () => {
      const fname = GP.storage.exportJSON(state);
      showToast('Đã tải xuống ' + fname, 'success');
    });
    $('input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const imported = await GP.storage.importJSON(file);
        state = imported;
        collapsedIds.clear();
        highlightPathIds = [];
        selectedMemberId = null;
        closeProfileDrawer();
        persist();
        updateHeaderAndLock();
        closeModal('modal-data');
        switchTab('tree');
        renderTree(true);
        showToast('Đã nhập dữ liệu gia phả thành công (' + state.members.length + ' thành viên).', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
      e.target.value = '';
    });
    $('btn-export-png').addEventListener('click', async () => {
      try {
        closeModal('modal-data');
        if (currentTab !== 'tree') switchTab('tree');
        await new Promise((r) => setTimeout(r, 80));
        const fname = await GP.exporter.exportTreeAsPNG($('tree-svg'), lastLayout.bounds, state.settings.familyName);
        showToast('Đã xuất ảnh ' + fname, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    $('btn-print-pdf').addEventListener('click', () => {
      closeModal('modal-data');
      if (currentTab !== 'tree') switchTab('tree');
      GP.exporter.printTreePDF($('tree-svg'), lastLayout.bounds, state.settings.familyName);
    });
    const normBtn = $('btn-normalize-lineages');
    if (normBtn) {
      normBtn.addEventListener('click', () => {
        if (isViewOnly()) return;
        const res = normalizeAllLineages();
        if (res.fixed.length === 0) {
          showToast('Tất cả thành viên có cha/mẹ đều đã đúng nhánh Nội/Ngoại!', 'success');
        } else {
          persist();
          refreshActiveTab();
          if (selectedMemberId) openProfileDrawer(selectedMemberId);
          showToast('Đã chuẩn hóa nhánh cho ' + res.fixed.length + ' thành viên: ' + res.fixed.join(', '), 'success');
        }
      });
    }
    $('btn-restore-seed').addEventListener('click', () => {
      if (!confirm('Khôi phục dữ liệu mẫu 4 đời? Dữ liệu hiện tại sẽ bị thay thế.')) return;
      state = GP.seed.createSeedData();
      collapsedIds.clear();
      highlightPathIds = [];
      selectedMemberId = null;
      closeProfileDrawer();
      persist();
      updateHeaderAndLock();
      closeModal('modal-data');
      renderTree(true);
      showToast('Đã nạp lại dữ liệu mẫu.', 'success');
    });
    $('btn-clear-empty').addEventListener('click', () => {
      if (!confirm('Xóa toàn bộ dữ liệu mẫu để bắt đầu cây trống mới? (Hãy xuất JSON trước nếu muốn giữ lại)')) return;
      state = GP.seed.createEmptyData();
      collapsedIds.clear();
      highlightPathIds = [];
      selectedMemberId = null;
      closeProfileDrawer();
      persist();
      updateHeaderAndLock();
      closeModal('modal-data');
      renderTree(true);
      showToast('Đã tạo cây trống mới.', 'success');
    });

    bindSearch();
    updateHeaderAndLock();
    renderTree(true);

    // Kết nối Firebase Cloud Firestore + Auth + Màn hình khóa riêng tư
    if (cloudMode) {
      const gate = $('privacy-gate');
      const gateErr = $('gate-error');
      const gatePass = $('gate-passcode');
      const gateForm = $('form-privacy-gate');
      const gateAdminBtn = $('btn-gate-admin-login');
      const gateDivider = $('gate-admin-divider');
      const gateSubtitle = $('gate-subtitle');
      const gatePassLabel = $('gate-pass-label');
      const gateSubmitBtn = $('btn-gate-submit');
      let awaitingAdminSetup = false;
      let hasInitialCloudFit = false;

      function showGateError(msg) {
        if (!gateErr) return;
        if (!msg) { gateErr.style.display = 'none'; gateErr.textContent = ''; return; }
        gateErr.textContent = msg;
        gateErr.style.display = 'block';
      }

      function showGate(mode) {
        if (!gate) return;
        showGateError('');
        gate.style.display = 'flex';
        if (mode === 'setup') {
          awaitingAdminSetup = true;
          if (gateSubtitle) gateSubtitle.textContent = 'Kích hoạt bảo mật lần đầu: nhập mật khẩu gia đình để chuyển toàn bộ dữ liệu sang kho riêng tư và xóa bản công khai cũ.';
          if (gatePassLabel) gatePassLabel.textContent = 'Đặt / xác nhận mật khẩu gia đình';
          if (gateSubmitBtn) gateSubmitBtn.textContent = 'Kích hoạt & Chuyển dữ liệu';
          if (gateAdminBtn) gateAdminBtn.style.display = 'none';
          if (gateDivider) gateDivider.style.display = 'none';
        } else {
          awaitingAdminSetup = false;
          if (gateSubtitle) gateSubtitle.textContent = 'Trang riêng tư chỉ dành cho thành viên trong gia đình.';
          if (gatePassLabel) gatePassLabel.textContent = 'Mật khẩu gia đình (Chỉ xem)';
          if (gateSubmitBtn) gateSubmitBtn.textContent = 'Mở khóa xem gia phả';
          if (gateAdminBtn) gateAdminBtn.style.display = 'inline-flex';
          if (gateDivider) gateDivider.style.display = 'flex';
        }
        if (gatePass) gatePass.value = '';
      }

      function hideGate() {
        if (gate) gate.style.display = 'none';
        awaitingAdminSetup = false;
        showGateError('');
      }

      // Khóa ngay màn hình khi chưa xác thực
      showGate('locked');

      if (gateForm) {
        gateForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const pass = gatePass ? gatePass.value : '';
          showGateError('');
          if (gateSubmitBtn) gateSubmitBtn.disabled = true;
          try {
            if (awaitingAdminSetup) {
              const res = await GP.cloud.activatePrivateVault(pass, state);
              if (!res.ok) {
                showGateError(res.error);
              } else {
                hideGate();
                showToast('Đã kích hoạt kho bảo mật (' + res.memberCount + ' thành viên) & xóa bản công khai cũ!', 'success');
              }
            } else {
              const res = await GP.cloud.unlockWithPasscode(pass);
              if (!res.ok) {
                showGateError(res.error);
              } else {
                hideGate();
                showToast('Đã mở khóa chế độ Chỉ xem.', 'success');
              }
            }
          } finally {
            if (gateSubmitBtn) gateSubmitBtn.disabled = false;
          }
        });
      }

      if (gateAdminBtn) {
        gateAdminBtn.addEventListener('click', async () => {
          showGateError('');
          const res = await GP.cloud.signInWithGoogle();
          if (!res.ok) showGateError(res.error);
        });
      }

      const authBtn = $('btn-cloud-auth');
      if (authBtn) {
        authBtn.addEventListener('click', async () => {
          if (cloudIsAdmin) {
            hasInitialCloudFit = false;
            await GP.cloud.signOut();
            showGate('locked');
            showToast('Đã đăng xuất và khóa trang.');
          } else {
            hasInitialCloudFit = false;
            GP.cloud.lockViewerSession();
            showGate('locked');
          }
        });
      }

      GP.cloud.init({
        onAuthChange: async ({ isAdmin, rejected, needsAdminSetup, unlockedByPass }) => {
          cloudIsAdmin = Boolean(isAdmin);
          if (rejected) {
            showGate('locked');
            showGateError('Tài khoản này không có quyền quản trị. Hãy dùng mật khẩu gia đình để xem.');
          } else if (cloudIsAdmin) {
            if (needsAdminSetup) {
              showGate('setup');
            } else {
              hideGate();
              showToast('Đã đăng nhập Quản trị viên.', 'success');
            }
          } else if (unlockedByPass) {
            hideGate();
          } else {
            showGate('locked');
          }
          updateHeaderAndLock();
        },
        onAccessDenied: () => {
          showGate('locked');
          showGateError('Phiên xem đã hết hạn hoặc mật khẩu đã đổi.');
        },
        onCloudData: async (cloudState, info) => {
          cloudHasDoc = Boolean(info && info.exists);
          if (cloudState) {
            isApplyingCloudUpdate = true;
            state = cloudState;
            GP.storage.saveState(state);
            isApplyingCloudUpdate = false;
            updateHeaderAndLock();
            refreshActiveTab();
            if (!hasInitialCloudFit && currentTab === 'tree' && isSvgTreeMode()) {
              hasInitialCloudFit = true;
              requestAnimationFrame(() => {
                if (global.innerWidth <= 768 && state.settings.rootPersonId) {
                  renderer.focusMember(state.settings.rootPersonId, 0.78);
                } else {
                  renderer.fitToScreen();
                }
              });
            }
            if (selectedMemberId && getMember(selectedMemberId)) {
              openProfileDrawer(selectedMemberId);
            }
          }
        },
        onSyncStatus: (kind, text) => {
          cloudStatusText = text || '';
          updateHeaderAndLock();
        }
      });
    }

    window.addEventListener('resize', () => {
      updateHeaderAndLock();
      if (currentTab === 'tree' && isSvgTreeMode() && lastLayout) {
        if (global.innerWidth <= 768 && state.settings.rootPersonId) {
          renderer.focusMember(state.settings.rootPersonId, 0.78);
        } else {
          renderer.fitToScreen();
        }
      }
    });
  }

  // Export cho debug / automated verification
  GP.getState = () => state;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
