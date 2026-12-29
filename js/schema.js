/**
 * Gia Phả 2 Bên Nội – Ngoại
 * schema.js — Mô hình dữ liệu chuẩn, hàm tạo đối tượng, định dạng ngày & kiểm tra JSON
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  function uid(prefix) {
    const p = prefix || 'id';
    return p + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function createPartialDate(input) {
    if (!input) return { year: null, month: null, day: null };
    const toInt = (v) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? n : null;
    };
    const year = toInt(input.year);
    let month = toInt(input.month);
    let day = toInt(input.day);
    if (month !== null && (month < 1 || month > 12)) month = null;
    if (day !== null && (day < 1 || day > 31)) day = null;
    return { year, month, day };
  }

  function createMember(data) {
    const d = data || {};
    return {
      id: d.id || uid('m'),
      fullName: String(d.fullName || '').trim() || 'Chưa đặt tên',
      nickname: String(d.nickname || '').trim(),
      gender: d.gender === 'female' ? 'female' : 'male',
      lineage: ['paternal', 'maternal', 'both', 'inlaw'].includes(d.lineage) ? d.lineage : 'paternal',
      birthDate: createPartialDate(d.birthDate),
      deathDate: createPartialDate(d.deathDate),
      isDeceased: Boolean(d.isDeceased || (d.deathDate && (d.deathDate.year || d.deathDate.month || d.deathDate.day))),
      birthOrder: d.birthOrder !== '' && d.birthOrder !== null && d.birthOrder !== undefined
        ? (parseInt(d.birthOrder, 10) || null)
        : null,
      isTwin: Boolean(d.isTwin),
      phone: String(d.phone || '').trim(),
      address: String(d.address || '').trim(),
      hometown: String(d.hometown || '').trim(),
      occupation: String(d.occupation || '').trim(),
      biography: String(d.biography || '').trim(),
      worshipPlace: String(d.worshipPlace || '').trim(),
      graveLocation: String(d.graveLocation || '').trim(),
      avatar: typeof d.avatar === 'string' ? d.avatar : ''
    };
  }

  function createUnion(data) {
    const d = data || {};
    return {
      id: d.id || uid('u'),
      partner1Id: String(d.partner1Id || ''),
      partner2Id: String(d.partner2Id || ''),
      status: ['married', 'divorced', 'widowed'].includes(d.status) ? d.status : 'married',
      order: parseInt(d.order, 10) || 1
    };
  }

  function createParentLink(data) {
    const d = data || {};
    return {
      id: d.id || uid('p'),
      parentId: String(d.parentId || ''),
      childId: String(d.childId || ''),
      unionId: d.unionId ? String(d.unionId) : null,
      type: ['biological', 'adopted', 'step'].includes(d.type) ? d.type : 'biological'
    };
  }

  function createSettings(data) {
    const d = data || {};
    return {
      familyName: String(d.familyName || 'Gia Phả Nội – Ngoại').trim() || 'Gia Phả Nội – Ngoại',
      rootPersonId: d.rootPersonId || null,
      regionPreset: d.regionPreset === 'north' ? 'north' : 'south',
      cousinRule: d.cousinRule === 'age' ? 'age' : 'parent_rank',
      kinshipOverrides: d.kinshipOverrides && typeof d.kinshipOverrides === 'object' ? { ...d.kinshipOverrides } : {},
      viewOnly: Boolean(d.viewOnly)
    };
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatDate(d) {
    if (!d) return '';
    const hasY = d.year !== null && d.year !== undefined;
    const hasM = d.month !== null && d.month !== undefined;
    const hasD = d.day !== null && d.day !== undefined;
    if (hasD && hasM && hasY) return pad2(d.day) + '/' + pad2(d.month) + '/' + d.year;
    if (hasD && hasM) return pad2(d.day) + '/' + pad2(d.month);
    if (hasM && hasY) return pad2(d.month) + '/' + d.year;
    if (hasY) return String(d.year);
    return '';
  }

  function formatLifespan(member) {
    if (!member) return '';
    const by = member.birthDate && member.birthDate.year ? member.birthDate.year : null;
    const dy = member.deathDate && member.deathDate.year ? member.deathDate.year : null;
    if (member.isDeceased) {
      if (by && dy) return by + ' – ' + dy;
      if (by) return by + ' – ?';
      if (dy) return '? – ' + dy;
      return 'Đã mất';
    }
    if (by) return 'sn. ' + by;
    return '';
  }

  /**
   * So sánh 2 ngày bán phần (dùng để so sánh tuổi: < 0 nghĩa là a sinh trước / lớn tuổi hơn b)
   * Trả về null nếu không đủ thông tin để so sánh chắc chắn.
   */
  function comparePartialDates(a, b) {
    if (!a || !b) return null;
    if (a.year && b.year && a.year !== b.year) return a.year - b.year;
    if (a.year && b.year && a.year === b.year) {
      if (a.month && b.month && a.month !== b.month) return a.month - b.month;
      if (a.month && b.month && a.month === b.month) {
        if (a.day && b.day && a.day !== b.day) return a.day - b.day;
      }
    }
    return null;
  }

  function getInitials(fullName) {
    const parts = String(fullName || '')
      .trim()
      .split(/\s+/)
      .filter((t) => /[A-Za-zÀ-ỹ0-9]/.test(t));
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  const LINEAGE_LABELS = {
    paternal: 'Bên Nội',
    maternal: 'Bên Ngoại',
    both: 'Nội – Ngoại',
    inlaw: 'Dâu / Rể'
  };

  const UNION_STATUS_LABELS = {
    married: 'Đang kết hôn',
    divorced: 'Đã ly hôn',
    widowed: 'Góa'
  };

  const PARENT_LINK_LABELS = {
    biological: 'Con ruột',
    adopted: 'Con nuôi',
    step: 'Con riêng'
  };

  function normalizeState(raw) {
    const obj = raw || {};
    const members = Array.isArray(obj.members) ? obj.members.map(createMember) : [];
    const memberIds = new Set(members.map((m) => m.id));
    const unions = Array.isArray(obj.unions)
      ? obj.unions.map(createUnion).filter((u) => memberIds.has(u.partner1Id) && memberIds.has(u.partner2Id) && u.partner1Id !== u.partner2Id)
      : [];
    const parentLinks = Array.isArray(obj.parentLinks)
      ? obj.parentLinks.map(createParentLink).filter((p) => memberIds.has(p.parentId) && memberIds.has(p.childId) && p.parentId !== p.childId)
      : [];
    const settings = createSettings(obj.settings);
    if (settings.rootPersonId && !memberIds.has(settings.rootPersonId)) {
      settings.rootPersonId = members[0] ? members[0].id : null;
    } else if (!settings.rootPersonId && members[0]) {
      settings.rootPersonId = members[0].id;
    }
    return {
      version: 1,
      updatedAt: obj.updatedAt || new Date().toISOString(),
      members,
      unions,
      parentLinks,
      settings
    };
  }

  function validateData(obj) {
    if (!obj || typeof obj !== 'object') {
      return { valid: false, error: 'Tệp không phải đối tượng JSON hợp lệ.' };
    }
    if (!Array.isArray(obj.members)) {
      return { valid: false, error: 'Thiếu danh sách thành viên ("members").' };
    }
    for (let i = 0; i < obj.members.length; i++) {
      const m = obj.members[i];
      if (!m || typeof m !== 'object' || !m.id || !m.fullName) {
        return { valid: false, error: 'Thành viên tại vị trí ' + (i + 1) + ' thiếu mã "id" hoặc "fullName".' };
      }
    }
    if (obj.unions && !Array.isArray(obj.unions)) {
      return { valid: false, error: 'Trường "unions" phải là mảng.' };
    }
    if (obj.parentLinks && !Array.isArray(obj.parentLinks)) {
      return { valid: false, error: 'Trường "parentLinks" phải là mảng.' };
    }
    return { valid: true, state: normalizeState(obj) };
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không dấu
   */
  function normalizeSearch(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .trim();
  }

  GP.schema = {
    uid,
    createPartialDate,
    createMember,
    createUnion,
    createParentLink,
    createSettings,
    normalizeState,
    validateData,
    formatDate,
    formatLifespan,
    comparePartialDates,
    getInitials,
    escapeHtml,
    normalizeSearch,
    pad2,
    LINEAGE_LABELS,
    UNION_STATUS_LABELS,
    PARENT_LINK_LABELS
  };
})(window);
