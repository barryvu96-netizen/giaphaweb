/**
 * Gia Phả 2 Bên Nội – Ngoại
 * storage.js — Lưu localStorage, nén ảnh đại diện, Xuất/Nhập JSON, kiểm tra ?mode=view
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});
  const STORAGE_KEY = 'gia_pha_data_v2';

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const res = GP.schema.validateData(parsed);
      return res.valid ? res.state : null;
    } catch (err) {
      console.warn('Không thể đọc localStorage:', err);
      return null;
    }
  }

  function saveState(state) {
    try {
      const payload = {
        ...state,
        updatedAt: new Date().toISOString()
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return { ok: true };
    } catch (err) {
      console.warn('Không thể lưu localStorage:', err);
      const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
      return {
        ok: false,
        error: isQuota
          ? 'Bộ nhớ trình duyệt đã đầy! Hãy xuất file JSON để sao lưu và giảm kích thước/số lượng ảnh.'
          : 'Không thể lưu dữ liệu vào trình duyệt: ' + (err.message || err)
      };
    }
  }

  function clearStorage() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.warn(err);
    }
  }

  /**
   * Thu nhỏ ảnh về hình vuông maxSize×maxSize và nén JPEG Base64 để nhúng gọn vào JSON
   */
  function compressImageFile(file, maxSize, quality) {
    const size = maxSize || 160;
    const q = typeof quality === 'number' ? quality : 0.72;
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Vui lòng chọn đúng tệp hình ảnh (JPG, PNG, WebP...).'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Không giải mã được tệp ảnh.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          // Nền trắng ngà cho ảnh PNG trong suốt
          ctx.fillStyle = '#FAF6F0';
          ctx.fillRect(0, 0, size, size);

          // Center-crop hình vuông giữ tỷ lệ
          const sw = img.naturalWidth || img.width;
          const sh = img.naturalHeight || img.height;
          const side = Math.min(sw, sh);
          const sx = (sw - side) / 2;
          const sy = Math.max(0, (sh - side) * 0.25); // ưu tiên phần đầu/khuôn mặt
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            resolve(dataUrl);
          } catch (err) {
            reject(new Error('Không nén được ảnh: ' + err.message));
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getTodayStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = GP.schema.pad2(d.getMonth() + 1);
    const day = GP.schema.pad2(d.getDate());
    return y + '-' + m + '-' + day;
  }

  function exportJSON(state) {
    const payload = {
      ...state,
      version: 1,
      exportedAt: new Date().toISOString()
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gia-pha-' + getTodayStamp() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return a.download;
  }

  function importJSON(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Chưa chọn tệp JSON.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được tệp JSON.'));
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target.result);
          const result = GP.schema.validateData(parsed);
          if (!result.valid) {
            reject(new Error(result.error));
            return;
          }
          resolve(result.state);
        } catch (err) {
          reject(new Error('Tệp JSON bị lỗi định dạng: ' + err.message));
        }
      };
      reader.readAsText(file, 'utf-8');
    });
  }

  function isUrlViewOnly() {
    try {
      const params = new URLSearchParams(global.location.search);
      return params.get('mode') === 'view' || params.get('readonly') === '1';
    } catch (err) {
      return false;
    }
  }

  function isDriveUploadConfigured() {
    const fc = GP.firebaseConfig || {};
    const url = String(fc.DRIVE_UPLOAD_URL || '').trim();
    return /^https:\/\/script\.google\.com\/.+/.test(url);
  }

  /**
   * Tải ảnh DataURL (JPEG Base64) lên Google Drive thông qua Google Apps Script Web App
   * Trả về URL trực tiếp https://lh3.googleusercontent.com/d/<fileId>
   */
  async function uploadImageToDrive(dataUrl, memberName) {
    const fc = GP.firebaseConfig || {};
    const url = String(fc.DRIVE_UPLOAD_URL || '').trim();
    const token = String(fc.DRIVE_UPLOAD_TOKEN || '').trim();
    if (!url) throw new Error('Chưa cấu hình DRIVE_UPLOAD_URL trong js/firebase-config.js.');

    const match = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
    if (!match) throw new Error('Dữ liệu ảnh không hợp lệ.');

    const slug = GP.schema.normalizeSearch(memberName || 'avatar').replace(/[^a-z0-9]+/g, '_') || 'avatar';
    const filename = slug + '_' + Date.now() + '.jpg';

    // Dùng text/plain để trình duyệt không gửi OPTIONS preflight (Apps Script không xử lý CORS OPTIONS)
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        token,
        filename,
        mimeType: match[1] || 'image/jpeg',
        base64: match[2]
      })
    });
    const text = await resp.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (err) {
      throw new Error('Phản hồi từ Google Apps Script không phải JSON. Kiểm tra lại quyền Deploy (Anyone).');
    }
    if (!json || !json.ok || !json.url) {
      throw new Error((json && json.error) || 'Không tải ảnh lên Google Drive được.');
    }
    return json.url;
  }

  GP.storage = {
    STORAGE_KEY,
    loadState,
    saveState,
    clearStorage,
    compressImageFile,
    isDriveUploadConfigured,
    uploadImageToDrive,
    exportJSON,
    importJSON,
    isUrlViewOnly
  };
})(window);
