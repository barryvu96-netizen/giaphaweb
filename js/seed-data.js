/**
 * Gia Phả 2 Bên Nội – Ngoại
 * seed-data.js — Dữ liệu gia đình thật (Gia Phả Họ Vũ – Nguyễn, 59 thành viên, 4 đời)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  function createSeedData() {
    const members = [
      // === ĐỜI 1: ÔNG BÀ NỘI & ÔNG NGOẠI ===
      {
        id: 'm_ong_tai',
        fullName: 'Ông nội Tải',
        nickname: 'Ông Nội',
        gender: 'male',
        lineage: 'paternal',
        isDeceased: false
      },
      {
        id: 'm_ba_man',
        fullName: 'Bà nội Mận',
        nickname: 'Bà Nội',
        gender: 'female',
        lineage: 'paternal',
        isDeceased: false
      },
      {
        id: 'm_ong_tinh',
        fullName: 'Ông Tình',
        nickname: 'Ông Ngoại',
        gender: 'male',
        lineage: 'maternal',
        isDeceased: false
      },

      // === ĐỜI 2 — BÊN NỘI (8 CON CỦA ÔNG NỘI TẢI & BÀ NỘI MẬN + 2 THÍM) ===
      {
        id: 'm_bac_nghia',
        fullName: 'Bác Nghĩa',
        nickname: '',
        gender: 'female',
        lineage: 'paternal',
        birthOrder: 1,
        isDeceased: false
      },
      {
        id: 'm_bac_vinh',
        fullName: 'Bác Vinh',
        nickname: '',
        gender: 'female',
        lineage: 'paternal',
        birthOrder: 2,
        isDeceased: false
      },
      {
        id: 'm_ba_tai',
        fullName: 'Ba Tại',
        nickname: 'Ba',
        gender: 'male',
        lineage: 'paternal',
        birthOrder: 3,
        isDeceased: true,
        biography: 'Thọ 63 tuổi. (Cập nhật ngày giỗ Dương lịch trong mục Sửa hồ sơ)'
      },
      {
        id: 'm_chu_quang',
        fullName: 'Chú Quang',
        nickname: '',
        gender: 'male',
        lineage: 'paternal',
        birthOrder: 4,
        birthDate: { year: 1957, month: null, day: null },
        isDeceased: false
      },
      {
        id: 'm_thim_quanh',
        fullName: 'Thím Quanh',
        nickname: '',
        gender: 'female',
        lineage: 'inlaw',
        isDeceased: false
      },
      {
        id: 'm_chu_hung',
        fullName: 'Chú Hùng',
        nickname: '',
        gender: 'male',
        lineage: 'paternal',
        birthOrder: 5,
        isDeceased: false
      },
      {
        id: 'm_thim_hung',
        fullName: 'Thím Hùng',
        nickname: '',
        gender: 'female',
        lineage: 'inlaw',
        isDeceased: false
      },
      {
        id: 'm_co_hoa',
        fullName: 'Cô Hoa',
        nickname: '',
        gender: 'female',
        lineage: 'paternal',
        birthOrder: 6,
        isDeceased: false
      },
      {
        id: 'm_co_hong',
        fullName: 'Cô Hồng',
        nickname: '',
        gender: 'female',
        lineage: 'paternal',
        birthOrder: 7,
        isDeceased: false
      },
      {
        id: 'm_co_lan',
        fullName: 'Cô Lan',
        nickname: '',
        gender: 'female',
        lineage: 'paternal',
        birthOrder: 8,
        isDeceased: false
      },

      // === ĐỜI 2 — BÊN NGOẠI (7 CON CỦA ÔNG TÌNH) ===
      {
        id: 'm_bac_thanh',
        fullName: 'Bác Thành',
        nickname: '',
        gender: 'male',
        lineage: 'maternal',
        birthOrder: 1,
        isDeceased: false
      },
      {
        id: 'm_ma_dang',
        fullName: 'Nguyễn Thị Dâng',
        nickname: 'Má Dâng',
        gender: 'female',
        lineage: 'maternal',
        birthOrder: 2,
        birthDate: { year: 1960, month: null, day: null },
        isDeceased: false
      },
      {
        id: 'm_bac_chung',
        fullName: 'Bác Chung',
        nickname: '',
        gender: 'male',
        lineage: 'maternal',
        birthOrder: 3,
        isDeceased: false
      },
      {
        id: 'm_di_kinh',
        fullName: 'Dì Kính',
        nickname: '',
        gender: 'female',
        lineage: 'maternal',
        birthOrder: 4,
        isDeceased: false
      },
      {
        id: 'm_di_xuan',
        fullName: 'Dì Xuân',
        nickname: '',
        gender: 'female',
        lineage: 'maternal',
        birthOrder: 5,
        isDeceased: false
      },
      {
        id: 'm_cau_tan',
        fullName: 'Cậu Tân',
        nickname: '',
        gender: 'male',
        lineage: 'maternal',
        birthOrder: 6,
        isDeceased: false
      },
      {
        id: 'm_di_vinh',
        fullName: 'Dì Vinh',
        nickname: '',
        gender: 'female',
        lineage: 'maternal',
        birthOrder: 7,
        isDeceased: false
      },

      // === ĐỜI 3 — CON BÁC VINH (6) ===
      { id: 'm_lam', fullName: 'Anh Lâm', gender: 'male', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_diep', fullName: 'Chị Điệp', gender: 'female', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      { id: 'm_linh', fullName: 'Chị Linh', gender: 'female', lineage: 'paternal', birthOrder: 3, isDeceased: false },
      { id: 'm_hong_anh', fullName: 'Chị Hồng Anh', nickname: 'Rỏn', gender: 'female', lineage: 'paternal', birthOrder: 4, isDeceased: false },
      { id: 'm_beo', fullName: 'Anh Beo', gender: 'male', lineage: 'paternal', birthOrder: 5, isDeceased: false },
      { id: 'm_teo', fullName: 'Anh Tèo', gender: 'male', lineage: 'paternal', birthOrder: 6, isDeceased: true, biography: '(Cập nhật ngày giỗ Dương lịch trong mục Sửa hồ sơ)' },

      // === ĐỜI 3 — CON BA TẠI & NGUYỄN THỊ DÂNG (5) ===
      { id: 'm_duy', fullName: 'Vũ Viết Duy', gender: 'male', lineage: 'both', birthOrder: 1, birthDate: { year: 1983, month: null, day: null }, isDeceased: false },
      { id: 'm_ngoc_anh', fullName: 'Vũ Thị Ngọc Anh', gender: 'female', lineage: 'both', birthOrder: 2, birthDate: { year: 1985, month: null, day: null }, isDeceased: false },
      { id: 'm_thuong', fullName: 'Vũ Công Thương', gender: 'male', lineage: 'both', birthOrder: 3, birthDate: { year: 1990, month: null, day: null }, isDeceased: false },
      { id: 'm_quan', fullName: 'Vũ Minh Quân', gender: 'male', lineage: 'both', birthOrder: 4, birthDate: { year: 1995, month: null, day: null }, isDeceased: false },
      { id: 'm_dat', fullName: 'Vũ Thành Đạt', nickname: 'Tôi', gender: 'male', lineage: 'both', birthOrder: 5, birthDate: { year: 1996, month: null, day: null }, isDeceased: false },

      // === ĐỜI 3 — CON CHÚ QUANG & THÍM QUANH (4) ===
      { id: 'm_tu', fullName: 'Anh Tú', gender: 'male', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_toan', fullName: 'Anh Toàn', gender: 'male', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      { id: 'm_tung', fullName: 'Anh Tùng', gender: 'male', lineage: 'paternal', birthOrder: 3, isDeceased: false },
      { id: 'm_be_thu', fullName: 'Bé Thư', gender: 'female', lineage: 'paternal', birthOrder: 4, isDeceased: false },

      // === ĐỜI 3 — CON CHÚ HÙNG & THÍM HÙNG (5) ===
      { id: 'm_cuong', fullName: 'Cường', gender: 'male', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_trung', fullName: 'Trung', gender: 'male', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      { id: 'm_dong', fullName: 'Đông', gender: 'male', lineage: 'paternal', birthOrder: 3, isDeceased: false },
      { id: 'm_hoang', fullName: 'Hoàng', gender: 'male', lineage: 'paternal', birthOrder: 4, isDeceased: false },
      { id: 'm_thien', fullName: 'Thiện', gender: 'male', lineage: 'paternal', birthOrder: 5, isDeceased: false },

      // === ĐỜI 3 — CON CÔ HOA (3) ===
      { id: 'm_may', fullName: 'Mậy', gender: 'female', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_oc', fullName: 'Ốc', gender: 'female', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      { id: 'm_chuot', fullName: 'Chuột', gender: 'female', lineage: 'paternal', birthOrder: 3, isDeceased: false },

      // === ĐỜI 3 — CON CÔ HỒNG (2) ===
      { id: 'm_phuc', fullName: 'Phúc', gender: 'male', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_loc', fullName: 'Lộc', gender: 'male', lineage: 'paternal', birthOrder: 2, isDeceased: false },

      // === ĐỜI 3 — CON CÔ LAN (3) ===
      { id: 'm_tram', fullName: 'Trâm', gender: 'female', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_tram_anh_quyen', fullName: 'Trâm Anh - Quyên', gender: 'female', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      { id: 'm_dai', fullName: 'Đại', gender: 'male', lineage: 'paternal', birthOrder: 3, isDeceased: false },

      // === ĐỜI 4 — CHÁU (11) ===
      // Con chị Hồng Anh (Rỏn)
      { id: 'm_thien_hao', fullName: 'Thiên Hào', gender: 'male', lineage: 'paternal', birthOrder: 1, isDeceased: false },
      { id: 'm_chanh_hao', fullName: 'Chánh Hào', gender: 'male', lineage: 'paternal', birthOrder: 2, isDeceased: false },
      // Con Vũ Viết Duy
      { id: 'm_minh_thien', fullName: 'Vũ Minh Thiên', gender: 'male', lineage: 'both', birthOrder: 1, isDeceased: false },
      { id: 'm_hai_dang', fullName: 'Vũ Hải Đăng', gender: 'male', lineage: 'both', birthOrder: 2, isDeceased: false },
      { id: 'm_thanh_ngan', fullName: 'Vũ Thanh Ngân', gender: 'female', lineage: 'both', birthOrder: 3, isDeceased: false },
      // Con Vũ Thị Ngọc Anh
      { id: 'm_ngoc_nhi', fullName: 'Nguyễn Vũ Ngọc Nhi', gender: 'female', lineage: 'both', birthOrder: 1, isDeceased: false },
      { id: 'm_minh_thu', fullName: 'Nguyễn Vũ Minh Thư', gender: 'female', lineage: 'both', birthOrder: 2, isDeceased: false },
      { id: 'm_thien_kim', fullName: 'Nguyễn Vũ Thiên Kim', gender: 'female', lineage: 'both', birthOrder: 3, isDeceased: false },
      // Con Vũ Công Thương
      { id: 'm_bao_han', fullName: 'Vũ Bảo Hân', gender: 'female', lineage: 'both', birthOrder: 1, isDeceased: false },
      { id: 'm_bao_long', fullName: 'Vũ Bảo Long', gender: 'male', lineage: 'both', birthOrder: 2, isDeceased: false },
      { id: 'm_bao_uyen', fullName: 'Vũ Bảo Uyên', gender: 'female', lineage: 'both', birthOrder: 3, isDeceased: false }
    ];

    const unions = [
      { id: 'u_ong_ba_noi', partner1Id: 'm_ong_tai', partner2Id: 'm_ba_man', status: 'married', order: 1 },
      { id: 'u_ba_ma', partner1Id: 'm_ba_tai', partner2Id: 'm_ma_dang', status: 'widowed', order: 1 },
      { id: 'u_chu_quang', partner1Id: 'm_chu_quang', partner2Id: 'm_thim_quanh', status: 'married', order: 1 },
      { id: 'u_chu_hung', partner1Id: 'm_chu_hung', partner2Id: 'm_thim_hung', status: 'married', order: 1 }
    ];

    const parentLinks = [];
    let pSeq = 1;
    function addLink(parentId, childId, unionId) {
      parentLinks.push({
        id: 'p_' + pSeq++,
        parentId,
        childId,
        unionId: unionId || null,
        type: 'biological'
      });
    }

    // 8 con Ông nội Tải & Bà nội Mận
    ['m_bac_nghia', 'm_bac_vinh', 'm_ba_tai', 'm_chu_quang', 'm_chu_hung', 'm_co_hoa', 'm_co_hong', 'm_co_lan'].forEach((cid) => {
      addLink('m_ong_tai', cid, 'u_ong_ba_noi');
      addLink('m_ba_man', cid, 'u_ong_ba_noi');
    });

    // 7 con Ông Tình
    ['m_bac_thanh', 'm_ma_dang', 'm_bac_chung', 'm_di_kinh', 'm_di_xuan', 'm_cau_tan', 'm_di_vinh'].forEach((cid) => {
      addLink('m_ong_tinh', cid, null);
    });

    // Con Bác Vinh (6)
    ['m_lam', 'm_diep', 'm_linh', 'm_hong_anh', 'm_beo', 'm_teo'].forEach((cid) => {
      addLink('m_bac_vinh', cid, null);
    });

    // Con Ba Tại & Má Dâng (5)
    ['m_duy', 'm_ngoc_anh', 'm_thuong', 'm_quan', 'm_dat'].forEach((cid) => {
      addLink('m_ba_tai', cid, 'u_ba_ma');
      addLink('m_ma_dang', cid, 'u_ba_ma');
    });

    // Con Chú Quang & Thím Quanh (4)
    ['m_tu', 'm_toan', 'm_tung', 'm_be_thu'].forEach((cid) => {
      addLink('m_chu_quang', cid, 'u_chu_quang');
      addLink('m_thim_quanh', cid, 'u_chu_quang');
    });

    // Con Chú Hùng & Thím Hùng (5)
    ['m_cuong', 'm_trung', 'm_dong', 'm_hoang', 'm_thien'].forEach((cid) => {
      addLink('m_chu_hung', cid, 'u_chu_hung');
      addLink('m_thim_hung', cid, 'u_chu_hung');
    });

    // Con Cô Hoa (3)
    ['m_may', 'm_oc', 'm_chuot'].forEach((cid) => addLink('m_co_hoa', cid, null));

    // Con Cô Hồng (2)
    ['m_phuc', 'm_loc'].forEach((cid) => addLink('m_co_hong', cid, null));

    // Con Cô Lan (3)
    ['m_tram', 'm_tram_anh_quyen', 'm_dai'].forEach((cid) => addLink('m_co_lan', cid, null));

    // Đời 4 (11 cháu)
    ['m_thien_hao', 'm_chanh_hao'].forEach((cid) => addLink('m_hong_anh', cid, null));
    ['m_minh_thien', 'm_hai_dang', 'm_thanh_ngan'].forEach((cid) => addLink('m_duy', cid, null));
    ['m_ngoc_nhi', 'm_minh_thu', 'm_thien_kim'].forEach((cid) => addLink('m_ngoc_anh', cid, null));
    ['m_bao_han', 'm_bao_long', 'm_bao_uyen'].forEach((cid) => addLink('m_thuong', cid, null));

    return GP.schema.normalizeState({
      members,
      unions,
      parentLinks,
      settings: {
        familyName: 'Gia Phả Họ Vũ – Nguyễn',
        rootPersonId: 'm_dat',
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

  function createEmptyData(familyName) {
    const rootId = GP.schema.uid('m');
    return GP.schema.normalizeState({
      members: [
        {
          id: rootId,
          fullName: 'Tôi (Chỉnh sửa tên)',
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
        kinshipOverrides: {},
        viewOnly: false
      }
    });
  }

  GP.seed = {
    createSeedData,
    createEmptyData
  };
})(window);
