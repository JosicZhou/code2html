/**
 * Code2HTML - 代码转 HTML 工具
 * 支持 .py, .ipynb, .js, .ts 等多种格式
 */

const LANG_MAP = {
  py: 'python',
  ipynb: 'python', // 会特殊处理
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  h: 'c',
  hpp: 'cpp',
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  html: 'xml',
  htm: 'xml',
  css: 'css',
  json: 'json',
  md: 'markdown',
  java: 'java',
  go: 'go',
  rs: 'rust',
  sql: 'sql',
  sh: 'bash',
  bash: 'bash',
  yaml: 'yaml',
  yml: 'yaml',
  xml: 'xml',
  vue: 'xml',
  svelte: 'xml'
};

// 状态
let uploadedFiles = [];
let convertedHTMLs = [];

// DOM 元素
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const fileList = document.getElementById('fileList');
const convertBtn = document.getElementById('convertBtn');
const downloadBtn = document.getElementById('downloadBtn');
const previewSection = document.getElementById('previewSection');
const previewBox = document.getElementById('previewBox');
const toast = document.getElementById('toast');

// 初始化
function init() {
  uploadZone.addEventListener('click', () => handleOpenFilePicker());
  uploadZone.addEventListener('dragover', handleDragOver);
  uploadZone.addEventListener('dragleave', handleDragLeave);
  uploadZone.addEventListener('drop', handleDrop);
  fileInput.addEventListener('change', (e) => handleFileSelect(e.target.files));
  browseBtn.addEventListener('click', () => handleOpenFilePicker());
  convertBtn.addEventListener('click', convertAll);
  downloadBtn.addEventListener('click', downloadAll);
}

// 拖拽处理
function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  uploadZone.classList.add('dragover');
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  uploadZone.classList.remove('dragover');
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  uploadZone.classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files).filter(isSupportedFile);
  if (files.length > 0) {
    addFiles(files, null);
  } else {
    showToast('请上传支持的代码文件格式', 'error');
  }
}

function handleFileSelect(files) {
  if (!files || files.length === 0) return;
  const validFiles = Array.from(files).filter(isSupportedFile);
  if (validFiles.length > 0) {
    addFiles(validFiles, null);
  } else {
    showToast('请选择支持的代码文件格式', 'error');
  }
}

async function handleOpenFilePicker() {
  if (!('showOpenFilePicker' in window)) {
    fileInput.click();
    return;
  }
  try {
    const accept = {
      'text/plain': ['.py', '.js', '.ts', '.jsx', '.tsx', '.md', '.html', '.htm', '.css', '.xml', '.yaml', '.yml', '.sh', '.c', '.cpp', '.cc', '.cxx', '.h', '.hpp', '.java', '.go', '.rs', '.sql', '.vue', '.svelte'],
      'application/json': ['.ipynb']
    };
    const handles = await window.showOpenFilePicker({ multiple: true, types: [{ description: '代码文件', accept }] });
    const files = await Promise.all(handles.map(h => h.getFile()));
    const valid = files.map((f, i) => ({ file: f, handle: handles[i], idx: i }))
      .filter(({ file }) => isSupportedFile(file));
    if (valid.length > 0) {
      addFiles(valid.map(v => v.file), valid.map(v => v.handle));
    } else {
      showToast('请选择支持的代码文件格式', 'error');
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      fileInput.click();
    }
  }
}

function isSupportedFile(file) {
  const ext = getExtension(file.name);
  return ext && LANG_MAP[ext];
}

function getExtension(filename) {
  const match = filename.match(/\.([^.]+)$/);
  return match ? match[1].toLowerCase() : '';
}

function addFiles(files, handles) {
  const newItems = files.map((file, i) => ({
    file,
    handle: handles && handles[i] ? handles[i] : null
  })).filter(item => !uploadedFiles.some(u => u.file.name === item.file.name && u.file.size === item.file.size));
  uploadedFiles = [...uploadedFiles, ...newItems];
  convertedHTMLs = [];
  renderFileList();
  updateButtons();
  previewSection.classList.remove('visible');
}

function removeFile(index) {
  uploadedFiles.splice(index, 1);
  convertedHTMLs.splice(index, 1);
  renderFileList();
  updateButtons();
  if (convertedHTMLs.length === 0) {
    previewSection.classList.remove('visible');
  }
}

