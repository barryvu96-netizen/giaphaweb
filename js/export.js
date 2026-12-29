/**
 * Gia Phả 2 Bên Nội – Ngoại
 * export.js — Xuất sơ đồ cây ra ảnh PNG độ phân giải cao & In / Lưu PDF
 */
(function (global) {
  'use strict';

  const GP = (global.GiaPha = global.GiaPha || {});

  function buildExportSvgString(svgEl, bounds, title) {
    const padTop = 64;
    const padSide = 24;
    const w = Math.ceil(bounds.width + padSide * 2);
    const h = Math.ceil(bounds.height + padTop + padSide);

    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.setAttribute('width', String(w));
    clone.setAttribute('height', String(h));
    clone.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

    // Nền kem giấy ấm
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', String(w));
    bgRect.setAttribute('height', String(h));
    bgRect.setAttribute('fill', '#FAF6F0');
    clone.insertBefore(bgRect, clone.firstChild);

    // Tiêu đề gia phả trên đầu ảnh
    const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    titleEl.setAttribute('x', String(w / 2));
    titleEl.setAttribute('y', '38');
    titleEl.setAttribute('text-anchor', 'middle');
    titleEl.setAttribute('fill', '#7A1F20');
    titleEl.setAttribute('font-size', '22');
    titleEl.setAttribute('font-weight', '700');
    titleEl.setAttribute('font-family', 'Noto Serif, Georgia, serif');
    titleEl.textContent = title || 'Gia Phả Nội – Ngoại';
    clone.insertBefore(titleEl, bgRect.nextSibling);

    const subEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    subEl.setAttribute('x', String(w / 2));
    subEl.setAttribute('y', '56');
    subEl.setAttribute('text-anchor', 'middle');
    subEl.setAttribute('fill', '#6D5E53');
    subEl.setAttribute('font-size', '11');
    subEl.setAttribute('font-family', 'Be Vietnam Pro, sans-serif');
    subEl.textContent = 'Xuất ngày ' + new Date().toLocaleDateString('vi-VN') + '  •  Bên Nội (Đỏ son)  |  Bên Ngoại (Xanh ngọc)  |  Nội – Ngoại (Vàng đồng)';
    clone.insertBefore(subEl, titleEl.nextSibling);

    // Đặt lại transform cho viewport để chụp toàn bộ cây
    const vp = clone.querySelector('.tree-viewport');
    if (vp) {
      vp.setAttribute('transform', 'translate(' + padSide + ' ' + padTop + ') scale(1)');
    }

    // Inline font fallback CSS
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = 'text { font-family: "Be Vietnam Pro", "Segoe UI", Arial, sans-serif; }';
    clone.insertBefore(style, clone.firstChild);

    return { xml: new XMLSerializer().serializeToString(clone), width: w, height: h };
  }

  async function inlineRemoteImages(svgClone) {
    const imgs = Array.from(svgClone.querySelectorAll('image'));
    await Promise.all(imgs.map(async (imgEl) => {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href') || '';
      if (!href || !/^https?:\/\//i.test(href)) return;
      try {
        const resp = await fetch(href, { mode: 'cors' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const blob = await resp.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        imgEl.setAttribute('href', dataUrl);
      } catch (err) {
        // Nếu CORS chặn ảnh ngoài (vd Google Drive), bỏ thẻ image khi xuất PNG để tránh lỗi SecurityError canvas tainted
        if (imgEl.parentNode) imgEl.parentNode.removeChild(imgEl);
      }
    }));
  }

  async function exportTreeAsPNG(svgEl, bounds, title) {
    const tempWrap = document.createElement('div');
    const { xml: initialXml, width, height } = buildExportSvgString(svgEl, bounds, title);
    tempWrap.innerHTML = initialXml;
    const svgNode = tempWrap.querySelector('svg');
    if (svgNode) {
      await inlineRemoteImages(svgNode);
    }
    const xml = svgNode ? new XMLSerializer().serializeToString(svgNode) : initialXml;

    return new Promise((resolve, reject) => {
      try {
        const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Không thể xuất ảnh PNG từ sơ đồ SVG.'));
        };
        img.onload = () => {
          // Giới hạn tối đa ~4000px để tránh lỗi bộ nhớ trên máy cấu hình thấp
          const maxDim = 4000;
          let scale = 2;
          if (width * scale > maxDim) scale = maxDim / width;
          if (height * scale > maxDim) scale = Math.min(scale, maxDim / height);
          scale = Math.max(1, scale);

          const canvas = document.createElement('canvas');
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FAF6F0';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);

          const pngUrl = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          const stamp = new Date().toISOString().slice(0, 10);
          a.href = pngUrl;
          a.download = 'so-do-gia-pha-' + stamp + '.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          resolve(a.download);
        };
        img.src = url;
      } catch (err) {
        reject(err);
      }
    });
  }

  function printTreePDF(svgEl, bounds, title) {
    const { xml } = buildExportSvgString(svgEl, bounds, title);
    const win = global.open('', '_blank', 'width=1100,height=780');
    if (!win) {
      alert('Trình duyệt đã chặn cửa sổ bật lên (pop-up). Vui lòng cho phép pop-up để in PDF.');
      return;
    }
    const html = '<!doctype html>' +
      '<html lang="vi"><head><meta charset="utf-8"><title>' + GP.schema.escapeHtml(title || 'Gia Phả') + '</title>' +
      '<style>' +
      '@page { size: landscape; margin: 10mm; }' +
      'body { margin: 0; background: #FAF6F0; display: flex; justify-content: center; align-items: flex-start; padding: 12px; }' +
      'svg { max-width: 100%; height: auto; display: block; }' +
      '@media print { body { padding: 0; background: #FFFFFF; } }' +
      '</style></head><body>' + xml +
      '<script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script>' +
      '</body></html>';
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  GP.exporter = {
    exportTreeAsPNG,
    printTreePDF
  };
})(window);
