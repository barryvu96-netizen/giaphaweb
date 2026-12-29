/**
 * Gia Phả 2 Bên Nội – Ngoại
 * avatar-cropper.js — Công cụ cắt & chọn vùng ảnh đại diện hình tròn (giống Facebook / Zalo)
 * Hỗ trợ: kéo chuột / 1 ngón tay, thanh trượt Zoom (1x–3.5x), chụm 2 ngón tay, xoay 90°
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  const STAGE_SIZE = 280;
  const CROP_SIZE = 240; // đường kính vùng tròn cắt (bán kính 120px)

  let bound = false;
  let activeResolve = null;
  let img = null;
  let outputSize = 400;
  let quality = 0.84;

  let baseScale = 1;
  let zoom = 1;
  let rotation = 0; // 0 | 90 | 180 | 270
  let offsetX = 0;
  let offsetY = 0;

  let dragging = false;
  let dragStart = null;
  let pinchState = null;

  function $(id) {
    return document.getElementById(id);
  }

  function effectiveDims() {
    if (!img) return { ew: 1, eh: 1 };
    const isRot90 = rotation % 180 !== 0;
    return {
      ew: isRot90 ? img.naturalHeight : img.naturalWidth,
      eh: isRot90 ? img.naturalWidth : img.naturalHeight
    };
  }

  function recomputeBaseScale() {
    const { ew, eh } = effectiveDims();
    baseScale = Math.max(CROP_SIZE / Math.max(1, ew), CROP_SIZE / Math.max(1, eh));
  }

  function clampOffset() {
    const { ew, eh } = effectiveDims();
    const dw = ew * baseScale * zoom;
    const dh = eh * baseScale * zoom;
    const maxX = Math.max(0, (dw - CROP_SIZE) / 2);
    const maxY = Math.max(0, (dh - CROP_SIZE) / 2);
    offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
    offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
  }

  function draw() {
    const canvas = $('cropper-canvas');
    if (!canvas || !img) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const targetPx = Math.round(STAGE_SIZE * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Nền tối ấm
    ctx.fillStyle = '#1E1815';
    ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);

    // 2. Vẽ ảnh theo vị trí, xoay & zoom hiện tại
    ctx.save();
    ctx.translate(STAGE_SIZE / 2 + offsetX, STAGE_SIZE / 2 + offsetY);
    ctx.rotate((rotation * Math.PI) / 180);
    const s = baseScale * zoom;
    ctx.scale(s, s);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    // 3. Lớp phủ tối bên ngoài vòng tròn cắt (evenodd)
    const r = CROP_SIZE / 2;
    const cx = STAGE_SIZE / 2;
    const cy = STAGE_SIZE / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 11, 0.58)';
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_SIZE, STAGE_SIZE);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();

    // 4. Viền vàng đồng quanh vùng tròn
    ctx.save();
    ctx.strokeStyle = '#E5C38A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Gợi ý lưới căn khuôn mặt khi đang kéo
    if (dragging) {
      ctx.strokeStyle = 'rgba(255, 253, 249, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function syncZoomUI() {
    const slider = $('cropper-zoom');
    const valEl = $('cropper-zoom-val');
    if (slider) slider.value = String(zoom.toFixed(2));
    if (valEl) valEl.textContent = Math.round(zoom * 100) + '%';
  }

  function exportCroppedDataUrl() {
    if (!img) return null;
    const out = document.createElement('canvas');
    out.width = outputSize;
    out.height = outputSize;
    const octx = out.getContext('2d');
    octx.fillStyle = '#FAF6F0';
    octx.fillRect(0, 0, outputSize, outputSize);

    const ratio = outputSize / CROP_SIZE;
    octx.save();
    octx.translate(outputSize / 2 + offsetX * ratio, outputSize / 2 + offsetY * ratio);
    octx.rotate((rotation * Math.PI) / 180);
    const s = baseScale * zoom * ratio;
    octx.scale(s, s);
    octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    octx.restore();

    return out.toDataURL('image/jpeg', quality);
  }

  function finish(result) {
    const modal = $('modal-avatar-cropper');
    if (modal) modal.classList.remove('open');
    const resolve = activeResolve;
    activeResolve = null;
    img = null;
    dragging = false;
    pinchState = null;
    if (resolve) resolve(result);
  }

  function bindOnce() {
    if (bound) return;
    const canvas = $('cropper-canvas');
    const slider = $('cropper-zoom');
    const rotateBtn = $('cropper-rotate');
    const confirmBtn = $('cropper-confirm');
    const cancelBtns = document.querySelectorAll('[data-cropper-cancel]');
    const modal = $('modal-avatar-cropper');
    if (!canvas) return;
    bound = true;

    const getPt = (e) => {
      if (e.touches && e.touches.length > 0) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      return { x: e.clientX, y: e.clientY };
    };

    const onDown = (e) => {
      if (!img) return;
      if (e.touches && e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        dragging = false;
        pinchState = { dist: Math.hypot(dx, dy), zoom };
        return;
      }
      if (e.type === 'mousedown' && e.button !== 0) return;
      const pt = getPt(e);
      dragging = true;
      dragStart = { x: pt.x, y: pt.y, ox: offsetX, oy: offsetY };
      draw();
    };

    const onMove = (e) => {
      if (!img) return;
      if (e.touches && e.touches.length === 2 && pinchState) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (pinchState.dist > 10) {
          zoom = Math.max(1, Math.min(3.5, pinchState.zoom * (dist / pinchState.dist)));
          clampOffset();
          syncZoomUI();
          draw();
        }
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (!dragging || !dragStart) return;
      const pt = getPt(e);
      const rect = canvas.getBoundingClientRect();
      const pxRatio = STAGE_SIZE / Math.max(1, rect.width || STAGE_SIZE);
      offsetX = dragStart.ox + (pt.x - dragStart.x) * pxRatio;
      offsetY = dragStart.oy + (pt.y - dragStart.y) * pxRatio;
      clampOffset();
      draw();
      if (e.cancelable) e.preventDefault();
    };

    const onUp = (e) => {
      if (e && e.touches && e.touches.length < 2) pinchState = null;
      if (!dragging) return;
      dragging = false;
      dragStart = null;
      draw();
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    canvas.addEventListener('wheel', (e) => {
      if (!img) return;
      e.preventDefault();
      zoom = Math.max(1, Math.min(3.5, zoom + (e.deltaY < 0 ? 0.1 : -0.1)));
      clampOffset();
      syncZoomUI();
      draw();
    }, { passive: false });

    if (slider) {
      slider.addEventListener('input', () => {
        zoom = Math.max(1, Math.min(3.5, parseFloat(slider.value) || 1));
        clampOffset();
        syncZoomUI();
        draw();
      });
    }

    if (rotateBtn) {
      rotateBtn.addEventListener('click', () => {
        if (!img) return;
        rotation = (rotation + 90) % 360;
        recomputeBaseScale();
        offsetX = 0;
        offsetY = 0;
        clampOffset();
        draw();
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        if (!img) { finish(null); return; }
        finish(exportCroppedDataUrl());
      });
    }

    cancelBtns.forEach((btn) => {
      btn.addEventListener('click', () => finish(null));
    });

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) finish(null);
      });
    }
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Vui lòng chọn đúng tệp hình ảnh (JPG, PNG, WebP...).'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      reader.onload = (e) => {
        const im = new Image();
        im.onerror = () => reject(new Error('Không giải mã được tệp ảnh.'));
        im.onload = () => resolve(im);
        im.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function open(file, options) {
    bindOnce();
    const opts = options || {};
    outputSize = opts.outputSize || 400;
    quality = typeof opts.quality === 'number' ? opts.quality : 0.84;

    const loadedImg = await loadImageFromFile(file);
    img = loadedImg;
    rotation = 0;
    zoom = 1;
    recomputeBaseScale();

    // Ưu tiên dịch nhẹ lên phía trên cho ảnh dọc (thường chứa khuôn mặt)
    const dh = img.naturalHeight * baseScale;
    offsetX = 0;
    offsetY = Math.max(0, (dh - CROP_SIZE) * 0.22);
    clampOffset();
    syncZoomUI();

    const modal = $('modal-avatar-cropper');
    if (modal) modal.classList.add('open');
    requestAnimationFrame(draw);

    return new Promise((resolve) => {
      activeResolve = resolve;
    });
  }

  GP.avatarCropper = {
    open
  };
})(window);