function renderFileList() {
  fileList.innerHTML = uploadedFiles.map((item, i) => `
    <div class="file-item">
      <div class="file-info">
        <span class="file-name">${escapeHtml(item.file.name)}</span>
        <span class="file-type">${getExtension(item.file.name)}</span>
      </div>
      <button class="file-remove" onclick="window.removeFile(${i})" title="移除">×</button>
    </div>
  `).join('');
}

function updateButtons() {
  convertBtn.disabled = uploadedFiles.length === 0;
  downloadBtn.disabled = convertedHTMLs.length === 0;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 转换逻辑
async function convertAll() {
  if (uploadedFiles.length === 0) return;
  
  convertBtn.disabled = true;
  convertBtn.textContent = '转换中...';
  
  convertedHTMLs = [];
  
  for (const item of uploadedFiles) {
    const file = item.file;
    try {
      const content = await readFileContent(file);
      const ext = getExtension(file.name);
      const html = ext === 'ipynb' ? convertIpynbToHtml(content, file.name) : convertCodeToHtml(content, ext, file.name);
      convertedHTMLs.push({ name: file.name, html, handle: item.handle });
    } catch (err) {
      console.error(err);
      showToast(`转换失败: ${file.name}`, 'error');
    }
  }
  
  convertBtn.disabled = false;
  convertBtn.textContent = '🔄 转换为 HTML';
  updateButtons();
  
  if (convertedHTMLs.length > 0) {
    showPreview(convertedHTMLs[0].html);
    previewSection.classList.add('visible');
    showToast(`成功转换 ${convertedHTMLs.length} 个文件`, 'success');
  }
}

function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(file, 'UTF-8');
  });
}

