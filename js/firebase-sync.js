/**
 * Gia Phả 2 Bên Nội – Ngoại
 * firebase-sync.js — Firebase Auth (Google) + Cloud Firestore đồng bộ thời gian thực
 * Chế độ: Công khai Chỉ xem, CHỈ barryvu96@gmail.com được quyền ghi dữ liệu.
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  let appInstance = null;
  let authInstance = null;
  let dbInstance = null;
  let unsubscribeDoc = null;
  let currentUser = null;

  function getCfg() {
    return GP.firebaseConfig || {
      ALLOWED_ADMIN_EMAIL: 'barryvu96@gmail.com',
      COLLECTION: 'gia_pha',
      DOC_ID: 'main',
      config: {}
    };
  }

  function isConfigured() {
    const cfg = getCfg().config || {};
    const apiKey = String(cfg.apiKey || '').trim();
    const projectId = String(cfg.projectId || '').trim();
    if (!apiKey || !projectId) return false;
    if (apiKey.includes('YOUR_') || projectId.includes('YOUR_')) return false;
    return Boolean(global.firebase && typeof global.firebase.initializeApp === 'function');
  }

  function isAdminUser(user) {
    if (!user || !user.email) return false;
    const allowed = String(getCfg().ALLOWED_ADMIN_EMAIL || '').trim().toLowerCase();
    if (!allowed) return false;
    const email = String(user.email).trim().toLowerCase();
    return email === allowed && user.emailVerified !== false;
  }

  function getDocRef() {
    const c = getCfg();
    return dbInstance.collection(c.COLLECTION || 'gia_pha').doc(c.DOC_ID || 'main');
  }

  function init(callbacks) {
    const cb = callbacks || {};
    if (!isConfigured()) {
      return { enabled: false };
    }

    const fb = global.firebase;
    const c = getCfg();
    if (!appInstance) {
      appInstance = fb.apps && fb.apps.length > 0 ? fb.app() : fb.initializeApp(c.config);
      authInstance = fb.auth();
      dbInstance = fb.firestore();
    }

    // Lắng nghe trạng thái đăng nhập Google
    authInstance.onAuthStateChanged(async (user) => {
      if (user && !isAdminUser(user)) {
        const rejectedEmail = user.email || '(không rõ email)';
        currentUser = null;
        try {
          await authInstance.signOut();
        } catch (err) {
          console.warn('signOut rejected user error:', err);
        }
        if (cb.onAuthChange) cb.onAuthChange({ user: null, isAdmin: false, rejectedEmail });
        return;
      }

      currentUser = user || null;
      if (cb.onAuthChange) {
        cb.onAuthChange({ user: currentUser, isAdmin: isAdminUser(currentUser), rejectedEmail: null });
      }
    });

    // Lắng nghe dữ liệu Cloud Firestore thời gian thực
    if (unsubscribeDoc) unsubscribeDoc();
    if (cb.onSyncStatus) cb.onSyncStatus('loading', 'Đang kết nối Cloud...');
    unsubscribeDoc = getDocRef().onSnapshot(
      (snap) => {
        if (!snap.exists) {
          if (cb.onCloudData) cb.onCloudData(null, { exists: false });
          if (cb.onSyncStatus) cb.onSyncStatus('empty', 'Cloud chưa có dữ liệu');
          return;
        }
        const data = snap.data() || {};
        if (typeof data.payload === 'string') {
          try {
            const parsed = JSON.parse(data.payload);
            const validated = GP.schema.validateData(parsed);
            if (validated.valid) {
              if (cb.onCloudData) cb.onCloudData(validated.state, { exists: true, updatedBy: data.updatedBy || '' });
              if (cb.onSyncStatus) cb.onSyncStatus('synced', 'Đã đồng bộ Cloud');
              return;
            }
          } catch (err) {
            console.warn('Không phân tích được payload Firestore:', err);
          }
        }
        if (cb.onSyncStatus) cb.onSyncStatus('error', 'Dữ liệu Cloud không hợp lệ');
      },
      (err) => {
        console.warn('Firestore snapshot error:', err);
        if (cb.onSyncStatus) cb.onSyncStatus('error', 'Không đọc được Cloud');
      }
    );

    return { enabled: true };
  }

  async function signInWithGoogle() {
    if (!isConfigured() || !authInstance) {
      return { ok: false, error: 'Chưa cấu hình Firebase.' };
    }
    const provider = new global.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await authInstance.signInWithPopup(provider);
      const user = cred && cred.user;
      if (!isAdminUser(user)) {
        const badEmail = (user && user.email) || '(không rõ)';
        await authInstance.signOut();
        return {
          ok: false,
          error: 'Tài khoản ' + badEmail + ' không có quyền chỉnh sửa. Chỉ ' + getCfg().ALLOWED_ADMIN_EMAIL + ' được phép.'
        };
      }
      return { ok: true, user };
    } catch (err) {
      if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request')) {
        try {
          await authInstance.signInWithRedirect(provider);
          return { ok: true, redirecting: true };
        } catch (rErr) {
          return { ok: false, error: rErr.message || 'Đăng nhập bị chặn.' };
        }
      }
      if (err && err.code === 'auth/popup-closed-by-user') {
        return { ok: false, error: 'Đã đóng cửa sổ đăng nhập.' };
      }
      return { ok: false, error: (err && err.message) || 'Đăng nhập Google thất bại.' };
    }
  }

  async function signOut() {
    if (!authInstance) return;
    try {
      await authInstance.signOut();
    } catch (err) {
      console.warn('signOut error:', err);
    }
  }

  async function saveToCloud(state) {
    if (!isConfigured() || !dbInstance) {
      return { ok: false, error: 'Chưa cấu hình Firebase.' };
    }
    if (!isAdminUser(currentUser)) {
      return { ok: false, error: 'Chỉ ' + getCfg().ALLOWED_ADMIN_EMAIL + ' mới có quyền lưu lên Cloud.' };
    }
    const payload = JSON.stringify({
      ...state,
      version: 1,
      updatedAt: new Date().toISOString()
    });
    // Giới hạn an toàn Firestore 1MB/document
    const bytes = new Blob([payload]).size;
    if (bytes > 950 * 1024) {
      return {
        ok: false,
        error: 'Dữ liệu vượt 950 KB (giới hạn 1 MB/document Firestore). Hãy giảm bớt ảnh chân dung.'
      };
    }
    try {
      await getDocRef().set({
        payload,
        updatedAt: global.firebase.firestore.FieldValue.serverTimestamp(),
        updatedBy: currentUser.email,
        memberCount: (state.members || []).length
      });
      return { ok: true, bytes };
    } catch (err) {
      console.warn('saveToCloud error:', err);
      return { ok: false, error: (err && err.message) || 'Không lưu được lên Cloud.' };
    }
  }

  GP.cloud = {
    isConfigured,
    isAdminUser,
    init,
    signInWithGoogle,
    signOut,
    saveToCloud,
    getAllowedEmail: () => getCfg().ALLOWED_ADMIN_EMAIL
  };
})(window);
