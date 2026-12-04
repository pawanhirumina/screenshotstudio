const $ = (id) => document.getElementById(id);

const mediaInput = $('mediaInput');
const mediaName = $('mediaName');
const screenshotImg = $('screenshot');
const placeholder = $('placeholder');
const frame = $('frame');
const canvas = $('canvas');

const aspectRatioGroup = $('aspectRatio');
const bgColor = $('bgColor');
const bgImageInput = $('bgImageInput');
const bgImageName = $('bgImageName');
const swatches = $('swatches');

const radiusInput = $('radius');
const paddingInput = $('padding');
const shadowInput = $('shadow');
const scaleInput = $('scale');
const radiusNumber = $('radiusNumber');
const paddingNumber = $('paddingNumber');
const shadowNumber = $('shadowNumber');
const scaleNumber = $('scaleNumber');

const exportImageBtn = $('exportImageBtn');
const resetBtn = $('resetBtn');
const statusEl = $('status');

const DEFAULTS = {
  bg: 'linear-gradient(135deg, #6366f1 0%, #a855f7 52%, #ec4899 100%)',
  ratio: '16:9',
  radius: 20,
  padding: 72,
  shadow: 45,
  scale: 100,
};

const RATIOS = {
  '16:9': { w: 16, h: 9 },
  '1:1': { w: 1, h: 1 },
  '9:16': { w: 9, h: 16 },
  '4:3': { w: 4, h: 3 },
};

const state = {
  hasImage: false,
  bgType: 'gradient', // gradient | color | image
  bgValue: DEFAULTS.bg,
  bgImageUrl: null,
  bgImageElement: null,
  aspectRatio: DEFAULTS.ratio,
  busy: false,
};

function setStatus(message = '', type = 'info') {
  statusEl.textContent = message;
  statusEl.dataset.type = type;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fileLabel(file, fallback) {
  if (!file?.name) return fallback;
  return file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name;
}

function revokeUrl(url) {
  if (url) URL.revokeObjectURL(url);
}

function syncControl(range, number) {
  number.value = range.value;
}

function updateRangeFill(range) {
  const min = Number(range.min);
  const max = Number(range.max);
  const val = Number(range.value);
  const pct = ((val - min) / (max - min)) * 100;
  range.style.backgroundSize = `${pct}% 100%, 100% 100%`;
}

function applyShadow(value) {
  const amount = Number(value);
  if (amount === 0) {
    frame.style.boxShadow = 'none';
    return;
  }
  const y = Math.round(12 + amount * 0.45);
  const blur = Math.round(24 + amount * 0.9);
  const alpha = (amount / 100 * 0.5).toFixed(2);
  const alpha2 = (amount / 100 * 0.28).toFixed(2);
  frame.style.boxShadow = `0 ${y}px ${blur}px -12px rgba(0,0,0,${alpha}), 0 ${Math.round(y * 0.35)}px ${Math.round(blur * 0.45)}px -10px rgba(0,0,0,${alpha2})`;
}

function fitFrameToMedia() {
  if (!state.hasImage || !screenshotImg.naturalWidth || !screenshotImg.naturalHeight) {
    frame.style.width = '';
    frame.style.height = '';
    return;
  }

  const padding = clamp(Number(paddingInput.value), Number(paddingInput.min), Number(paddingInput.max));
  const scale = clamp(Number(scaleInput.value), Number(scaleInput.min), Number(scaleInput.max)) / 100;
  const cRect = canvas.getBoundingClientRect();
  const availableW = Math.max(0, cRect.width - padding * 2);
  const availableH = Math.max(0, cRect.height - padding * 2);
  const ar = screenshotImg.naturalWidth / screenshotImg.naturalHeight;

  let w = availableW * scale;
  let h = w / ar;
  if (h > availableH * scale) {
    h = availableH * scale;
    w = h * ar;
  }

  frame.style.width = `${Math.max(0, w)}px`;
  frame.style.height = `${Math.max(0, h)}px`;
}

function render() {
  const radius = clamp(Number(radiusInput.value), Number(radiusInput.min), Number(radiusInput.max));
  const padding = clamp(Number(paddingInput.value), Number(paddingInput.min), Number(paddingInput.max));
  const shadow = clamp(Number(shadowInput.value), Number(shadowInput.min), Number(shadowInput.max));
  const scale = clamp(Number(scaleInput.value), Number(scaleInput.min), Number(scaleInput.max));

  radiusInput.value = String(radius);
  paddingInput.value = String(padding);
  shadowInput.value = String(shadow);
  scaleInput.value = String(scale);

  syncControl(radiusInput, radiusNumber);
  syncControl(paddingInput, paddingNumber);
  syncControl(shadowInput, shadowNumber);
  syncControl(scaleInput, scaleNumber);
  [radiusInput, paddingInput, shadowInput, scaleInput].forEach(updateRangeFill);

  frame.style.borderRadius = `${radius}px`;
  canvas.style.padding = `${padding}px`;
  frame.style.transform = 'none';
  fitFrameToMedia();
  applyShadow(shadow);
}

function bindRangeAndNumber(range, number) {
  range.addEventListener('input', render);
  number.addEventListener('input', () => {
    if (number.value === '') return;
    const value = clamp(Number(number.value), Number(number.min), Number(number.max));
    range.value = String(value);
    render();
  });
  const commit = () => {
    const raw = number.value === '' ? Number(range.value) : Number(number.value);
    const value = clamp(raw, Number(number.min), Number(number.max));
    number.value = String(value);
    range.value = String(value);
    render();
  };
  number.addEventListener('blur', commit);
  number.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); number.blur(); }
  });
}

