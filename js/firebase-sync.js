/**
 * Gia Phả Nội Bộ
 * firebase-sync.js — Firebase Auth (Google) + Cloud Firestore bảo mật 2 lớp
 * - Quản trị viên (xác minh bằng SHA-256 email hash + Firestore Rules): Đọc & Ghi
 * - Người thân: CHỈ xem khi nhập đúng mật khẩu gia đình (không lưu mật khẩu trong code)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});
  const SESSION_DOC_KEY = 'gia_pha_unlocked_doc_v1';

  let appInstance = null;
  let authInstance = null;
  let dbInstance = null;
  let unsubscribeDoc = null;
  let currentUser = null;
  let currentIsAdmin = false;
  let activeDocId = null;
  let savedCallbacks = {};

  function getCfg() {
    return GP.firebaseConfig || {
      ADMIN_EMAIL_HASH: '',
      PASS_SALT: 'gp_v1_',
      COLLECTION: 'gia_pha',
      LEGACY_DOC_ID: 'main',
      ADMIN_META_COLLECTION: 'gia_pha_admin',
      ADMIN_META_DOC: 'meta',
      config: {}
    };
  }

  function isConfigured() {
    const cfg = getCfg().config || {};
    const apiKey = String(cfg.apiKey || '').trim();
    const projectId = String(cfg.projectId || '').trim();
    if (!apiKey || !projectId) return false;
    return Boolean(global.firebase && typeof global.firebase.initializeApp === 'function');
  }

  /**
   * SHA-256 thuần JS dự phòng khi không có crypto.subtle (VD: mở qua file:// hoặc http:// thường)
   */
  function sha256Fallback(ascii) {
    const rightRotate = (v, n) => (v >>> n) | (v << (32 - n));
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash.length = 8;
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(input) {
    const str = String(input || '');
    if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Chuyển UTF-8 sang byte string cho fallback
    const utf8 = unescape(encodeURIComponent(str));
    return sha256Fallback(utf8);
  }

  async function verifyAdminUser(user) {
    if (!user || !user.email) return false;
    if (user.emailVerified === false) return false;
    const expectedHash = String(getCfg().ADMIN_EMAIL_HASH || '').trim().toLowerCase();
    if (!expectedHash) return false;
    const emailHash = await sha256Hex(String(user.email).trim().toLowerCase());
    return emailHash === expectedHash;
  }

  function getDocRef(docId) {
    const c = getCfg();
    return dbInstance.collection(c.COLLECTION || 'gia_pha').doc(docId);
  }

  function getAdminMetaRef() {
    const c = getCfg();
    return dbInstance.collection(c.ADMIN_META_COLLECTION || 'gia_pha_admin').doc(c.ADMIN_META_DOC || 'meta');
  }

  function subscribeDoc(docId) {
    if (unsubscribeDoc) {
      unsubscribeDoc();
      unsubscribeDoc = null;
    }
    activeDocId = docId;
    if (savedCallbacks.onSyncStatus) savedCallbacks.onSyncStatus('loading', 'Đang kết nối Cloud...');
    unsubscribeDoc = getDocRef(docId).onSnapshot(
      (snap) => {
        if (!snap.exists) {
          if (savedCallbacks.onCloudData) savedCallbacks.onCloudData(null, { exists: false });
          if (savedCallbacks.onSyncStatus) savedCallbacks.onSyncStatus('empty', 'Cloud chưa có dữ liệu');
          return;
        }
        const data = snap.data() || {};
        if (typeof data.payload === 'string') {
          try {
            const parsed = JSON.parse(data.payload);
            const validated = GP.schema.validateData(parsed);
            if (validated.valid) {
              if (savedCallbacks.onCloudData) savedCallbacks.onCloudData(validated.state, { exists: true });
              if (savedCallbacks.onSyncStatus) savedCallbacks.onSyncStatus('synced', 'Đã đồng bộ Cloud');
              return;
            }
          } catch (err) {
            console.warn('Payload parse error:', err);
          }
        }
        if (savedCallbacks.onSyncStatus) savedCallbacks.onSyncStatus('error', 'Dữ liệu Cloud không hợp lệ');
      },
      (err) => {
        console.warn('Firestore snapshot error:', err && err.code);
        if (err && err.code === 'permission-denied') {
          try { global.sessionStorage.removeItem(SESSION_DOC_KEY); } catch (e) {}
          activeDocId = null;
          if (savedCallbacks.onAccessDenied) savedCallbacks.onAccessDenied();
        }
        if (savedCallbacks.onSyncStatus) savedCallbacks.onSyncStatus('error', 'Không có quyền truy cập');
      }
    );
  }

  async function init(callbacks) {
    savedCallbacks = callbacks || {};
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

    authInstance.onAuthStateChanged(async (user) => {
      if (user) {
        const isAdmin = await verifyAdminUser(user);
        if (!isAdmin) {
          currentUser = null;
          currentIsAdmin = false;
          try { await authInstance.signOut(); } catch (err) {}
          if (savedCallbacks.onAuthChange) {
            savedCallbacks.onAuthChange({ user: null, isAdmin: false, rejected: true });
          }
          return;
        }

        currentUser = user;
        currentIsAdmin = true;
        // Kiểm tra kho dữ liệu riêng tư đã kích hoạt chưa
        try {
          const metaSnap = await getAdminMetaRef().get();
          if (metaSnap.exists && metaSnap.data() && metaSnap.data().activeDocId) {
            const targetId = String(metaSnap.data().activeDocId);
            subscribeDoc(targetId);
            if (savedCallbacks.onAuthChange) {
              savedCallbacks.onAuthChange({ user, isAdmin: true, needsAdminSetup: false });
            }
          } else {
            // Lần đầu nâng cấp bảo mật: chờ quản trị viên nhập mật khẩu gia đình 1 lần để chuyển dữ liệu cũ sang kho băm & xóa doc 'main'
            if (savedCallbacks.onAuthChange) {
              savedCallbacks.onAuthChange({ user, isAdmin: true, needsAdminSetup: true });
            }
          }
        } catch (err) {
          console.warn('Admin meta check error:', err);
          if (savedCallbacks.onAuthChange) {
            savedCallbacks.onAuthChange({ user, isAdmin: true, needsAdminSetup: true });
          }
        }
        return;
      }

      // Chưa đăng nhập Google
      currentUser = null;
      currentIsAdmin = false;
      // Kiểm tra phiên mở khóa bằng mật khẩu gia đình trong sessionStorage
      let savedDocId = null;
      try { savedDocId = global.sessionStorage.getItem(SESSION_DOC_KEY); } catch (e) {}
      if (savedDocId) {
        subscribeDoc(savedDocId);
        if (savedCallbacks.onAuthChange) {
          savedCallbacks.onAuthChange({ user: null, isAdmin: false, unlockedByPass: true });
        }
      } else {
        if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
        activeDocId = null;
        if (savedCallbacks.onAuthChange) {
          savedCallbacks.onAuthChange({ user: null, isAdmin: false, unlockedByPass: false });
        }
      }
    });

    return { enabled: true };
  }

  /**
   * Người thân mở khóa xem gia phả bằng mật khẩu gia đình (không lưu mật khẩu trong code)
   */
  async function unlockWithPasscode(passcode) {
    if (!isConfigured() || !dbInstance) {
      return { ok: false, error: 'Chưa kết nối Firebase.' };
    }
    const clean = String(passcode || '').trim().toLowerCase();
    if (!clean) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu gia đình.' };
    }
    try {
      const docId = await sha256Hex(getCfg().PASS_SALT + clean);
      const snap = await getDocRef(docId).get();
      if (!snap.exists) {
        return { ok: false, error: 'Mật khẩu chưa đúng hoặc gia phả chưa được kích hoạt.' };
      }
      try { global.sessionStorage.setItem(SESSION_DOC_KEY, docId); } catch (e) {}
      subscribeDoc(docId);
      return { ok: true, docId };
    } catch (err) {
      return { ok: false, error: 'Mật khẩu gia đình không đúng.' };
    }
  }

  /**
   * Quản trị viên kích hoạt mật khẩu gia đình lần đầu:
   * - Tự chép dữ liệu từ bản cũ (/gia_pha/main) nếu có, hoặc dùng localState
   * - Lưu vào /gia_pha/<sha256>
   * - Lưu con trỏ vào /gia_pha_admin/meta
   * - Xóa hẳn /gia_pha/main công khai cũ
   */
  async function activatePrivateVault(passcode, fallbackState) {
    if (!currentIsAdmin || !dbInstance) {
      return { ok: false, error: 'Cần đăng nhập Quản trị viên trước.' };
    }
    const clean = String(passcode || '').trim().toLowerCase();
    if (!clean) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu gia đình.' };
    }
    try {
      const c = getCfg();
      const docId = await sha256Hex(c.PASS_SALT + clean);

      // Ưu tiên lấy dữ liệu đang nằm trên bản Cloud cũ 'main'
      let sourceState = fallbackState;
      let hadLegacy = false;
      try {
        const legacyRef = getDocRef(c.LEGACY_DOC_ID || 'main');
        const legacySnap = await legacyRef.get();
        if (legacySnap.exists && legacySnap.data() && typeof legacySnap.data().payload === 'string') {
          const parsed = JSON.parse(legacySnap.data().payload);
          const validated = GP.schema.validateData(parsed);
          if (validated.valid) {
            sourceState = validated.state;
            hadLegacy = true;
          }
        }
      } catch (err) {
        console.warn('No legacy doc found or skipped:', err && err.code);
      }

      const payload = JSON.stringify({
        ...sourceState,
        version: 1,
        updatedAt: new Date().toISOString()
      });
      await getDocRef(docId).set({
        payload,
        updatedAt: global.firebase.firestore.FieldValue.serverTimestamp(),
        memberCount: (sourceState.members || []).length
      });

      await getAdminMetaRef().set({
        activeDocId: docId,
        updatedAt: global.firebase.firestore.FieldValue.serverTimestamp()
      });

      // Xóa hẳn document công khai cũ /gia_pha/main để không còn bản lộ dữ liệu nào
      if (hadLegacy) {
        try {
          await getDocRef(c.LEGACY_DOC_ID || 'main').delete();
        } catch (delErr) {
          console.warn('Delete legacy doc error:', delErr);
        }
      }

      subscribeDoc(docId);
      return { ok: true, migratedLegacy: hadLegacy, memberCount: (sourceState.members || []).length };
    } catch (err) {
      return { ok: false, error: (err && err.message) || 'Không kích hoạt được kho bảo mật.' };
    }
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
      const isAdmin = await verifyAdminUser(user);
      if (!isAdmin) {
        await authInstance.signOut();
        return {
          ok: false,
          error: 'Tài khoản này không có quyền quản trị. Hãy dùng mật khẩu gia đình để xem.'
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
    if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
    activeDocId = null;
    try { global.sessionStorage.removeItem(SESSION_DOC_KEY); } catch (e) {}
    if (!authInstance) return;
    try {
      await authInstance.signOut();
    } catch (err) {
      console.warn('signOut error:', err);
    }
  }

  function lockViewerSession() {
    if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
    activeDocId = null;
    try { global.sessionStorage.removeItem(SESSION_DOC_KEY); } catch (e) {}
  }

  async function saveToCloud(state) {
    if (!isConfigured() || !dbInstance || !activeDocId) {
      return { ok: false, error: 'Chưa kết nối kho bảo mật Cloud.' };
    }
    if (!currentIsAdmin) {
      return { ok: false, error: 'Chỉ Quản trị viên mới có quyền lưu lên Cloud.' };
    }
    const payload = JSON.stringify({
      ...state,
      version: 1,
      updatedAt: new Date().toISOString()
    });
    const bytes = new Blob([payload]).size;
    if (bytes > 950 * 1024) {
      return {
        ok: false,
        error: 'Dữ liệu vượt 950 KB (giới hạn 1 MB/document Firestore). Hãy giảm bớt ảnh lưu trực tiếp.'
      };
    }
    try {
      await getDocRef(activeDocId).set({
        payload,
        updatedAt: global.firebase.firestore.FieldValue.serverTimestamp(),
        memberCount: (state.members || []).length
      });
      return { ok: true, bytes };
    } catch (err) {
      return { ok: false, error: (err && err.message) || 'Không lưu được lên Cloud.' };
    }
  }

  GP.cloud = {
    isConfigured,
    verifyAdminUser,
    sha256Hex,
    init,
    unlockWithPasscode,
    activatePrivateVault,
    signInWithGoogle,
    signOut,
    lockViewerSession,
    saveToCloud
  };
})(window);
