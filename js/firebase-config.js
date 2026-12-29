/**
 * Gia Phả 2 Bên Nội – Ngoại
 * firebase-config.js — Cấu hình Firebase Project & email quản trị duy nhất
 *
 * HƯỚNG DẪN:
 * 1. Vào https://console.firebase.google.com/ -> tạo Project mới.
 * 2. Vào Project Settings -> General -> Your apps -> Add app (Web </>)
 * 3. Copy đoạn firebaseConfig dán thay vào object `config` bên dưới.
 * (Các khóa Web API của Firebase được phép công khai; bảo mật nằm ở firestore.rules
 *  và Firebase Authentication chỉ cho phép đúng barryvu96@gmail.com ghi dữ liệu.)
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  GP.firebaseConfig = {
    // Email Google duy nhất được phép thêm / sửa / xóa & lưu lên Cloud Firestore
    ALLOWED_ADMIN_EMAIL: 'barryvu96@gmail.com',

    // Tên collection & document trên Cloud Firestore
    COLLECTION: 'gia_pha',
    DOC_ID: 'main',

    // (Tùy chọn) Upload ảnh chân dung nét lên Google Drive qua Google Apps Script (miễn phí 15GB)
    // Xem hướng dẫn Bước 4 trong README.md & file google-apps-script-drive-upload.gs
    DRIVE_UPLOAD_URL: 'https://script.google.com/macros/s/AKfycbxGiP2Ko_pKlXfgHjnNLp5-AAV-kvL6KoXU8wNPg4jc8uthHZ1d0V04Td2UL151lZQ4IA/exec',
    DRIVE_UPLOAD_TOKEN: 'luissuarez1',

    // Cấu hình Web App Firebase (project: gia-pha-dat)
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
