/**
 * Gia Phả Nội Bộ
 * firebase-config.js — Cấu hình Firebase Project & khóa bảo mật ẩn danh
 * (KHÔNG ghi email quản trị hay mật khẩu gia đình dạng văn bản thường ở đây)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  GP.firebaseConfig = {
    // Mã băm SHA-256 của email Quản trị viên (ẩn email khỏi mã nguồn & giao diện)
    ADMIN_EMAIL_HASH: '50c8f5190684561f6afab6942806ab4808e11528b7b343c6f02979f1ef1a167c',

    // Tiền tố muối khi băm mật khẩu gia đình -> docId trên Cloud Firestore
    PASS_SALT: 'gp_v1_',

    // Tên collection & document trên Cloud Firestore
    COLLECTION: 'gia_pha',
    LEGACY_DOC_ID: 'main',
    ADMIN_META_COLLECTION: 'gia_pha_admin',
    ADMIN_META_DOC: 'meta',

    // Upload ảnh chân dung nét lên Google Drive qua Google Apps Script
    DRIVE_UPLOAD_URL: 'https://script.google.com/macros/s/AKfycbxGiP2Ko_pKlXfgHjnNLp5-AAV-kvL6KoXU8wNPg4jc8uthHZ1d0V04Td2UL151lZQ4IA/exec',
    DRIVE_UPLOAD_TOKEN: 'luissuarez1',

    // Cấu hình Web App Firebase
    config: {
      apiKey: 'AIzaSyBCh8pRaCATRStIxSOSkasS5MUQ6cK76dI',
      authDomain: 'gia-pha-dat.firebaseapp.com',
      projectId: 'gia-pha-dat',
      storageBucket: 'gia-pha-dat.firebasestorage.app',
      messagingSenderId: '29415880612',
      appId: '1:29415880612:web:a849871f64e34c5418b331',
      measurementId: 'G-CT2SKM11GF'
    }
  };
})(window);
