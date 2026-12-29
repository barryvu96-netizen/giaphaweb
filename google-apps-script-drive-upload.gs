/**
 * Google Apps Script — Upload ảnh chân dung Gia Phả lên Google Drive (Miễn phí 15GB)
 *
 * CÁCH CÀI ĐẶT:
 * 1. Vào https://script.google.com/ (bằng tài khoản barryvu96@gmail.com)
 * 2. Bấm "New project" -> Xóa code cũ -> Dán toàn bộ code này vào.
 * 3. Đổi UPLOAD_TOKEN bên dưới thành một mã bí mật riêng của bạn (vd: "gp_vu_nguyen_2026_abc").
 * 4. Bấm "Deploy" -> "New deployment" -> Chọn loại: "Web app":
 *      - Execute as: Me (barryvu96@gmail.com)
 *      - Who has access: Anyone
 * 5. Bấm Deploy -> cấp quyền Drive -> Copy "Web app URL" (dạng https://script.google.com/macros/s/.../exec)
 * 6. Dán URL đó và UPLOAD_TOKEN vào file js/firebase-config.js của web gia phả.
 */

var FOLDER_NAME = 'GiaPha_AnhThanhVien';
var UPLOAD_TOKEN = 'DOI_MA_BI_MAT_CUA_BAN';

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, message: 'Gia Pha Drive Uploader dang hoat dong.' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOut({ ok: false, error: 'Khong co du lieu gui len.' });
    }
    var data = JSON.parse(e.postData.contents);
    if (!UPLOAD_TOKEN || data.token !== UPLOAD_TOKEN) {
      return jsonOut({ ok: false, error: 'Sai ma bao mat (UPLOAD_TOKEN).' });
    }
    if (!data.base64) {
      return jsonOut({ ok: false, error: 'Thieu du lieu anh base64.' });
    }

    var folder = getOrCreateFolder(FOLDER_NAME);
    var mimeType = data.mimeType || 'image/jpeg';
    var filename = (data.filename || ('avatar_' + new Date().getTime() + '.jpg'))
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    var bytes = Utilities.base64Decode(data.base64);
    var blob = Utilities.newBlob(bytes, mimeType, filename);
    var file = folder.createFile(blob);

    // Mở quyền xem công khai cho người có link để mọi người trong gia đình đều thấy ảnh
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var fileId = file.getId();
    var directUrl = 'https://lh3.googleusercontent.com/d/' + fileId;

    return jsonOut({
      ok: true,
      fileId: fileId,
      url: directUrl
    });
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function getOrCreateFolder(name) {
  var folders = DriveApp.getFoldersByName(name);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(name);
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