function convertCodeToHtml(code, ext, filename) {
  const lang = LANG_MAP[ext] || 'plaintext';
  const highlighted = hljs.highlight(code, { language: lang }).value;
  
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename)}</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'JetBrains Mono', 'Fira Code', Consolas, monospace;
      background: #0f0f12;
      color: #e8e8ed;
      padding: 2rem;
      line-height: 1.6;
    }
    pre { margin: 0; }
    code { font-size: 14px; }
    .filename { color: #9a9aaa; margin-bottom: 1rem; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="filename">${escapeHtml(filename)}</div>
  <pre><code class="language-${lang}">${highlighted}</code></pre>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"><\/script>
  <script>hljs.highlightAll();<\/script>
</body>
</html>`;
}

function renderCellOutput(output) {
  const type = output.output_type;
  if (type === 'stream') {
    const text = Array.isArray(output.text) ? output.text.join('') : (output.text || '');
    const name = output.name === 'stderr' ? ' stderr' : '';
    return `<div class="nb-output stream${name}"><pre>${escapeHtml(text)}</pre></div>`;
  }
  if (type === 'execute_result' || type === 'display_data') {
    const data = output.data || {};
    if (data['image/png']) {
      return `<div class="nb-output image"><img src="data:image/png;base64,${data['image/png']}" alt="output"></div>`;
    }
    if (data['image/jpeg']) {
      return `<div class="nb-output image"><img src="data:image/jpeg;base64,${data['image/jpeg']}" alt="output"></div>`;
    }
    if (data['image/gif']) {
      return `<div class="nb-output image"><img src="data:image/gif;base64,${data['image/gif']}" alt="output"></div>`;
    }
    if (data['image/svg+xml']) {
      const svg = typeof data['image/svg+xml'] === 'string' ? data['image/svg+xml'] : data['image/svg+xml'].join('');
      return `<div class="nb-output svg">${svg}</div>`;
    }
    if (data['text/html']) {
      const html = Array.isArray(data['text/html']) ? data['text/html'].join('') : data['text/html'];
      return `<div class="nb-output html">${html}</div>`;
    }
    if (data['text/plain']) {
      const text = Array.isArray(data['text/plain']) ? data['text/plain'].join('') : data['text/plain'];
      return `<div class="nb-output plaintext"><pre>${escapeHtml(text)}</pre></div>`;
    }
  }
  if (type === 'error') {
    const traceback = (output.traceback || []).join('');
    const text = traceback || `${output.ename || 'Error'}: ${output.evalue || ''}`;
    return `<div class="nb-output error"><pre>${escapeHtml(text)}</pre></div>`;
  }
  return '';
}

function convertIpynbToHtml(jsonStr, filename) {
  let nb;
  try {
    nb = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('无效的 Jupyter Notebook 格式');
  }
  
  const cells = nb.cells || [];
  let htmlContent = '';
  
  for (const cell of cells) {
    const source = Array.isArray(cell.source) ? cell.source.join('') : (cell.source || '');
    if (cell.cell_type === 'code') {
      const highlighted = hljs.highlight(source, { language: 'python' }).value;
      let outputHtml = '';
      const outputs = cell.outputs || [];
      for (const out of outputs) {
        outputHtml += renderCellOutput(out);
      }
      htmlContent += `<div class="nb-cell code-cell">
        <div class="cell-label">代码</div>
        <pre><code>${highlighted}</code></pre>
        ${outputHtml ? `<div class="cell-label">输出</div>${outputHtml}` : ''}
      </div>`;
    } else if (cell.cell_type === 'markdown') {
      htmlContent += `<div class="nb-cell markdown-cell">
        <div class="cell-label">Markdown</div>
        <pre><code>${escapeHtml(source)}</code></pre>
      </div>`;
    }
  }
  
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename)}</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'JetBrains Mono', 'Fira Code', Consolas, monospace;
      background: #0f0f12;
      color: #e8e8ed;
      padding: 2rem;
      line-height: 1.6;
    }
    .nb-cell { margin-bottom: 1.5rem; }
    .cell-label {
      font-size: 0.75rem;
      color: #6366f1;
      margin-bottom: 0.5rem;
      text-transform: uppercase;
    }
    .nb-output { margin-top: 0.75rem; }
    .nb-output.stream pre, .nb-output.plaintext pre {
      margin: 0; padding: 1rem; background: rgba(0,0,0,0.3);
      border-radius: 8px; overflow-x: auto; max-height: 400px; overflow-y: auto;
    }
    .nb-output.stream.stderr pre { border-left: 3px solid #ef4444; }
    .nb-output.image img { max-width: 100%; height: auto; border-radius: 8px; }
    .nb-output.svg { overflow-x: auto; }
    .nb-output.html { overflow-x: auto; max-height: 500px; overflow-y: auto; }
    .nb-output.html table { border-collapse: collapse; font-size: 13px; }
    .nb-output.html th, .nb-output.html td { border: 1px solid #3f3f46; padding: 0.4rem 0.6rem; }
    .nb-output.html th { background: #27272a; }
    .nb-output.error pre { margin: 0; padding: 1rem; background: rgba(239,68,68,0.15); color: #fca5a5; border-radius: 8px; }
    pre { margin: 0; }
    code { font-size: 14px; }
    .filename { color: #9a9aaa; margin-bottom: 1.5rem; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="filename">${escapeHtml(filename)} (Jupyter Notebook)</div>
  ${htmlContent}
  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"><\/script>
  <script>hljs.highlightAll();<\/script>
</body>
</html>`;
}

function showPreview(html) {
  const iframe = document.createElement('iframe');
  iframe.sandbox = 'allow-same-origin';
  iframe.style.cssText = 'width:100%;height:400px;border:none;background:#0f0f12;';
  iframe.srcdoc = html;
  previewBox.innerHTML = '';
  previewBox.appendChild(iframe);
}

// 下载逻辑 - 使用 Show Save File Picker API（现代浏览器）或 fallback 到 a 标签
async function downloadAll() {
  if (convertedHTMLs.length === 0) return;
  
  for (const item of convertedHTMLs) {
    const baseName = item.name.replace(/\.[^.]+$/, '');
    const htmlName = `${baseName}.html`;
    
    const blob = new Blob([item.html], { type: 'text/html;charset=utf-8' });
    
    try {
      if ('showSaveFilePicker' in window) {
        const options = {
          suggestedName: htmlName,
          types: [{ description: 'HTML 文件', accept: { 'text/html': ['.html'] } }]
        };
        if (item.handle) options.startIn = item.handle;
        const handle = await window.showSaveFilePicker(options);
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = htmlName;
        a.click();
        URL.revokeObjectURL(a.href);
      }
    } catch (err) {
      if (err.name === 'AbortError') continue;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = htmlName;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  }
  
  showToast(`已下载 ${convertedHTMLs.length} 个 HTML 文件`, 'success');
}

function showToast(message, type = 'success') {
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// 暴露给全局
window.removeFile = removeFile;

init();
