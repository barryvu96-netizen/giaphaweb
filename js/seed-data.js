/**
 * Gia Phả 2 Bên Nội – Ngoại
 * seed-data.js — Bộ khởi tạo trống bảo mật (KHÔNG lưu tên người thật trên mã nguồn công khai)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  function createEmptyData(familyName) {
    const rootId = GP.schema.uid('m');
    return GP.schema.normalizeState({
      members: [
        {
          id: rootId,
          fullName: 'Người gốc',
          gender: 'male',
          lineage: 'both',
          isDeceased: false
        }
      ],
      unions: [],
      parentLinks: [],
      settings: {
        familyName: familyName || 'Gia Phả Gia Đình',
        rootPersonId: rootId,
        regionPreset: 'south',
        cousinRule: 'parent_rank',
        kinshipOverrides: {
          father_older_sis: 'Bác',
          mother_older_bro: 'Bác'
        },
        viewOnly: false
      }
    });
  }

  function createSeedData() {
    return createEmptyData('Gia Phả Gia Đình');
  }

  GP.seed = {
    createSeedData,
    createEmptyData
  };
})(window);