function setActiveSwatch(activeBtn) {
  swatches.querySelectorAll('.swatch').forEach((btn) => {
    const isActive = btn === activeBtn;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-checked', String(isActive));
  });
}

function setActiveRatio(ratio) {
  state.aspectRatio = ratio;
  const { w, h } = RATIOS[ratio] || RATIOS['16:9'];
  canvas.style.setProperty('--canvas-aspect', `${w} / ${h}`);
  aspectRatioGroup.querySelectorAll('.seg').forEach((btn) => {
    const active = btn.dataset.ratio === ratio;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function clearBackgroundImage() {
  if (state.bgImageUrl) {
    revokeUrl(state.bgImageUrl);
    state.bgImageUrl = null;
  }
  state.bgImageElement = null;
  bgImageInput.value = '';
  bgImageName.textContent = 'BG image';
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function setBackground(bg, { type = 'gradient', activeSwatch = null, clearImage = true } = {}) {
  if (clearImage) clearBackgroundImage();
  state.bgType = type;
  state.bgValue = bg;
  canvas.style.backgroundImage = bg.startsWith('url(') ? bg : (type === 'color' ? 'none' : bg);
  canvas.style.backgroundColor = type === 'color' ? bg : (bg.startsWith('url(') ? '#09090b' : 'transparent');
  setActiveSwatch(activeSwatch);
}

function setHasImage(hasImage) {
  state.hasImage = hasImage;
  screenshotImg.hidden = !hasImage;
  placeholder.hidden = hasImage;
  frame.classList.toggle('has-placeholder', !hasImage);
  if (!hasImage) {
    frame.style.width = '';
    frame.style.height = '';
  }
}

function clearMedia() {
  screenshotImg.removeAttribute('src');
  mediaInput.value = '';
  mediaName.textContent = 'Upload image';
  setHasImage(false);
}

function loadImageFile(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    screenshotImg.src = url;
    screenshotImg.onload = () => URL.revokeObjectURL(url);
    mediaName.textContent = fileLabel(file, 'Image');
    setHasImage(true);
    render();
    setStatus('Image loaded.', 'success');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    setStatus('Could not load image.', 'error');
  };
  img.src = url;
}

function splitGradientArgs(str) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of str) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(current.trim()); current = ''; }
    else current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseLinearGradient(ctx, css, width, height) {
  try {
    const m = css.match(/linear-gradient\((.+)\)$/);
    if (!m) return null;
    const parts = splitGradientArgs(m[1]);
    if (parts.length < 2) return null;
    let angle = 180;
    let stops = parts;
    const angleMatch = parts[0].match(/^(-?\d*\.?\d+)deg$/);
    if (angleMatch) { angle = parseFloat(angleMatch[1]); stops = parts.slice(1); }
    const rad = ((angle - 90) * Math.PI) / 180;
    const x = Math.cos(rad), y = Math.sin(rad);
    const len = Math.abs(width * x) + Math.abs(height * y);
    const cx = width / 2, cy = height / 2;
    const g = ctx.createLinearGradient(cx - x * len / 2, cy - y * len / 2, cx + x * len / 2, cy + y * len / 2);
    stops.forEach((stop, i) => {
      const sm = stop.trim().match(/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|[a-z]+)\s*(\d*\.?\d+%)?$/);
      if (!sm) return;
      const offset = sm[2] ? parseFloat(sm[2]) / 100 : i / (stops.length - 1);
      g.addColorStop(clamp(offset, 0, 1), sm[1]);
    });
    return g;
  } catch { return null; }
}

function drawCoverImage(ctx, img, width, height) {
  const ratio = Math.max(width / img.width, height / img.height);
  const sw = width / ratio;
  const sh = height / ratio;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
}

