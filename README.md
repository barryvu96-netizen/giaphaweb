# Gia Phả Họ Vũ – Nguyễn (GitHub Pages + Firebase)

Ứng dụng web tĩnh quản lý gia phả 2 bên Nội – Ngoại, ngày giỗ **Dương lịch**, tra cứu & tùy chỉnh xưng hô.
Phân quyền bảo mật:
- **Ai có link cũng xem được** (chế độ Chỉ xem).
- **Chỉ duy nhất `barryvu96@gmail.com`** đăng nhập Google mới được thêm / sửa / xóa và đồng bộ lên Firebase Cloud Firestore.

---

## Bước 1: Tạo & cấu hình Firebase (5 phút)

1. Mở [Firebase Console](https://console.firebase.google.com/) → bấm **Create a project** (tắt Google Analytics cho gọn).
2. **Bật Google Sign-In:**
   - Vào **Build → Authentication → Get started**.
   - Tab **Sign-in method** → chọn **Google → Enable** → chọn email hỗ trợ `barryvu96@gmail.com` → **Save**.
   - Tab **Settings → Authorized domains** → **Add domain** → thêm `<ten-github-cua-ban>.github.io` (vd: `barryvu96.github.io`).
3. **Tạo Cloud Firestore:**
   - Vào **Build → Firestore Database → Create database** → chọn vùng gần nhất (vd: `asia-southeast1` Singapore) → chọn **Start in production mode**.
   - Vào tab **Rules** → xóa hết nội dung cũ và dán nguyên nội dung file [`firestore.rules`](./firestore.rules) → bấm **Publish**.
4. **Lấy `firebaseConfig` dán vào web:**
   - Vào biểu tượng bánh răng **Project settings → General**.
   - Cuộn xuống **Your apps** → bấm biểu tượng Web `</>` → đặt tên `gia-pha-web` → **Register app**.
   - Copy đoạn `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` dán vào file [`js/firebase-config.js`](./js/firebase-config.js).

---

## Bước 2: Đẩy lên GitHub & bật GitHub Pages

> **Lưu ý:** Không upload thư mục `HINH/` (chứa ảnh chụp màn hình gốc) lên GitHub.

### Cách dễ nhất (không cần cài Git):
1. Đăng nhập GitHub → tạo repository mới (vd: `gia-pha`), để **Public** (bắt buộc cho GitHub Pages gói miễn phí).
2. Bấm **uploading an existing file** → kéo thả các file trong `E:\ANTIGRAVITY\gia-pha\` lên (**bỏ qua thư mục `HINH`**):
   - `index.html`, `.nojekyll`, `firestore.rules`, `README.md`
   - Thư mục `css/`
   - Thư mục `js/` (đã dán `firebaseConfig`)
3. Bấm **Commit changes**.
4. Vào **Settings → Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)` → **Save**.
5. Chờ ~1 phút, GitHub sẽ cấp link dạng `https://<ten-github>.github.io/gia-pha/`.

---

## Bước 3: Đăng nhập lần đầu để đồng bộ 59 thành viên lên Cloud

1. Mở link GitHub Pages của bạn.
2. Ban đầu trang ở chế độ **Chỉ xem**. Bấm nút **Đăng nhập** trên góc phải → chọn đúng tài khoản **`barryvu96@gmail.com`**.
3. Ngay lần đăng nhập đầu tiên, web sẽ **tự động đẩy toàn bộ 59 thành viên** lên Cloud Firestore. Từ đó về sau:
   - Bạn chỉnh sửa ở điện thoại hay máy tính đều tự lưu Cloud sau ~0.4 giây.
   - Người nhà mở link (không cần đăng nhập) luôn thấy bản mới nhất nhưng không thể chỉnh sửa/xóa nhầm.
   - Nếu ai đó cố đăng nhập bằng email khác `barryvu96@gmail.com`, web sẽ tự đăng xuất ngay và Firestore Rules trên máy chủ cũng chặn hoàn toàn quyền ghi.

---

## Bước 4 (Tùy chọn): Lưu ảnh chân dung nét lên Google Drive (miễn phí 15GB)

Mặc định web tự nén ảnh `160×160px` lưu thẳng trong Firestore (gọn, nhanh, chứa được thoải mái ~60–80 ảnh). Nếu bạn muốn ảnh **nét hơn (`400×400px`) và không lo giới hạn 1MB của Firestore**:

1. Mở [Google Apps Script](https://script.google.com/) (đăng nhập `barryvu96@gmail.com`) → bấm **New project**.
2. Dán toàn bộ nội dung file [`google-apps-script-drive-upload.gs`](./google-apps-script-drive-upload.gs) vào trình soạn thảo.
3. Đổi dòng `UPLOAD_TOKEN = 'DOI_MA_BI_MAT_CUA_BAN';` thành một mã bí mật riêng của bạn.
4. Bấm **Deploy → New deployment** → chọn loại **Web app**:
   - **Execute as:** `Me` (`barryvu96@gmail.com`)
   - **Who has access:** `Anyone`
5. Bấm **Deploy** → cấp quyền Google Drive → copy **Web app URL** (`https://script.google.com/macros/s/.../exec`).
6. Dán URL đó và mã `UPLOAD_TOKEN` vào [`js/firebase-config.js`](./js/firebase-config.js):
   ```js
   DRIVE_UPLOAD_URL: 'https://script.google.com/macros/s/.../exec',
   DRIVE_UPLOAD_TOKEN: 'ma_bi_mat_cua_ban',
   ```
7. Từ giờ mỗi khi bạn chọn ảnh trong **Sửa hồ sơ**, web sẽ tự nén `400×400px`, tải thẳng lên thư mục `GiaPha_AnhThanhVien` trong Google Drive của bạn và lưu đường dẫn nhẹ vào Firestore.
