/**
 * Gia Phả 2 Bên Nội – Ngoại
 * tree-renderer.js — Vẽ SVG sắc nét, kéo thả Pan, Zoom, chọn nhanh A->B & tô sáng đường nối
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  const LINEAGE_COLORS = {
    paternal: '#9E2A2B',
    maternal: '#3F6A58',
    both: '#C49A5C',
    inlaw: '#8C7A6B'
  };

  function TreeRenderer(svgElement, callbacks) {
    this.svg = svgElement;
    this.callbacks = callbacks || {};
    this.scale = 1;
    this.tx = 0;
    this.ty = 0;
    this.layout = null;
    this.selectedId = null;
    this.kinshipPickAId = null;
    this.highlightIds = new Set();
    this.isPanning = false;
    this.panStart = null;
    this.movedDistance = 0;

    // Nhóm gốc có transform
    this.defs = el('defs', {}, this.svg);
    this.clipGroup = el('g', { class: 'avatar-clips' }, this.defs);
    this.viewport = el('g', { class: 'tree-viewport' }, this.svg);
    this.layerLabels = el('g', { class: 'layer-labels' }, this.viewport);
    this.layerEdges = el('g', { class: 'layer-edges' }, this.viewport);
    this.layerNodes = el('g', { class: 'layer-nodes' }, this.viewport);

    // Tạo shadow filter nhẹ cho node card
    const filter = el('filter', { id: 'card-shadow', x: '-8%', y: '-8%', width: '116%', height: '124%' }, this.defs);
    el('feDropShadow', { dx: '0', dy: '2', stdDeviation: '3', 'flood-color': '#2A211C', 'flood-opacity': '0.08' }, filter);

    this._bindEvents();
  }

  TreeRenderer.prototype._bindEvents = function () {
    const svg = this.svg;

    const getPoint = (e) => {
      if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      return { x: e.clientX, y: e.clientY };
    };

    const getPinch = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return {
        dist: Math.hypot(dx, dy),
        mx: (touches[0].clientX + touches[1].clientX) / 2,
        my: (touches[0].clientY + touches[1].clientY) / 2
      };
    };

    this.pinchState = null;

    const onDown = (e) => {
      if (e.touches && e.touches.length === 2) {
        const p = getPinch(e.touches);
        this.isPanning = false;
        this.panStart = null;
        this.movedDistance = 999;
        this.pinchState = { dist: p.dist, scale: this.scale };
        return;
      }
      // Bỏ qua nếu bấm vào nút collapse
      if (e.target && e.target.closest && e.target.closest('.node-collapse-btn')) return;
      if (e.type === 'mousedown' && e.button !== 0) return;
      const pt = getPoint(e);
      this.isPanning = true;
      this.movedDistance = 0;
      this.panStart = { x: pt.x, y: pt.y, tx: this.tx, ty: this.ty };
      svg.classList.add('is-panning');
    };

    const onMove = (e) => {
      if (e.touches && e.touches.length === 2 && this.pinchState) {
        const p = getPinch(e.touches);
        if (this.pinchState.dist > 10) {
          const rect = svg.getBoundingClientRect();
          const cx = p.mx - rect.left;
          const cy = p.my - rect.top;
          const nextScale = this.pinchState.scale * (p.dist / this.pinchState.dist);
          this.zoomAt(cx, cy, nextScale);
        }
        this.movedDistance = 999;
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (!this.isPanning || !this.panStart) return;
      const pt = getPoint(e);
      const dx = pt.x - this.panStart.x;
      const dy = pt.y - this.panStart.y;
      this.movedDistance += Math.abs(dx) + Math.abs(dy);
      this.tx = this.panStart.tx + dx;
      this.ty = this.panStart.ty + dy;
      this._applyTransform();
      if (e.cancelable) e.preventDefault();
    };

    const onUp = (e) => {
      if (e && e.touches && e.touches.length < 2) {
        this.pinchState = null;
      }
      if (!this.isPanning) return;
      this.isPanning = false;
      this.panStart = null;
      svg.classList.remove('is-panning');
    };

    const onWheel = (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoomAt(mx, my, this.scale * factor);
    };

    svg.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    svg.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    svg.addEventListener('wheel', onWheel, { passive: false });
  };

  TreeRenderer.prototype._applyTransform = function () {
    this.viewport.setAttribute('transform', 'translate(' + this.tx + ' ' + this.ty + ') scale(' + this.scale + ')');
  };

  TreeRenderer.prototype.zoomAt = function (cx, cy, nextScale) {
    const s = Math.max(0.12, Math.min(2.4, nextScale));
    const ratio = s / this.scale;
    this.tx = cx - (cx - this.tx) * ratio;
    this.ty = cy - (cy - this.ty) * ratio;
    this.scale = s;
    this._applyTransform();
  };

  TreeRenderer.prototype.zoomBy = function (factor) {
    const rect = this.svg.getBoundingClientRect();
    this.zoomAt(rect.width / 2, rect.height / 2, this.scale * factor);
  };

  TreeRenderer.prototype.fitToScreen = function () {
    if (!this.layout || !this.layout.bounds) return;
    const rect = this.svg.getBoundingClientRect();
    const cw = rect.width || 900;
    const ch = rect.height || 580;
    const b = this.layout.bounds;
    const pad = 28;
    const sx = (cw - pad * 2) / b.width;
    const sy = (ch - pad * 2) / b.height;
    this.scale = Math.max(0.12, Math.min(1.15, Math.min(sx, sy)));
    this.tx = (cw - b.width * this.scale) / 2;
    this.ty = (ch - b.height * this.scale) / 2;
    this._applyTransform();
  };

  TreeRenderer.prototype.focusMember = function (memberId, targetScale) {
    if (!this.layout) return;
    const node = this.layout.nodes.find((n) => n.id === memberId);
    if (!node) return;
    const rect = this.svg.getBoundingClientRect();
    const cw = rect.width || 900;
    const ch = rect.height || 580;
    const defaultMin = cw <= 768 ? 0.78 : 0.92;
    this.scale = typeof targetScale === 'number' ? targetScale : Math.max(this.scale, defaultMin);
    const nx = node.x + node.width / 2;
    const ny = node.y + node.height / 2;
    this.tx = cw / 2 - nx * this.scale;
    this.ty = ch / 2 - ny * this.scale;
    this._applyTransform();
  };

  TreeRenderer.prototype.render = function (layout, uiState) {
    this.layout = layout;
    const st = uiState || {};
    this.selectedId = st.selectedId || null;
    this.kinshipPickAId = st.kinshipPickAId || null;
    this.highlightIds = new Set(st.highlightIds || []);

    this.clipGroup.innerHTML = '';
    this.layerLabels.innerHTML = '';
    this.layerEdges.innerHTML = '';
    this.layerNodes.innerHTML = '';

    // 1. Nhãn thế hệ (Dọc: bên trái; Ngang: trên đầu mỗi cột)
    const isHorizontal = layout.orientation === 'horizontal';
    (layout.genLabels || []).forEach((gl) => {
      if (isHorizontal) {
        const text = el('text', {
          x: gl.x,
          y: gl.y,
          'text-anchor': 'middle',
          fill: '#9C8A7A',
          'font-size': '12',
          'font-weight': '700',
          'font-family': 'Be Vietnam Pro, sans-serif',
          class: 'gen-label'
        }, this.layerLabels);
        text.textContent = gl.label;

        if (gl.sepX !== null && gl.sepX !== undefined) {
          el('line', {
            x1: gl.sepX,
            y1: 48,
            x2: gl.sepX,
            y2: Math.max(80, layout.bounds.height - 20),
            stroke: '#ECE3D6',
            'stroke-width': '1',
            'stroke-dasharray': '4 6'
          }, this.layerLabels);
        }
      } else {
        const text = el('text', {
          x: 16,
          y: gl.y + 4,
          fill: '#9C8A7A',
          'font-size': '11',
          'font-weight': '600',
          'font-family': 'Be Vietnam Pro, sans-serif',
          class: 'gen-label'
        }, this.layerLabels);
        text.textContent = gl.label;

        el('line', {
          x1: 60,
          y1: gl.y,
          x2: layout.bounds.width - 24,
          y2: gl.y,
          stroke: '#ECE3D6',
          'stroke-width': '1',
          'stroke-dasharray': '4 6'
        }, this.layerLabels);
      }
    });

    function buildRoundedPath(points, radius) {
      if (!points || points.length === 0) return '';
      if (points.length === 1) return 'M ' + points[0].x + ' ' + points[0].y;
      let d = 'M ' + points[0].x + ' ' + points[0].y;
      for (let i = 1; i < points.length - 1; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        const p2 = points[i + 1];
        const v1x = p1.x - p0.x;
        const v1y = p1.y - p0.y;
        const v2x = p2.x - p1.x;
        const v2y = p2.y - p1.y;
        const len1 = Math.hypot(v1x, v1y);
        const len2 = Math.hypot(v2x, v2y);
        if (len1 < 0.5 || len2 < 0.5) {
          d += ' L ' + p1.x + ' ' + p1.y;
          continue;
        }
        const r = Math.min(radius, len1 / 2, len2 / 2);
        const ax = p1.x - (v1x / len1) * r;
        const ay = p1.y - (v1y / len1) * r;
        const bx = p1.x + (v2x / len2) * r;
        const by = p1.y + (v2y / len2) * r;
        d += ' L ' + ax + ' ' + ay + ' Q ' + p1.x + ' ' + p1.y + ' ' + bx + ' ' + by;
      }
      const last = points[points.length - 1];
      d += ' L ' + last.x + ' ' + last.y;
      return d;
    }

    // 2. Đường nối
    const hasHighlight = this.highlightIds.size >= 2;
    (layout.edges || []).forEach((edge) => {
      let isEdgeHighlighted = false;
      if (hasHighlight) {
        if (edge.type === 'union') {
          isEdgeHighlighted = this.highlightIds.has(edge.fromId) && this.highlightIds.has(edge.toId);
        } else if (edge.type === 'parent-child') {
          isEdgeHighlighted = this.highlightIds.has(edge.toId) && edge.fromIds.some((pid) => this.highlightIds.has(pid));
        }
      }

      let stroke = '#B9A999';
      let strokeWidth = '1.8';
      let dash = '';
      if (edge.type === 'union') {
        stroke = edge.status === 'divorced' ? '#9C6D6D' : '#9E2A2B';
        strokeWidth = edge.status === 'divorced' ? '1.8' : '2.2';
        if (edge.status === 'divorced') dash = '5 4';
        if (edge.status === 'widowed') stroke = '#7A6860';
      } else {
        if (edge.lineage === 'paternal') stroke = '#C99595';
        else if (edge.lineage === 'maternal') stroke = '#7CA694';
        else if (edge.lineage === 'both') stroke = '#C4A068';
        if (edge.linkType === 'adopted' || edge.linkType === 'step') {
          dash = '5 4';
          stroke = '#8B9A8E';
        }
      }

      if (isEdgeHighlighted) {
        stroke = '#C49A5C';
        strokeWidth = '4';
        dash = '';
      }

      const dAttr = edge.type === 'parent-child'
        ? buildRoundedPath(edge.points, 9)
        : 'M ' + edge.points[0].x + ' ' + edge.points[0].y + ' L ' + edge.points[1].x + ' ' + edge.points[1].y;
      const attrs = {
        d: dAttr,
        fill: 'none',
        stroke,
        'stroke-width': strokeWidth,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: hasHighlight && !isEdgeHighlighted ? '0.28' : '0.92'
      };
      if (dash) attrs['stroke-dasharray'] = dash;
      const lineEl = el('path', attrs, this.layerEdges);
      const tip = el('title', {}, lineEl);
      if (edge.type === 'union') {
        tip.textContent = edge.status === 'divorced' ? 'Đã ly hôn' : (edge.status === 'widowed' ? 'Vợ/chồng (một người đã mất)' : 'Đang kết hôn');
      } else {
        tip.textContent = edge.linkType === 'adopted' ? 'Con nuôi' : (edge.linkType === 'step' ? 'Con riêng' : 'Con ruột');
      }

      // Ký hiệu nhỏ cho ly hôn / kết hôn (hoạt động đúng cho cả nối ngang và nối dọc)
      if (edge.type === 'union' && edge.points.length === 2) {
        const mx = (edge.points[0].x + edge.points[1].x) / 2;
        const my = (edge.points[0].y + edge.points[1].y) / 2;
        if (edge.status === 'divorced') {
          const t = el('text', {
            x: mx,
            y: my + 4,
            'text-anchor': 'middle',
            'font-size': '11',
            'font-weight': '700',
            fill: '#9C6D6D',
            'font-family': 'Be Vietnam Pro, sans-serif'
          }, this.layerEdges);
          t.textContent = '×';
          el('title', {}, t).textContent = 'Đã ly hôn';
        } else {
          const dot = el('circle', {
            cx: mx,
            cy: my,
            r: '3.2',
            fill: isEdgeHighlighted ? '#C49A5C' : (edge.status === 'widowed' ? '#7A6860' : '#9E2A2B')
          }, this.layerEdges);
          el('title', {}, dot).textContent = edge.status === 'widowed' ? 'Góa' : 'Đang kết hôn';
        }
      }
    });

    // 3. Các thẻ thành viên (nodes)
    (layout.nodes || []).forEach((node) => {
      const m = node.member;
      const isSelected = node.id === this.selectedId;
      const isPickA = node.id === this.kinshipPickAId;
      const isHL = this.highlightIds.has(node.id);
      const accent = LINEAGE_COLORS[m.lineage] || '#8C7A6B';

      const g = el('g', {
        transform: 'translate(' + node.x + ' ' + node.y + ')',
        class: 'tree-node' + (isSelected ? ' is-selected' : '') + (isPickA ? ' is-pick-a' : '') + (isHL ? ' is-highlight' : ''),
        opacity: hasHighlight && !isHL ? '0.45' : '1',
        style: 'cursor:pointer'
      }, this.layerNodes);

      // Khung thẻ chính
      const borderColor = isPickA
        ? '#9E2A2B'
        : isHL
          ? '#C49A5C'
          : isSelected
            ? accent
            : (m.isDeceased ? '#CFC4B8' : '#E3D9CB');
      const strokeW = isPickA || isHL || isSelected ? '2.5' : '1.2';

      el('rect', {
        x: 0,
        y: 0,
        width: node.width,
        height: node.height,
        rx: 12,
        ry: 12,
        fill: m.isDeceased ? '#F7F2EC' : '#FFFDF9',
        stroke: borderColor,
        'stroke-width': strokeW,
        filter: 'url(#card-shadow)'
      }, g);

      // Thanh màu nhánh bên trái
      el('rect', {
        x: 0,
        y: 12,
        width: 4.5,
        height: node.height - 24,
        rx: 2,
        fill: accent
      }, g);

      // Clip path cho ảnh đại diện (tự co gọn khi node.height <= 78)
      const isCompact = node.height <= 78;
      const avR = isCompact ? 19 : 21;
      const avCx = isCompact ? 30 : 32;
      const avCy = node.height / 2;
      const textX = isCompact ? 56 : 61;

      const clipId = 'av_clip_' + node.id;
      const cp = el('clipPath', { id: clipId }, this.clipGroup);
      el('circle', { cx: avCx, cy: avCy, r: avR }, cp);

      if (m.avatar) {
        el('circle', { cx: avCx, cy: avCy, r: avR + 1, fill: '#EAE0D3' }, g);
        el('image', {
          href: m.avatar,
          x: avCx - avR,
          y: avCy - avR,
          width: avR * 2,
          height: avR * 2,
          preserveAspectRatio: 'xMidYMid slice',
          'clip-path': 'url(#' + clipId + ')'
        }, g);
      } else {
        const avBg = m.gender === 'female' ? '#F3DFDA' : '#DCE6E1';
        const avText = m.gender === 'female' ? '#8E3B3B' : '#2E594A';
        el('circle', { cx: avCx, cy: avCy, r: avR, fill: avBg }, g);
        const initials = el('text', {
          x: avCx,
          y: avCy + 4.5,
          'text-anchor': 'middle',
          fill: avText,
          'font-size': isCompact ? '12' : '13',
          'font-weight': '700',
          'font-family': 'Be Vietnam Pro, sans-serif'
        }, g);
        initials.textContent = GP.schema.getInitials(m.fullName);
      }

      // Tên thành viên — tự xuống 2 dòng cân đối cho tên dài (không bị cắt chữ!)
      el('title', {}, g).textContent = m.fullName + (m.nickname ? ' (' + m.nickname + ')' : '');
      const wrapNameLines = (str, maxChars) => {
        const clean = String(str || '').trim();
        if (clean.length <= maxChars) return [clean];
        const words = clean.split(/\s+/);
        let line1 = '';
        let i = 0;
        while (i < words.length) {
          const next = line1 ? (line1 + ' ' + words[i]) : words[i];
          if (next.length <= maxChars || !line1) {
            line1 = next;
            i++;
          } else {
            break;
          }
        }
        let line2 = words.slice(i).join(' ');
        if (!line2) return [line1];
        if (line2.length > maxChars + 1) line2 = line2.slice(0, maxChars) + '…';
        return [line1, line2];
      };
      const nameLines = wrapNameLines(m.fullName, 19);
      const isTwoLines = nameLines.length >= 2;
      if (isTwoLines) {
        nameLines.forEach((ln, idx) => {
          const elLn = el('text', {
            x: textX,
            y: isCompact ? (idx === 0 ? 22 : 35) : (idx === 0 ? 25 : 40),
            fill: '#2A211C',
            'font-size': isCompact ? '11.5' : '12',
            'font-weight': '700',
            'font-family': 'Be Vietnam Pro, sans-serif'
          }, g);
          elLn.textContent = ln;
        });
      } else {
        const nameEl = el('text', {
          x: textX,
          y: isCompact ? 26 : 30,
          fill: '#2A211C',
          'font-size': isCompact ? '12' : '12.5',
          'font-weight': '700',
          'font-family': 'Be Vietnam Pro, sans-serif'
        }, g);
        nameEl.textContent = nameLines[0];
      }

      // Dòng năm sinh / mất hoặc biệt danh
      const life = GP.schema.formatLifespan(m);
      const subText = (m.nickname ? m.nickname : GP.schema.LINEAGE_LABELS[m.lineage] || '');
      const subShort = subText.length > 21 ? subText.slice(0, 20) + '…' : subText;
      const nickEl = el('text', {
        x: textX,
        y: isCompact ? (isTwoLines ? 49 : 44) : (isTwoLines ? 57 : 48),
        fill: '#6D5E53',
        'font-size': isCompact ? '10' : '10.5',
        'font-family': 'Be Vietnam Pro, sans-serif'
      }, g);
      nickEl.textContent = subShort;

      const lifeEl = el('text', {
        x: textX,
        y: isCompact ? (isTwoLines ? 63 : 59) : (isTwoLines ? 72 : 65),
        fill: m.isDeceased ? '#8C624A' : '#8C7D70',
        'font-size': isCompact ? '9.8' : '10.2',
        'font-weight': m.isDeceased ? '600' : '400',
        'font-family': 'Be Vietnam Pro, sans-serif'
      }, g);
      lifeEl.textContent = (m.isDeceased ? '✦ ' : '') + (life || (m.isDeceased ? 'Đã mất' : 'Đang sống'));

      // Badge "Góc nhìn" cho rootPersonId
      if (node.isRoot) {
        el('rect', {
          x: node.width - 42,
          y: -9,
          width: 38,
          height: 16,
          rx: 8,
          fill: '#C49A5C'
        }, g);
        const rt = el('text', {
          x: node.width - 23,
          y: 2.5,
          'text-anchor': 'middle',
          fill: '#FFFDF9',
          'font-size': '8.5',
          'font-weight': '700',
          'font-family': 'Be Vietnam Pro, sans-serif'
        }, g);
        rt.textContent = 'Gốc';
      }

      // Badge chọn Người A khi đang trong chế độ chọn nhanh xưng hô
      if (isPickA) {
        el('rect', {
          x: 6,
          y: -9,
          width: 58,
          height: 16,
          rx: 8,
          fill: '#9E2A2B'
        }, g);
        const pt = el('text', {
          x: 35,
          y: 2.5,
          'text-anchor': 'middle',
          fill: '#FFFDF9',
          'font-size': '8.5',
          'font-weight': '700',
          'font-family': 'Be Vietnam Pro, sans-serif'
        }, g);
        pt.textContent = 'Người A';
      }

      // Sự kiện click chọn node (chỉ bắn nếu không phải đang kéo thả pan)
      g.addEventListener('click', (e) => {
        if (this.movedDistance > 6) return;
        e.stopPropagation();
        if (this.callbacks.onNodeClick) this.callbacks.onNodeClick(node.id);
      });

      // Nút thu gọn / mở rộng nhánh nếu có con (hiện +N khi đang thu gọn và có con cháu ẩn)
      if (node.hasChildren) {
        const btnX = isHorizontal ? node.width : (node.width / 2);
        const btnY = isHorizontal ? (node.height / 2) : node.height;
        const hiddenCount = node.hiddenDescendantCount || 0;
        const showCountPill = node.isCollapsed && hiddenCount > 0;

        const btn = el('g', {
          class: 'node-collapse-btn',
          transform: 'translate(' + btnX + ' ' + btnY + ')',
          style: 'cursor:pointer'
        }, g);
        el('title', {}, btn).textContent = node.isCollapsed
          ? (hiddenCount > 0 ? 'Mở rộng nhánh con (' + hiddenCount + ' người đang ẩn)' : 'Mở rộng nhánh con')
          : 'Thu gọn nhánh con';

        if (showCountPill) {
          const label = '+' + hiddenCount;
          const pillW = Math.max(24, label.length * 7 + 10);
          el('rect', {
            x: -pillW / 2,
            y: -9,
            width: pillW,
            height: 18,
            rx: 9,
            ry: 9,
            fill: '#9E2A2B',
            stroke: '#FFFDF9',
            'stroke-width': '1.4'
          }, btn);
          const sign = el('text', {
            x: 0,
            y: 3.8,
            'text-anchor': 'middle',
            fill: '#FFFDF9',
            'font-size': '10.5',
            'font-weight': '700',
            'font-family': 'Be Vietnam Pro, sans-serif'
          }, btn);
          sign.textContent = label;
        } else {
          el('circle', {
            cx: 0,
            cy: 0,
            r: 9,
            fill: node.isCollapsed ? '#9E2A2B' : '#FFFDF9',
            stroke: '#9E2A2B',
            'stroke-width': '1.4'
          }, btn);
          const sign = el('text', {
            x: 0,
            y: 4,
            'text-anchor': 'middle',
            fill: node.isCollapsed ? '#FFFDF9' : '#9E2A2B',
            'font-size': '13',
            'font-weight': '700',
            'font-family': 'Be Vietnam Pro, sans-serif'
          }, btn);
          sign.textContent = node.isCollapsed ? '+' : '−';
        }
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.callbacks.onToggleCollapse) this.callbacks.onToggleCollapse(node.id);
        });
      }
    });
  };

  GP.TreeRenderer = TreeRenderer;
})(window);
