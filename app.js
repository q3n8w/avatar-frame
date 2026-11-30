(() => {
  'use strict';
  const size = 1536;
  // Reference geometry measured on the supplied 1536 × 1536 frame.
  const frame = { cx: 765, cy: 771, photoRadius: 612, ringRadius: 695, ringWidth: 55 };
  const canvas = document.querySelector('#canvas');
  const ctx = canvas.getContext('2d');
  const file = document.querySelector('#file');
  const dropZone = document.querySelector('#drop-zone');
  let pinch = null;
  const canvasCaption = document.querySelector('#canvas-caption');
  const empty = document.querySelector('#empty');
  const replaceImage = document.querySelector('#replace-image');
  const download = document.querySelector('#download');
  const usageCount = document.querySelector('#usage-count');
  const usageNumber = document.querySelector('#usage-number');
  const counterUrl = 'https://abacus.jasoncameron.dev';
  const counterPath = 'q3n8w-avatar-frame/unique-downloaders';
  const countedKey = 'avatar-frame-download-counted-v2';
  const previousCountedKey = 'avatar-frame-download-counted-v1';
  let counting = false;
  const error = document.querySelector('#error');
  const customColor = document.querySelector('#custom-color');
  const colors = [...document.querySelectorAll('.color')];
  const state = { image: null, color: '#f52b7b', zoom: 1, x: 0, y: 0, pointer: null };
  let requestId = 0;

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function draw() {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#faf9f9'; ctx.fillRect(0, 0, size, size);
    // The portrait is clipped beneath the ring and its label.
    ctx.save(); ctx.beginPath(); ctx.arc(frame.cx, frame.cy, frame.photoRadius, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    if (state.image) {
      const base = Math.max(frame.photoRadius * 2 / state.image.naturalWidth, frame.photoRadius * 2 / state.image.naturalHeight);
      const width = state.image.naturalWidth * base * state.zoom;
      const height = state.image.naturalHeight * base * state.zoom;
      ctx.drawImage(state.image, frame.cx - width / 2 + state.x, frame.cy - height / 2 + state.y, width, height);
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(frame.cx, frame.cy, frame.ringRadius, 0, Math.PI * 2); ctx.strokeStyle = state.color; ctx.lineWidth = frame.ringWidth; ctx.stroke();
    roundedRect(234, 970, 1062, 524, 262); ctx.fillStyle = '#faf9f9'; ctx.fill();
    roundedRect(322, 1057, 888, 350, 175); ctx.fillStyle = state.color; ctx.fill();
    const text = canvasCaption.value.trim();
    if (text) {
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let fontSize = 215;
      ctx.font = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`;
      const width = ctx.measureText(text).width;
      if (width > 750) { fontSize *= 750 / width; ctx.font = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`; }
      canvasCaption.style.fontSize = `${fontSize * canvas.getBoundingClientRect().width / size}px`;
      if (document.activeElement !== canvasCaption) ctx.fillText(text, 766, 1232);
    }
  }
  function resetView() { state.zoom = 1; state.x = 0; state.y = 0; draw(); }
  function loadImage(selected) {
    if (!selected) return;
    const id = ++requestId;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { error.textContent = '请选择 JPG、PNG 或 WebP 图片。'; file.value = ''; return; }
    error.textContent = '';
    const url = URL.createObjectURL(selected);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (id !== requestId) return;
      state.image = image; empty.classList.add('hidden'); replaceImage.hidden = false;
      download.disabled = false;
      resetView();
    };
    image.onerror = () => { URL.revokeObjectURL(url); if (id === requestId) { error.textContent = '图片无法读取，请换一张图片重试。'; file.value = ''; } };
    image.src = url;
  }
  file.addEventListener('change', () => {
    loadImage(file.files && file.files[0]);
    file.value = '';
  });
  // Prevent a dropped file from navigating away from the editor.
  ['dragover', 'drop'].forEach(type => window.addEventListener(type, event => {
    if (event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files')) event.preventDefault();
  }));
  dropZone.addEventListener('dragover', event => {
    if (!event.dataTransfer || !Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', event => {
    if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', event => {
    event.preventDefault(); dropZone.classList.remove('drag-over');
    loadImage(event.dataTransfer && event.dataTransfer.files[0]);
  });
  function setZoom(value) {
    const percent = Math.max(50, Math.min(250, Math.round(value)));
    state.zoom = percent / 100; draw();
  }
  canvas.addEventListener('wheel', event => {
    if (!state.image) return;
    event.preventDefault(); setZoom(state.zoom * 100 + (event.deltaY < 0 ? 5 : -5));
  }, { passive: false });
  function touchDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  }
  canvas.addEventListener('touchstart', event => {
    if (!state.image || event.touches.length !== 2) return;
    event.preventDefault(); state.pointer = null;
    dropZone.classList.remove('snap-x', 'snap-y');
    pinch = { distance: touchDistance(event.touches), zoom: state.zoom * 100 };
  }, { passive: false });
  canvas.addEventListener('touchmove', event => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    if (pinch.distance > 0) setZoom(pinch.zoom * touchDistance(event.touches) / pinch.distance);
  }, { passive: false });
  function endPinch(event) { if (event.touches.length < 2) pinch = null; }
  canvas.addEventListener('touchend', endPinch);
  canvas.addEventListener('touchcancel', endPinch);
  canvasCaption.addEventListener('input', draw);
  canvasCaption.addEventListener('focus', draw);
  canvasCaption.addEventListener('blur', draw);
  window.addEventListener('resize', draw);
  function setColor(value, active) {
    state.color = value; customColor.value = value;
    colors.forEach(button => { const chosen = button === active; button.classList.toggle('active', chosen); button.setAttribute('aria-pressed', String(chosen)); });
    draw();
  }
  colors.forEach(button => button.addEventListener('click', () => setColor(button.dataset.color, button)));
  customColor.addEventListener('input', () => setColor(customColor.value, null));
  canvas.addEventListener('pointerdown', event => {
    if (!state.image) return;
    if (pinch || (event.pointerType === 'touch' && !event.isPrimary)) return;
    event.preventDefault(); state.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, rawX: state.x, rawY: state.y };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!state.pointer || event.pointerId !== state.pointer.id) return;
    const ratio = size / canvas.getBoundingClientRect().width;
    state.pointer.rawX += (event.clientX - state.pointer.x) * ratio;
    state.pointer.rawY += (event.clientY - state.pointer.y) * ratio;
    const threshold = 9 * ratio;
    const snapX = Math.abs(state.pointer.rawX) <= threshold;
    const snapY = Math.abs(state.pointer.rawY) <= threshold;
    state.x = snapX ? 0 : state.pointer.rawX;
    state.y = snapY ? 0 : state.pointer.rawY;
    dropZone.classList.toggle('snap-x', snapX);
    dropZone.classList.toggle('snap-y', snapY);
    state.pointer.x = event.clientX; state.pointer.y = event.clientY; draw();
  });
  function endPointer(event) {
    if (state.pointer && event.pointerId === state.pointer.id) {
      state.pointer = null; dropZone.classList.remove('snap-x', 'snap-y');
    }
  }
  canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
  async function readUsageCount() {
    try {
      const response = await fetch(`${counterUrl}/get/${counterPath}`, { cache: 'no-store', credentials: 'omit' });
      if (counting) return;
      if (response.status === 404) { usageNumber.textContent = '0'; usageCount.hidden = false; return; }
      if (!response.ok) return;
      const data = await response.json();
      if (!Number.isSafeInteger(data.value) || data.value < 0) return;
      usageNumber.textContent = data.value.toLocaleString('zh-CN');
      usageCount.hidden = false;
    } catch (_) { /* The editor remains usable if the counter is unavailable. */ }
  }
  async function countDownload() {
    if (counting) return;
    try { if (localStorage.getItem(countedKey)) return; } catch (_) { return; }
    counting = true;
    try {
      const response = await fetch(`${counterUrl}/hit/${counterPath}`, { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) return;
      const data = await response.json();
      if (!Number.isSafeInteger(data.value) || data.value < 0) return;
      localStorage.setItem(countedKey, '1');
      usageNumber.textContent = data.value.toLocaleString('zh-CN');
      usageCount.hidden = false;
    } catch (_) { /* Retry on a later download if the counter is unavailable. */ }
    finally { counting = false; }
  }
  async function initializeUsageCount() {
    await readUsageCount();
    try { if (localStorage.getItem(previousCountedKey) && !localStorage.getItem(countedKey)) await countDownload(); } catch (_) {}
  }
  initializeUsageCount();
  download.addEventListener('click', () => {
    if (!state.image) return;
    canvas.toBlob(blob => {
      if (!blob) { error.textContent = '图片生成失败，请换一张图片重试。'; return; }
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = '我的头像.png'; document.body.appendChild(link); link.click(); link.remove();
      countDownload();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, 'image/png');
  });
  draw();
})();
