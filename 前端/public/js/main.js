// ============================================================
// 配置与全局状态
// ============================================================
const BACKEND_URL = 'http://localhost:5000';

let currentUser = null;

const state = {
    detect: { file: null, base64: null },
    align: { file: null, base64: null },
    analyze: { file: null, base64: null },
    extract: { file: null, base64: null },
    compare: { file1: null, file2: null, base641: null, base642: null },
    register: { file: null, base64: null },
    search: { file: null, base64: null },
    batch: { files: [] }
};

async function checkAuth() {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    if (!token) {
        window.location.href = 'login.html';
        return false;
    }

    try {
        const response = await fetch(`${BACKEND_URL}/api/auth/verify`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ token })
        });

        const result = await response.json();

        if (result.success) {
            currentUser = result.user;
            updateUserInfo();
            return true;
        } else {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = 'login.html';
            return false;
        }
    } catch (error) {
        console.error('认证验证失败:', error);
        window.location.href = 'login.html';
        return false;
    }
}

function updateUserInfo() {
    const userInfo = document.getElementById('user-info');
    if (userInfo && currentUser) {
        const roleText = currentUser.role === 'guest' ? '游客' : '用户';
        userInfo.innerHTML = `
            <span class="username">${currentUser.username}</span>
            <span class="user-role">${roleText}</span>
            <button class="logout-btn" onclick="logout()">登出</button>
        `;
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    currentUser = null;
    window.location.href = 'login.html';
}

// ============================================================
// 工具函数
// ============================================================
function showLoading(msg) {
    const div = document.createElement('div');
    div.className = 'loading-overlay active';
    div.id = 'global-loading';
    div.innerHTML = '<div class="loading-content"><div class="loading-spinner"></div><div class="loading-text">' + msg + '</div></div>';
    document.body.appendChild(div);
}

function hideLoading() {
    const el = document.getElementById('global-loading');
    if (el) el.remove();
}

function showError(containerId, msg) {
    const c = document.getElementById(containerId);
    if (!c) return;
    c.innerHTML = '<div class="error-message">❌ ' + msg + '</div>';
}

function showSuccess(containerId, msg) {
    const c = document.getElementById(containerId);
    if (!c) return;
    c.innerHTML = '<div class="success-message">✅ ' + msg + '</div>';
}

function setEmpty(containerId, icon, text) {
    const c = document.getElementById(containerId);
    if (!c) return;
    c.innerHTML = '<div class="empty-state"><span class="empty-icon">' + icon + '</span><span>' + text + '</span></div>';
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function imgOrUrl(url) {
    if (!url) return '';
    if (url.startsWith('/')) return BACKEND_URL + url;
    if (url.startsWith('http')) return url;
    return url;
}

// ============================================================
// Tab 切换 - 两级结构
// 一级 main-tab (切换大板块) / 二级 sub-tab (切换人脸识别下的子功能)
// ============================================================
function initTabs() {
    // 一级板块切换
    const mainTabs = document.querySelectorAll('.main-tab');
    const mainPanels = document.querySelectorAll('.main-panel');
    mainTabs.forEach(btn => {
        btn.addEventListener('click', () => {
            const mainKey = btn.dataset.main;
            mainTabs.forEach(x => x.classList.remove('active'));
            mainPanels.forEach(x => x.classList.remove('active'));
            btn.classList.add('active');
            const panel = document.querySelector('.main-panel[data-main="' + mainKey + '"]');
            if (panel) panel.classList.add('active');

            // 切到"人脸库管理"tab 时重新加载
            if (mainKey === 'face') {
                // 默认激活的 sub-tab 已经在 HTML 中；
                // 如果用户在切到人脸识别主板块时，当前 sub-tab 是 database，也应重新加载
                const activeSub = document.querySelector('.sub-tab.active');
                const subKey = activeSub ? activeSub.dataset.sub : null;
                if (subKey === 'database') loadDatabase();
                if (subKey === 'search' || subKey === 'batch') refreshDbCount();
            }
        });
    });

    // 二级子板块切换（人脸识别下的子功能）
    const subTabs = document.querySelectorAll('.sub-tab');
    const subPanels = document.querySelectorAll('.sub-panel');
    subTabs.forEach(btn => {
        btn.addEventListener('click', () => {
            const subKey = btn.dataset.sub;
            subTabs.forEach(x => x.classList.remove('active'));
            subPanels.forEach(x => x.classList.remove('active'));
            btn.classList.add('active');
            const panel = document.querySelector('.sub-panel[data-sub="' + subKey + '"]');
            if (panel) panel.classList.add('active');

            if (subKey === 'database') loadDatabase();
            if (subKey === 'search' || subKey === 'batch') refreshDbCount();
        });
    });
}

// ============================================================
// 通用上传绑定（单图）
// ============================================================
function bindSingleUpload(prefix, stateKey) {
    const uploadArea = document.getElementById(prefix + '-upload-area');
    const fileInput = document.getElementById(prefix + '-image-input');
    const previewContainer = document.getElementById(prefix + '-preview-container');
    const previewImg = document.getElementById(prefix + '-preview');
    const removeBtn = document.getElementById(prefix + '-remove-btn');

    async function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('请上传图片文件');
            return;
        }
        state[stateKey].file = file;
        state[stateKey].base64 = await fileToBase64(file);
        previewImg.src = state[stateKey].base64;
        uploadArea.style.display = 'none';
        previewContainer.style.display = 'block';
    }

    uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
    uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
    uploadArea.addEventListener('drop', e => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', e => {
        if (e.target.files[0]) handleFile(e.target.files[0]);
    });
    removeBtn.addEventListener('click', () => {
        state[stateKey].file = null;
        state[stateKey].base64 = null;
        fileInput.value = '';
        uploadArea.style.display = 'block';
        previewContainer.style.display = 'none';
    });
}