function drawBackground(ctx, width, height) {
  const color = canvas.style.backgroundColor;

  if (state.bgType === 'image' && state.bgImageElement?.complete) {
    drawCoverImage(ctx, state.bgImageElement, width, height);
    return;
  }

  if (state.bgType === 'gradient') {
    const grad = parseLinearGradient(ctx, state.bgValue, width, height);
    ctx.fillStyle = grad || color || '#6366f1';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  ctx.fillStyle = (state.bgType === 'color' ? state.bgValue : color) || '#6366f1';
  ctx.fillRect(0, 0, width, height);
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function getExportScale() {
  const dpr = Math.max(window.devicePixelRatio || 1, 2);
  const cRect = canvas.getBoundingClientRect();
  const fRect = frame.getBoundingClientRect();
  let scale = dpr;

  if (screenshotImg.naturalWidth && screenshotImg.naturalHeight) {
    const ratio = Math.min(fRect.width / screenshotImg.naturalWidth, fRect.height / screenshotImg.naturalHeight) || 1;
    scale = Math.max(scale, 1 / ratio);
  }

  const maxDim = 3840;
  const maxScaleByDim = maxDim / Math.max(cRect.width, cRect.height || 1);
  const cap = Math.min(4, maxScaleByDim);
  return clamp(scale, 1.5, Math.max(1.5, cap));
}

async function renderToCanvas(targetCanvas) {
  const cRect = canvas.getBoundingClientRect();
  const fRect = frame.getBoundingClientRect();
  const scaleFactor = getExportScale();
  const w = Math.round(cRect.width * scaleFactor);
  const h = Math.round(cRect.height * scaleFactor);
  targetCanvas.width = w;
  targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scaleFactor, scaleFactor);

  drawBackground(ctx, cRect.width, cRect.height);

  const fx = fRect.left - cRect.left;
  const fy = fRect.top - cRect.top;
  const fw = fRect.width;
  const fh = fRect.height;
  const radius = parseFloat(getComputedStyle(frame).borderRadius) || 0;

  const shadowVal = Number(shadowInput.value);
  if (shadowVal > 0) {
    const y = Math.round(12 + shadowVal * 0.45);
    const blur = Math.round(24 + shadowVal * 0.9);
    const alpha = shadowVal / 100 * 0.5;
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetY = y;
    ctx.fillStyle = '#111';
    roundedRectPath(ctx, fx, fy, fw, fh, radius);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  roundedRectPath(ctx, fx, fy, fw, fh, radius);
  ctx.clip();

  if (state.hasImage && screenshotImg.complete && screenshotImg.naturalWidth) {
    const sw = screenshotImg.naturalWidth;
    const sh = screenshotImg.naturalHeight;
    const ratio = Math.min(fw / sw, fh / sh);
    const dw = sw * ratio;
    const dh = sh * ratio;
    const dx = fx + (fw - dw) / 2;
    const dy = fy + (fh - dh) / 2;
    ctx.drawImage(screenshotImg, dx, dy, dw, dh);
  }
  ctx.restore();
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportImage() {
  if (!state.hasImage) { setStatus('Upload an image first.', 'error'); return; }
  if (state.busy) return;
  state.busy = true;
  exportImageBtn.disabled = true;
  setStatus('Rendering PNG...', 'info');
  try {
    const out = document.createElement('canvas');
    await renderToCanvas(out);
    const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Blob creation failed');
    downloadBlob(blob, 'screenshot.png');
    setStatus('PNG exported.', 'success');
  } catch (err) {
    console.error(err);
    setStatus('Export failed.', 'error');
  } finally {
    state.busy = false;
    exportImageBtn.disabled = false;
  }
}

function resetAll() {
  clearMedia();
  radiusInput.value = String(DEFAULTS.radius);
  paddingInput.value = String(DEFAULTS.padding);
  shadowInput.value = String(DEFAULTS.shadow);
  scaleInput.value = String(DEFAULTS.scale);
  bgColor.value = '#6366f1';
  setActiveRatio(DEFAULTS.ratio);
  const firstSwatch = swatches.querySelector('.swatch');
  setBackground(DEFAULTS.bg, { type: 'gradient', activeSwatch: firstSwatch });
  render();
  setStatus('Reset.', 'info');
}

// Events
mediaInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) { setStatus('Use an image file.', 'error'); return; }
  loadImageFile(file);
});

aspectRatioGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg');
  if (!btn) return;
  setActiveRatio(btn.dataset.ratio);
});

swatches.addEventListener('click', (e) => {
  const btn = e.target.closest('.swatch');
  if (!btn) return;
  setBackground(btn.dataset.bg, { type: 'gradient', activeSwatch: btn });
});

bgColor.addEventListener('input', (e) => {
  setBackground(e.target.value, { type: 'color', activeSwatch: null });
});

bgImageInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file || !file.type.startsWith('image/')) return;
  clearBackgroundImage();
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    state.bgImageUrl = url;
    state.bgImageElement = img;
    state.bgType = 'image';
    state.bgValue = `url("${url}")`;
    canvas.style.backgroundImage = `url("${url}")`;
    canvas.style.backgroundColor = '#09090b';
    bgImageName.textContent = fileLabel(file, 'BG image');
    setActiveSwatch(null);
  } catch {
    URL.revokeObjectURL(url);
    setStatus('Could not load background image.', 'error');
  }
});

bindRangeAndNumber(radiusInput, radiusNumber);
bindRangeAndNumber(paddingInput, paddingNumber);
bindRangeAndNumber(shadowInput, shadowNumber);
bindRangeAndNumber(scaleInput, scaleNumber);

exportImageBtn.addEventListener('click', exportImage);
resetBtn.addEventListener('click', resetAll);

window.addEventListener('resize', () => {
  if (state.hasImage) render();
});

// Init
setActiveRatio(DEFAULTS.ratio);
setBackground(DEFAULTS.bg, { type: 'gradient', activeSwatch: swatches.querySelector('.swatch') });
render();
setStatus('Ready.', 'info');
