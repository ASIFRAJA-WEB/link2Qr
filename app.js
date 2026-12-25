(function () {
  const HISTORY_KEY = 'link2qr_history_v3';
  const THEME_KEY = 'link2qr_theme';

  const tabs = document.querySelectorAll('.tab');
  const panels = document.querySelectorAll('.panel');
  const themeToggle = document.getElementById('themeToggle');
  const generateBtn = document.getElementById('generateBtn');
  const pasteBtn = document.getElementById('pasteBtn');
  const savePngBtn = document.getElementById('savePngBtn');
  const saveStampBtn = document.getElementById('saveStampBtn');
  const saveSvgBtn = document.getElementById('saveSvgBtn');
  const shareBtn = document.getElementById('shareBtn');
  const clearBtn = document.getElementById('clearBtn');
  const qrDiv = document.getElementById('qrcode');
  const stamp = document.getElementById('stamp');
  const stampCaption = document.getElementById('stampCaption');
  const customCaption = document.getElementById('customCaption');
  const logoInput = document.getElementById('logoInput');
  const logoLabel = document.getElementById('logoLabel');
  const removeLogoBtn = document.getElementById('removeLogoBtn');
  const emptyState = document.getElementById('emptyState');
  const toastEl = document.getElementById('toast');
  const fgColor = document.getElementById('fgColor');
  const bgColor = document.getElementById('bgColor');
  const ecLevel = document.getElementById('ecLevel');
  const historyWrap = document.getElementById('historyWrap');
  const historyList = document.getElementById('historyList');
  const historySearch = document.getElementById('historySearch');
  const historyClearBtn = document.getElementById('historyClearBtn');

  let activeTab = 'link';
  let currentValue = '';
  let currentLabel = '';
  let logoImg = null;
  let toastTimer = null;

  // Theme
  const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
    themeToggle.textContent = next === 'dark' ? '☀️' : '🌙';
  });

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  function truncate(str, n) {
    return str.length > n ? str.slice(0, n - 1) + '…' : str;
  }

  tabs.forEach(t => t.addEventListener('click', () => {
    activeTab = t.dataset.tab;
    tabs.forEach(b => b.classList.toggle('active', b === t));
    panels.forEach(p => p.classList.toggle('active', p.id === 'panel-' + activeTab));
  }));

  // Logo Upload
  logoInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        logoImg = img;
        ecLevel.value = 'H'; // High error correction for logo safety
        logoLabel.textContent = truncate(file.name, 18);
        removeLogoBtn.hidden = false;
        showToast('Logo added (EC set to H)');
        if (currentValue) renderQr(currentValue, currentLabel);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  removeLogoBtn.addEventListener('click', () => {
    logoImg = null;
    logoInput.value = '';
    logoLabel.textContent = 'Add Center Logo';
    removeLogoBtn.hidden = true;
    if (currentValue) renderQr(currentValue, currentLabel);
  });

  function buildPayload() {
    if (activeTab === 'link') {
      const raw = document.getElementById('linkInput').value.trim();
      if (!raw) { showToast('Enter a link first'); return null; }
      let val = raw;
      if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(val) && /^[^\s]+\.[a-zA-Z]{2,}(\/|$)/.test(val)) {
        val = 'https://' + val;
      }
      return { type: 'LINK', payload: val, label: val };
    }
    if (activeTab === 'upi') {
      const pa = document.getElementById('upiId').value.trim();
      const pn = document.getElementById('upiName').value.trim();
      const am = document.getElementById('upiAmount').value.trim();
      if (!pa || !pa.includes('@')) { showToast('Valid UPI ID enter pannunga'); return null; }
      const params = new URLSearchParams({ pa });
      if (pn) params.set('pn', pn);
      if (am && Number(am) > 0) params.set('am', am);
      params.set('cu', 'INR');
      return { type: 'UPI', payload: 'upi://pay?' + params.toString(), label: pn ? `${pn}${am ? ' • ₹' + am : ''}` : pa };
    }
    if (activeTab === 'wifi') {
      const ssid = document.getElementById('wifiSsid').value.trim();
      const pass = document.getElementById('wifiPass').value;
      const enc = document.getElementById('wifiEnc').value;
      if (!ssid) { showToast('Wi-Fi name enter pannunga'); return null; }
      const esc = s => s.replace(/([\\;,:"])/g, '\\$1');
      return { type: 'WIFI', payload: `WIFI:T:${enc};S:${esc(ssid)};P:${enc === 'nopass' ? '' : esc(pass)};;`, label: ssid };
    }
    if (activeTab === 'wa') {
      const phone = document.getElementById('waPhone').value.replace(/\D/g, '');
      const msg = document.getElementById('waMsg').value.trim();
      if (phone.length < 10) { showToast('Valid phone number enter pannunga'); return null; }
      return { type: 'WA', payload: `https://wa.me/${phone}${msg ? '?text=' + encodeURIComponent(msg) : ''}`, label: '+' + phone };
    }
    return null;
  }

  function drawLogoOnCanvas(canvas) {
    if (!logoImg || !canvas) return;
    const ctx = canvas.getContext('2d');
    const size = Math.round(canvas.width * 0.22);
    const x = (canvas.width - size) / 2;
    const y = (canvas.height - size) / 2;
    ctx.fillStyle = bgColor.value;
    ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    ctx.drawImage(logoImg, x, y, size, size);
  }

  function renderQr(payload, label) {
    if (typeof QRCode === 'undefined') {
      showToast('qrcode.min.js missing — local file add pannunga');
      return;
    }
    qrDiv.innerHTML = '';
    const ecMap = { L: QRCode.CorrectLevel.L, M: QRCode.CorrectLevel.M, Q: QRCode.CorrectLevel.Q, H: QRCode.CorrectLevel.H };
    new QRCode(qrDiv, {
      text: payload,
      width: 220,
      height: 220,
      colorDark: fgColor.value,
      colorLight: bgColor.value,
      correctLevel: ecMap[ecLevel.value] || QRCode.CorrectLevel.M
    });

    const canvas = qrDiv.querySelector('canvas');
    if (canvas) {
      drawLogoOnCanvas(canvas);
      const fallbackImg = qrDiv.querySelector('img');
      if (fallbackImg) fallbackImg.style.display = 'none';
    }

    qrDiv.style.background = bgColor.value;
    currentValue = payload;
    currentLabel = customCaption.value.trim() || label;
    stampCaption.textContent = truncate(currentLabel, 42);
    emptyState.style.display = 'none';

    stamp.classList.remove('show');
    void stamp.offsetWidth;
    requestAnimationFrame(() => stamp.classList.add('show'));

    savePngBtn.disabled = false;
    saveStampBtn.disabled = false;
    saveSvgBtn.disabled = false;
    shareBtn.disabled = false;
  }

  function getHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
    catch { return []; }
  }

  function saveToHistory(entry) {
    const list = getHistory().filter(i => i.payload !== entry.payload);
    list.unshift(entry);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 12)));
    renderHistory();
  }

  function renderHistory() {
    const q = historySearch.value.trim().toLowerCase();
    const list = getHistory().filter(i =>
      !q || i.label.toLowerCase().includes(q) || i.type.toLowerCase().includes(q)
    );
    historyWrap.hidden = getHistory().length === 0;
    historyList.innerHTML = '';
    list.forEach(item => {
      const el = document.createElement('div');
      el.className = 'history-item';
      el.innerHTML = `<span class="h-badge">${item.type}</span><span class="h-label"></span><button class="h-del" type="button" title="Delete">✕</button>`;
      el.querySelector('.h-label').textContent = item.label;
      el.addEventListener('click', (e) => {
        if (e.target.classList.contains('h-del')) return;
        renderQr(item.payload, item.label);
        showToast('Loaded from history');
      });
      el.querySelector('.h-del').addEventListener('click', () => {
        const updated = getHistory().filter(i => i.payload !== item.payload);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
        renderHistory();
      });
      historyList.appendChild(el);
    });
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function savePng() {
    const canvas = qrDiv.querySelector('canvas');
    if (!canvas) return;
    triggerDownload(canvas.toDataURL('image/png'), 'link2qr.png');
    showToast('PNG saved');
  }

  function saveStamp() {
    const canvas = qrDiv.querySelector('canvas');
    if (!canvas) return;
    const out = document.createElement('canvas');
    const pad = 28, qrSize = 220, whitePad = 10, captionH = 38;
    out.width = qrSize + whitePad * 2 + pad * 2;
    out.height = qrSize + whitePad * 2 + pad * 2 + captionH;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#F1E8D9';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#D9CBAE';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, out.width - 20, out.height - 20);
    ctx.fillStyle = bgColor.value;
    ctx.fillRect(pad, pad, qrSize + whitePad * 2, qrSize + whitePad * 2);
    ctx.drawImage(canvas, pad + whitePad, pad + whitePad, qrSize, qrSize);
    ctx.fillStyle = '#6B5A3E';
    ctx.font = '12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(truncate(currentLabel, 38), out.width / 2, pad + whitePad * 2 + qrSize + 28);
    triggerDownload(out.toDataURL('image/png'), 'link2qr-stamp.png');
    showToast('Stamp PNG saved');
  }

  function saveSvg() {
    const canvas = qrDiv.querySelector('canvas');
    if (!canvas) return;
    const pngData = canvas.toDataURL('image/png');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><image href="${pngData}" width="${canvas.width}" height="${canvas.height}"/></svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'link2qr.svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('SVG saved');
  }

  async function shareQr() {
    const canvas = qrDiv.querySelector('canvas');
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      try {
        const file = blob ? new File([blob], 'link2qr.png', { type: 'image/png' }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Link2QR', text: currentLabel });
        } else if (navigator.share) {
          await navigator.share({ title: 'Link2QR', text: currentValue });
        } else {
          await navigator.clipboard.writeText(currentValue);
          showToast('Copied to clipboard');
        }
      } catch (err) {
        if (err && err.name !== 'AbortError') showToast('Could not share');
      }
    }, 'image/png');
  }

  function clearAll() {
    currentValue = ''; currentLabel = '';
    qrDiv.innerHTML = '';
    stamp.classList.remove('show');
    emptyState.style.display = 'block';
    savePngBtn.disabled = true;
    saveStampBtn.disabled = true;
    saveSvgBtn.disabled = true;
    shareBtn.disabled = true;
  }

  generateBtn.addEventListener('click', () => {
    const data = buildPayload();
    if (!data) return;
    const displayLabel = customCaption.value.trim() || data.label;
    renderQr(data.payload, displayLabel);
    saveToHistory({ type: data.type, payload: data.payload, label: displayLabel });
  });

  pasteBtn.addEventListener('click', async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) { document.getElementById('linkInput').value = t.trim(); showToast('Pasted'); }
      else showToast('Clipboard empty-a irukku');
    } catch { showToast('Paste permission kedaikala'); }
  });

  savePngBtn.addEventListener('click', savePng);
  saveStampBtn.addEventListener('click', saveStamp);
  saveSvgBtn.addEventListener('click', saveSvg);
  shareBtn.addEventListener('click', shareQr);
  clearBtn.addEventListener('click', clearAll);
  historySearch.addEventListener('input', renderHistory);
  historyClearBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    showToast('History cleared');
  });

  [fgColor, bgColor, ecLevel].forEach(el => {
    el.addEventListener('change', () => {
      if (currentValue) renderQr(currentValue, currentLabel);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') clearAll();
  });
  const IMGBB_API_KEY = "723f70de978141bc49801f16074347ee";

  const uploadPhotoBtn = document.getElementById("uploadPhotoBtn");
  const photoInput = document.getElementById("photoInput");

  if (photoInput) {
    photoInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      const nameEl = document.getElementById("photoFileName");
      if (nameEl) nameEl.textContent = file ? file.name : "No photo selected";
    });
  }

  if (uploadPhotoBtn) {
    uploadPhotoBtn.addEventListener("click", async () => {
      const statusEl = document.getElementById("photoStatus");
      const file = photoInput ? photoInput.files[0] : null;

      if (!file) {
        statusEl.textContent = "FIRST SELECT A PHOTO !";
        return;
      }

      if (!IMGBB_API_KEY || IMGBB_API_KEY === "UNGA_IMGBB_API_KEY_INGA_PODUNGA") {
        statusEl.textContent = "ImgBB API Key podala bro!";
        return;
      }

      statusEl.textContent = "Uploading...";

      const formData = new FormData();
      formData.append("image", file);

      try {
        const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();

        if (data.success) {
          const imageUrl = data.data.url;
          const displayLabel = customCaption.value.trim() || file.name;
          statusEl.textContent = "Link ready: " + imageUrl;

          renderQr(imageUrl, displayLabel);
          saveToHistory({ type: 'PHOTO', payload: imageUrl, label: displayLabel });
          showToast('Photo QR generated!');
        } else {
          statusEl.textContent = "Upload fail: " + (data.error?.message || "Please try again.");
        }
      } catch (err) {
        statusEl.textContent = "Error: " + err.message;
        console.error(err);
      }
    });
  }

  renderHistory();
})();