// ============================================================
// 1. 人脸检测
// ============================================================
function initDetect() {
    bindSingleUpload('detect', 'detect');
    document.getElementById('detect-submit-btn').addEventListener('click', async () => {
        if (!state.detect.file) { alert('请先上传图片'); return; }
        showLoading('正在检测人脸...');
        try {
            const fd = new FormData();
            fd.append('image', state.detect.file);
            const r = await fetch(BACKEND_URL + '/api/face/detect', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('detect-result', data.error); return; }
            renderDetectResult(data);
        } catch (e) {
            hideLoading();
            showError('detect-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('detect-clear-btn').addEventListener('click', () => {
        setEmpty('detect-result', '📷', '上传图片并点击"开始检测"');
    });
}

function renderDetectResult(data) {
    const c = document.getElementById('detect-result');
    let html = '<div class="compare-summary"><div class="big-similarity">' + data.count + '</div><div style="color:#666;">检测到的人脸数量</div></div>';
    if (data.output_url) {
        html += '<div class="result-grid" style="grid-template-columns:1fr;max-width:900px;margin:0 auto 20px;"><div class="result-card"><img src="' + imgOrUrl(data.output_url) + '" alt="result"><div class="result-card-info"><h4>检测结果图</h4><p>' + (data.output_filename || '') + '</p></div></div></div>';
    }
    if (data.count > 0 && data.faces) {
        html += '<div style="margin-top:20px;"><h3 style="margin-bottom:12px;color:#333;font-size:16px;">人脸详细信息</h3><div class="faces-list">';
        data.faces.forEach((f, idx) => {
            const genderLabel = f.gender ? '<span class="highlight-badge ' + f.gender + '">' + (f.gender === 'male' ? '男' : '女') + '</span>' : '';
            const ageLabel = f.age ? '<span class="highlight-badge" style="background:#f3e5f5;color:#6a1b9a;">年龄 ' + f.age + '</span>' : '';
            html += '<div class="face-item">'
                + '<div class="face-item-header"><span class="face-index">人脸 ' + (idx + 1) + '</span><span class="face-confidence">置信度 ' + (f.confidence * 100).toFixed(1) + '%</span></div>'
                + '<div class="face-bbox">位置: (' + f.bbox.x + ', ' + f.bbox.y + ') 尺寸: ' + f.bbox.width + ' x ' + f.bbox.height + '</div>'
                + '<div class="face-landmarks-count">关键点: ' + f.landmarks_count + ' 个</div>'
                + '<div style="margin-top:8px;display:flex;gap:6px;">' + genderLabel + ageLabel + '</div>'
                + '</div>';
        });
        html += '</div></div>';
    }
    c.innerHTML = html;
}

// ============================================================
// 2. 人脸对齐
// ============================================================
function initAlign() {
    bindSingleUpload('align', 'align');
    document.getElementById('align-submit-btn').addEventListener('click', async () => {
        if (!state.align.file) { alert('请先上传图片'); return; }
        showLoading('正在对齐人脸...');
        try {
            const fd = new FormData();
            fd.append('image', state.align.file);
            const r = await fetch(BACKEND_URL + '/api/face/align', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('align-result', data.error); return; }
            renderAlignResult(data);
        } catch (e) {
            hideLoading();
            showError('align-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('align-clear-btn').addEventListener('click', () => {
        setEmpty('align-result', '🔄', '上传图片并点击"开始对齐"');
    });
}

function renderAlignResult(data) {
    const c = document.getElementById('align-result');
    let html = '<div class="compare-summary"><div class="big-similarity">' + data.count + '</div><div style="color:#666;">已对齐人脸 (标准尺寸 ' + data.align_size + 'x' + data.align_size + ')</div></div>';
    html += '<div class="result-grid">';
    data.aligned_faces.forEach(f => {
        const src = f.image_base64.startsWith('data:') ? f.image_base64 : 'data:image/jpeg;base64,' + f.image_base64;
        html += '<div class="result-card"><img src="' + src + '" alt="aligned"><div class="result-card-info"><h4>对齐人脸 #' + (f.index + 1) + '</h4><p>置信度 ' + (f.confidence * 100).toFixed(1) + '%</p></div></div>';
    });
    html += '</div>';
    c.innerHTML = html;
}

// ============================================================
// 3. 综合分析
// ============================================================
function initAnalyze() {
    bindSingleUpload('analyze', 'analyze');
    document.getElementById('analyze-submit-btn').addEventListener('click', async () => {
        if (!state.analyze.file) { alert('请先上传图片'); return; }
        showLoading('正在综合分析...');
        try {
            const fd = new FormData();
            fd.append('image', state.analyze.file);
            const r = await fetch(BACKEND_URL + '/api/face/analyze', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('analyze-result', data.error); return; }
            renderAnalyzeResult(data);
        } catch (e) {
            hideLoading();
            showError('analyze-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('analyze-clear-btn').addEventListener('click', () => {
        setEmpty('analyze-result', '\uD83E\uDDE0', '上传图片并点击"开始分析"');
    });
}

function renderAnalyzeResult(data) {
    const c = document.getElementById('analyze-result');
    let html = '<div class="compare-summary"><div class="big-similarity">' + data.count + '</div><div style="color:#666;">分析完成，共检测到</div></div>';
    if (data.detect_image_url) {
        html += '<div style="margin-bottom:20px;"><div class="result-card" style="max-width:900px;margin:0 auto;"><img src="' + imgOrUrl(data.detect_image_url) + '" alt="detect"><div class="result-card-info"><h4>检测结果</h4><p>' + (data.detect_image_filename || '') + '</p></div></div></div>';
    }
    html += '<div class="result-grid">';
    data.faces.forEach((f, idx) => {
        const genderLabel = f.gender ? '<span class="highlight-badge ' + f.gender + '">' + (f.gender === 'male' ? '\u7537' : '\u5973') + '</span>' : '';
        const ageLabel = f.age ? '<span class="highlight-badge" style="background:#f3e5f5;color:#6a1b9a;">\u5E74\u9F84 ' + f.age + '</span>' : '';
        const embInfo = f.has_embedding ? '<span class="highlight-badge" style="background:#e8f5e9;color:#2e7d32;">512\u7EF4\u7279\u5F81</span>' : '';
        let alignedImg = '';
        if (f.aligned_image) {
            const src = f.aligned_image.image_base64.startsWith('data:') ? f.aligned_image.image_base64 : 'data:image/jpeg;base64,' + f.aligned_image.image_base64;
            alignedImg = '<img src="' + src + '" alt="aligned">';
        }
        html += '<div class="result-card">' + alignedImg
            + '<div class="result-card-info"><h4>\u4EBA\u8138 #' + (idx + 1) + '</h4>'
            + '<p>\u7F6E\u4FE1\u5EA6: ' + (f.confidence * 100).toFixed(1) + '%</p>'
            + '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">' + genderLabel + ageLabel + embInfo + '</div>'
            + '</div></div>';
    });
    html += '</div>';
    c.innerHTML = html;
}

// ============================================================
// 4. 特征提取
// ============================================================
function initExtract() {
    bindSingleUpload('extract', 'extract');
    document.getElementById('extract-submit-btn').addEventListener('click', async () => {
        if (!state.extract.file) { alert('请先上传图片'); return; }
        showLoading('正在提取特征向量...');
        try {
            const fd = new FormData();
            fd.append('image', state.extract.file);
            const r = await fetch(BACKEND_URL + '/api/face/extract', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('extract-result', data.error); return; }
            renderExtractResult(data);
        } catch (e) {
            hideLoading();
            showError('extract-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('extract-clear-btn').addEventListener('click', () => {
        setEmpty('extract-result', '\uD83D\uDCD0', '上传图片并点击"开始提取"');
    });
}

function renderExtractResult(data) {
    const c = document.getElementById('extract-result');
    let html = '<div class="compare-summary"><div class="big-similarity">' + data.count + '</div><div style="color:#666;">\u63D0\u53D6\u5230 ' + data.feature_length + ' \u7EF4\u6D6E\u70B9\u7279\u5F81\u5411\u91CF (\u6A21\u578B: ' + data.model + ')</div></div>';
    html += '<div style="display:flex;flex-direction:column;gap:12px;">';
    data.embeddings.forEach((e, idx) => {
        const preview = e.embedding.slice(0, 8).map(x => parseFloat(x).toFixed(3)).join(', ');
        html += '<div class="face-item"><div class="face-item-header"><span class="face-index">\u4EBA\u8138 #' + (idx + 1) + '</span><span class="face-confidence">\u7F6E\u4FE1\u5EA6 ' + (e.confidence * 100).toFixed(1) + '%</span></div>'
            + '<div style="font-family:monospace;font-size:12px;color:#555;background:#f0f0f0;padding:8px 12px;border-radius:6px;margin-top:8px;">[ ' + preview + ', ... ] (\u5171 ' + e.embedding.length + ' \u7EF4)</div>'
            + '<button onclick="copyEmbedVector(' + idx + ')" data-emb="' + idx + '" class="copy-btn-embed" style="margin-top:8px;padding:6px 12px;border:none;border-radius:6px;background:#667eea;color:white;cursor:pointer;font-size:12px;">\uD83D\uDCCB \u590D\u5236\u5411\u91CF</button>'
            + '</div>';
    });
    html += '</div>';
    c.innerHTML = html;
    // 绑定复制事件
    document.querySelectorAll('.copy-btn-embed').forEach(btn => {
        btn.addEventListener('click', (ev) => {
            const idxAttr = parseInt(ev.target.getAttribute('data-emb'));
            const emb = data.embeddings[idxAttr];
            const text = JSON.stringify(emb.embedding);
            navigator.clipboard.writeText(text).then(() => {
                alert('\u4EBA\u8138 #' + (idxAttr + 1) + ' \u7684\u7279\u5F81\u5411\u91CF\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F');
            }).catch(() => alert('\u590D\u5236\u5931\u8D25'));
        });
    });
}

function copyEmbedVector(idx) { /* 占位，具体逻辑由事件绑定实现 */ }
window.copyEmbedVector = copyEmbedVector;

// ============================================================
// 5. 人脸比对（两张图片）
// ============================================================
function initCompare() {
    // 图1
    const upload1 = document.getElementById('compare-upload-area-1');
    const input1 = document.getElementById('compare-image-input-1');
    const preview1 = document.getElementById('compare-preview-container-1');
    const previewImg1 = document.getElementById('compare-preview-1');
    const remove1 = document.getElementById('compare-remove-btn-1');
    // 图2
    const upload2 = document.getElementById('compare-upload-area-2');
    const input2 = document.getElementById('compare-image-input-2');
    const preview2 = document.getElementById('compare-preview-container-2');
    const previewImg2 = document.getElementById('compare-preview-2');
    const remove2 = document.getElementById('compare-remove-btn-2');

    async function handle(fileSlot, base64Slot, file, previewEl, uploadEl, previewContainerEl) {
        if (!file.type.startsWith('image/')) { alert('请上传图片文件'); return; }
        state.compare[fileSlot] = file;
        state.compare[base64Slot] = await fileToBase64(file);
        previewEl.src = state.compare[base64Slot];
        uploadEl.style.display = 'none';
        previewContainerEl.style.display = 'block';
    }

    input1.addEventListener('change', e => { if (e.target.files[0]) handle('file1', 'base641', e.target.files[0], previewImg1, upload1, preview1); });
    input2.addEventListener('change', e => { if (e.target.files[0]) handle('file2', 'base642', e.target.files[0], previewImg2, upload2, preview2); });
    remove1.addEventListener('click', () => { state.compare.file1 = null; state.compare.base641 = null; input1.value = ''; upload1.style.display = 'block'; preview1.style.display = 'none'; });
    remove2.addEventListener('click', () => { state.compare.file2 = null; state.compare.base642 = null; input2.value = ''; upload2.style.display = 'block'; preview2.style.display = 'none'; });

    document.getElementById('compare-submit-btn').addEventListener('click', async () => {
        if (!state.compare.file1 || !state.compare.file2) { alert('请上传两张图片'); return; }
        showLoading('正在比对人脸...');
        try {
            const fd = new FormData();
            fd.append('image1', state.compare.file1);
            fd.append('image2', state.compare.file2);
            const r = await fetch(BACKEND_URL + '/api/face/compare', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('compare-result', data.error); return; }
            renderCompareResult(data);
        } catch (e) {
            hideLoading();
            showError('compare-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('compare-clear-btn').addEventListener('click', () => {
        setEmpty('compare-result', '\u2696\uFE0F', '上传两张图片并点击"开始比对"');
    });
}

function renderCompareResult(data) {
    const c = document.getElementById('compare-result');
    const simPercent = (data.similarity * 100).toFixed(1);
    const matchBadge = data.match
        ? '<span class="highlight-badge match">\u2714 \u4E3A\u540C\u4E00\u4EBA</span>'
        : '<span class="highlight-badge nomatch">\u2718 \u4E0D\u662F\u540C\u4E00\u4EBA</span>';

    let html = '<div class="compare-summary"><div class="big-similarity">' + simPercent + '%</div>'
        + '<div style="margin:8px 0;">' + matchBadge + '</div>'
        + '<div style="color:#666;font-size:14px;">余弦相似度 (阈值 ' + (data.threshold * 100).toFixed(0) + '%)</div>'
        + '<div style="color:#888;font-size:13px;margin-top:8px;">' + (data.interpretation || '') + '</div>'
        + '<div class="similarity-bar" style="margin-top:16px;"><div class="similarity-bar-fill" style="width:' + simPercent + '%;"></div></div>'
        + '<div style="margin-top:8px;font-size:12px;color:#888;">图1人脸: ' + data.image1_faces + ' 张 / 图2人脸: ' + data.image2_faces + ' 张 / 欧氏距离: ' + data.distance.toFixed(4) + '</div>'
        + '</div>';

    if (data.all_comparisons && data.all_comparisons.length > 1) {
        html += '<div style="margin-top:20px;"><h3 style="margin-bottom:12px;color:#333;font-size:15px;">所有两两比对结果</h3><div class="faces-list">';
        data.all_comparisons.forEach(cmp => {
            const badge = cmp.match
                ? '<span class="highlight-badge match">\u5339\u914D</span>'
                : '<span class="highlight-badge nomatch">\u4E0D\u5339\u914D</span>';
            html += '<div class="face-item"><div class="face-item-header"><span class="face-index">图1#' + (cmp.face1 + 1) + ' vs 图2#' + (cmp.face2 + 1) + '</span>' + badge + '</div>'
                + '<div style="font-size:13px;color:#555;margin-top:6px;">相似度: ' + (cmp.similarity * 100).toFixed(2) + '% / 距离: ' + cmp.distance.toFixed(4) + '</div>'
                + '</div>';
        });
        html += '</div></div>';
    }
    c.innerHTML = html;
}

// ============================================================
// 6. 人脸注册
// ============================================================
function initRegister() {
    bindSingleUpload('register', 'register');
    document.getElementById('register-submit-btn').addEventListener('click', async () => {
        if (!state.register.file) { alert('请先上传图片'); return; }
        const nameInput = document.getElementById('register-name-input');
        const name = nameInput.value.trim();
        if (!name) { alert('请输入人脸名称'); return; }

        showLoading('正在注册人脸...');
        try {
            const fd = new FormData();
            fd.append('image', state.register.file);
            fd.append('name', name);
            const r = await fetch(BACKEND_URL + '/api/face/register', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('register-result', data.error); return; }
            showSuccess('register-result', '\u2714 ' + (data.message || ('成功注册人脸: ' + name)) + ' (\u5F53\u524D\u5E93\u4E2D\u5171 ' + data.database_count + ' \u4EBA)');
            refreshDbCount();
        } catch (e) {
            hideLoading();
            showError('register-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('register-clear-btn').addEventListener('click', () => {
        setEmpty('register-result', '\uD83D\uDCDD', '填写名称并上传图片后点击"注册人脸"');
    });
}

// ============================================================
// 7. 人脸库搜索
// ============================================================
function initSearch() {
    bindSingleUpload('search', 'search');
    document.getElementById('search-submit-btn').addEventListener('click', async () => {
        if (!state.search.file) { alert('请先上传图片'); return; }
        showLoading('正在搜索人脸库...');
        try {
            const fd = new FormData();
            fd.append('image', state.search.file);
            const r = await fetch(BACKEND_URL + '/api/face/search', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('search-result', data.error); return; }
            renderSearchResult(data);
        } catch (e) {
            hideLoading();
            showError('search-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('search-clear-btn').addEventListener('click', () => {
        setEmpty('search-result', '\uD83D\uDD0E', '先到"人脸注册"功能注册几张人脸，再回来搜索');
    });
    refreshDbCount();
}

function renderSearchResult(data) {
    const c = document.getElementById('search-result');
    let html = '<div class="compare-summary"><div style="color:#666;margin-bottom:8px;">人脸库总人数: <b>' + data.database_count + '</b> / 阈值: <b>' + (data.threshold * 100).toFixed(0) + '%</b></div>';

    // 单一人脸的最佳匹配（快速模式）
    if (data.best_match) {
        const best = data.best_match;
        const matchBadge = data.recognized
            ? '<span class="highlight-badge match">\u8BC6\u522B\u6210\u529F</span>'
            : '<span class="highlight-badge nomatch">\u672A\u8BC6\u522B\u51FA</span>';
        html += '<div class="big-similarity">' + (best.similarity * 100).toFixed(1) + '%</div>'
            + '<div style="margin:8px 0;">' + matchBadge + '</div>'
            + '<div style="color:#333;font-size:16px;font-weight:600;">最佳匹配: ' + best.name + '</div>';
    }

    // 多人脸的详细结果
    if (data.results && data.results.length > 0) {
        html += '</div><div style="margin-top:20px;"><h3 style="margin-bottom:12px;color:#333;font-size:15px;">图中检测到的人脸搜索结果</h3><div class="faces-list">';
        data.results.forEach((r, idx) => {
            const recog = r.recognized ? '<span class="highlight-badge match">\u8BC6\u522B\u6210\u529F: ' + (r.best_match ? r.best_match.name : '') + '</span>' : '<span class="highlight-badge nomatch">\u672A\u8BC6\u522B\u51FA</span>';
            html += '<div class="face-item"><div class="face-item-header"><span class="face-index">人脸 #' + (r.face_index + 1) + '</span>' + recog + '</div>';
            if (r.top_matches && r.top_matches.length > 0) {
                html += '<div style="margin-top:8px;"><div style="font-size:13px;color:#555;margin-bottom:6px;">Top 匹配:</div>';
                r.top_matches.slice(0, 3).forEach(m => {
                    html += '<div style="font-size:12px;color:#666;padding:4px 8px;background:#f5f5f5;border-radius:4px;margin-bottom:4px;">' + m.name + ' - 相似度 ' + (m.similarity * 100).toFixed(1) + '%</div>';
                });
                html += '</div>';
            }
            html += '</div>';
        });
        html += '</div></div>';
    } else {
        html += '</div>';
    }

    if (data.top_matches && !data.results) {
        html += '<div style="margin-top:20px;"><h3 style="margin-bottom:12px;color:#333;font-size:15px;">全部匹配结果 (Top ' + data.top_matches.length + ')</h3><div class="faces-list">';
        data.top_matches.forEach(m => {
            html += '<div class="face-item"><div class="face-item-header"><span class="face-index">' + m.name + '</span><span class="face-confidence">相似度 ' + (m.similarity * 100).toFixed(1) + '%</span></div></div>';
        });
        html += '</div></div>';
    }
    c.innerHTML = html;
}

// ============================================================
// 8. 批量图片处理
// ============================================================
function initBatch() {
    const uploadArea = document.getElementById('batch-upload-area');
    const fileInput = document.getElementById('batch-image-input');
    const previewList = document.getElementById('batch-preview-list');

    fileInput.addEventListener('change', async e => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        state.batch.files = [];
        previewList.innerHTML = '';
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            if (!f.type.startsWith('image/')) continue;
            state.batch.files.push(f);
            const b64 = await fileToBase64(f);
            const item = document.createElement('div');
            item.className = 'batch-preview-item';
            item.innerHTML = '<img src="' + b64 + '" alt="preview"><button class="batch-remove-btn" data-idx="' + i + '">\u00D7</button>';
            previewList.appendChild(item);
        }
        previewList.style.display = state.batch.files.length > 0 ? 'flex' : 'none';
        previewList.querySelectorAll('.batch-remove-btn').forEach(btn => {
            btn.addEventListener('click', ev => {
                const idx = parseInt(ev.target.getAttribute('data-idx'));
                state.batch.files.splice(idx, 1);
                fileInput.value = '';
                // 重新渲染预览
                if (state.batch.files.length === 0) {
                    previewList.innerHTML = '';
                    previewList.style.display = 'none';
                    return;
                }
                previewList.innerHTML = '';
                state.batch.files.forEach((f, j) => {
                    fileToBase64(f).then(b64 => {
                        const item = document.createElement('div');
                        item.className = 'batch-preview-item';
                        item.innerHTML = '<img src="' + b64 + '" alt="preview"><button class="batch-remove-btn" data-idx="' + j + '">\u00D7</button>';
                        previewList.appendChild(item);
                        item.querySelector('.batch-remove-btn').addEventListener('click', (e2) => {
                            const idx2 = parseInt(e2.target.getAttribute('data-idx'));
                            state.batch.files.splice(idx2, 1);
                            previewList.innerHTML = '';
                            state.batch.files.forEach((f2, k) => {
                                fileToBase64(f2).then(b => {
                                    const it = document.createElement('div');
                                    it.className = 'batch-preview-item';
                                    it.innerHTML = '<img src="' + b + '" alt="preview"><button class="batch-remove-btn" data-idx="' + k + '">\u00D7</button>';
                                    previewList.appendChild(it);
                                });
                            });
                        });
                    });
                });
            });
        });
    });

    document.getElementById('batch-submit-btn').addEventListener('click', async () => {
        if (state.batch.files.length === 0) { alert('请选择至少一张图片'); return; }
        showLoading('正在批量处理 ' + state.batch.files.length + ' 张图片...');
        try {
            const fd = new FormData();
            state.batch.files.forEach(f => fd.append('images', f));
            const r = await fetch(BACKEND_URL + '/api/face/batch', { method: 'POST', body: fd });
            const data = await r.json();
            hideLoading();
            if (!data.success) { showError('batch-result', data.error); return; }
            renderBatchResult(data);
            refreshDbCount();
        } catch (e) {
            hideLoading();
            showError('batch-result', '请求失败: ' + e.message);
        }
    });
    document.getElementById('batch-clear-btn').addEventListener('click', () => {
        setEmpty('batch-result', '\uD83D\uDCE6', '选择多张图片并点击"批量处理"');
    });
    refreshDbCount();
}

function renderBatchResult(data) {
    const c = document.getElementById('batch-result');
    let html = '<div class="compare-summary"><div class="big-similarity">' + data.successful + ' / ' + data.total + '</div><div style="color:#666;">成功处理 / 总计</div></div>';
    if (data.results && data.results.length > 0) {
        html += '<div style="margin-top:20px;"><h3 style="margin-bottom:12px;color:#333;font-size:15px;">每张图片处理结果</h3><div class="faces-list">';
        data.results.forEach(r => {
            if (!r.success) {
                html += '<div class="face-item"><div class="face-item-header"><span class="face-index">' + (r.filename || ('图片 #' + (r.index + 1))) + '</span><span style="color:#c62828;font-weight:600;font-size:13px;">\u5931\u8D25</span></div>'
                    + '<div style="font-size:13px;color:#888;margin-top:6px;">' + (r.error || '') + '</div></div>';
                return;
            }
            const facesHtml = r.faces_count > 0 ? '检测到 ' + r.faces_count + ' 张人脸' : '未检测到人脸';
            let topMatch = '';
            if (r.top_matches && r.top_matches.length > 0) {
                topMatch = '<div style="margin-top:6px;font-size:12px;color:#555;">最佳匹配: ' + r.top_matches[0].name + ' (' + (r.top_matches[0].similarity * 100).toFixed(1) + '%)</div>';
            }
            let resultImg = '';
            if (r.output_url) {
                resultImg = '<img src="' + imgOrUrl(r.output_url) + '" alt="result" style="max-width:180px;margin-top:8px;border-radius:6px;">';
            }
            html += '<div class="face-item"><div class="face-item-header"><span class="face-index">' + (r.filename || ('图片 #' + (r.index + 1))) + '</span><span style="color:#2e7d32;font-weight:600;font-size:13px;">\u6210\u529F</span></div>'
                + '<div style="font-size:13px;color:#555;margin-top:6px;">' + facesHtml + '</div>' + topMatch + resultImg + '</div>';
        });
        html += '</div></div>';
    }
    c.innerHTML = html;
}

// ============================================================
// 9. 人脸库管理
// ============================================================
function refreshDbCount() {
    const badges = ['search-db-count', 'batch-db-count', 'database-count'];
    badges.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = '人脸库加载中...';
    });
    fetch(BACKEND_URL + '/api/database/list').then(r => r.json()).then(data => {
        const count = data.success ? data.count : 0;
        badges.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '人脸库: ' + count + ' 人';
        });
    }).catch(() => {
        badges.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '人脸库: 连接失败';
        });
    });
}

function loadDatabase() {
    refreshDbCount();
    const c = document.getElementById('database-list');
    c.innerHTML = '<div class="empty-state"><span class="empty-icon">\uD83D\uDDD3\uFE0F</span><span>加载中...</span></div>';
    fetch(BACKEND_URL + '/api/database/list').then(r => r.json()).then(data => {
        if (!data.success) { c.innerHTML = '<div class="error-message">❌ ' + (data.error || '加载失败') + '</div>'; return; }
        if (data.count === 0) {
            c.innerHTML = '<div class="empty-state"><span class="empty-icon">\uD83D\uDCDD</span><span>人脸库为空，请先在"人脸注册"功能中注册</span></div>';
            return;
        }
        let html = '<div style="margin-bottom:12px;font-size:14px;color:#555;">当前共 <b style="color:#667eea;">' + data.count + '</b> 张已注册人脸，点击右侧按钮可删除</div>';
        html += '<div class="database-list">';
        data.names.forEach((name, idx) => {
            html += '<div class="database-item">'
                + '<div class="database-item-name">' + (idx + 1) + '. ' + name + '</div>'
                + '<button class="database-delete-btn" data-name="' + name + '">删除</button>'
                + '</div>';
        });
        html += '</div>';
        c.innerHTML = html;
        c.querySelectorAll('.database-delete-btn').forEach(btn => {
            btn.addEventListener('click', ev => {
                const name = ev.target.getAttribute('data-name');
                if (!confirm('确定删除人脸: "' + name + '" 吗？')) return;
                fetch(BACKEND_URL + '/api/database/delete', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: name })
                }).then(r => r.json()).then(d => {
                    if (d.success) { loadDatabase(); refreshDbCount(); }
                    else alert('删除失败: ' + (d.error || ''));
                }).catch(e => alert('请求失败: ' + e.message));
            });
        });
    }).catch(e => {
        c.innerHTML = '<div class="error-message">❌ 请求失败: ' + e.message + '</div>';
    });
}

function initDatabase() {
    document.getElementById('database-refresh-btn').addEventListener('click', loadDatabase);
    document.getElementById('database-clear-all-btn').addEventListener('click', () => {
        if (!confirm('确定清空所有人脸库数据吗？此操作不可恢复！')) return;
        fetch(BACKEND_URL + '/api/database/clear', { method: 'POST' })
            .then(r => r.json()).then(d => {
                if (d.success) { loadDatabase(); refreshDbCount(); alert('人脸库已清空'); }
                else alert('清空失败: ' + (d.error || ''));
            }).catch(e => alert('请求失败: ' + e.message));
    });
}

// ============================================================
// 10. API 状态检测与初始化
// ============================================================
function checkApiStatus() {
    const badge = document.getElementById('api-status');
    if (!badge) return;
    fetch(BACKEND_URL + '/api/health').then(r => r.json()).then(data => {
        if (data.status === 'ok') {
            badge.classList.add('connected');
            const t = badge.querySelector('.status-text');
            if (t) t.textContent = '后端连接正常 (' + (data.face_database_count || 0) + ' 人)';
        } else {
            badge.classList.add('error');
            const t = badge.querySelector('.status-text');
            if (t) t.textContent = '后端状态异常';
        }
    }).catch(() => {
        badge.classList.add('error');
        const t = badge.querySelector('.status-text');
        if (t) t.textContent = '无法连接后端 (请启动 face_api_server.py)';
    });
}

// ============================================================
// 入口
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    const authenticated = await checkAuth();
    if (!authenticated) return;

    initTabs();
    initDetect();
    initAlign();
    initAnalyze();
    initExtract();
    initCompare();
    initRegister();
    initSearch();
    initBatch();
    initDatabase();
    checkApiStatus();
});