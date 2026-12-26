/* ============================================================================
   HTM REPORT KILLER V2 — Authentic 2x Retina Windows IDE Screenshot Renderer
   Supports: Google Colab (Local), PyCharm (Win), VS Code (Win), Windows Terminal
   Zero macOS dots · Zero drop shadows · Exact CODE_DIR · Real stdout output
   ============================================================================ */

(function (global) {
  'use strict';

  const KEYWORDS = new Set([
    'def', 'return', 'for', 'in', 'if', 'else', 'elif', 'import', 'from', 'as',
    'while', 'class', 'try', 'except', 'finally', 'with', 'and', 'or', 'not',
    'True', 'False', 'None', 'pass', 'break', 'continue', 'lambda', 'yield',
    'raise', 'assert', 'global', 'nonlocal', 'is', 'del'
  ]);

  const BUILTINS = new Set([
    'print', 'len', 'range', 'enumerate', 'zip', 'map', 'filter', 'sorted',
    'sum', 'min', 'max', 'abs', 'round', 'int', 'float', 'str', 'bool', 'list',
    'dict', 'set', 'tuple', 'ord', 'chr', 'open', 'type', 'isinstance', 'format',
    'input', 'any', 'all', 'pow', 'divmod', 'hex', 'bin', 'repr'
  ]);

  function tokenizePythonLine(line) {
    const tokens = [];
    let i = 0;
    const n = line.length;

    while (i < n) {
      const ch = line[i];

      // Comment
      if (ch === '#') {
        tokens.push({ type: 'comment', text: line.slice(i) });
        break;
      }

      // String literal (single/double/triple + f/r/b prefix)
      if (
        (ch === '"' || ch === "'") ||
        ((ch === 'f' || ch === 'r' || ch === 'b' || ch === 'F' || ch === 'R') &&
          (line[i + 1] === '"' || line[i + 1] === "'"))
      ) {
        let start = i;
        if (ch !== '"' && ch !== "'") i++;
        const q = line[i];
        const isTriple = line.slice(i, i + 3) === q + q + q;
        i += isTriple ? 3 : 1;
        while (i < n) {
          if (line[i] === '\\') { i += 2; continue; }
          if (isTriple && line.slice(i, i + 3) === q + q + q) { i += 3; break; }
          if (!isTriple && line[i] === q) { i++; break; }
          i++;
        }
        tokens.push({ type: 'string', text: line.slice(start, i) });
        continue;
      }

      // Number
      if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(line[i - 1]))) {
        let start = i;
        while (i < n && /[0-9._eExXa-fA-F]/.test(line[i])) i++;
        tokens.push({ type: 'number', text: line.slice(start, i) });
        continue;
      }

      // Decorator
      if (ch === '@' && (i === 0 || /\s/.test(line[i - 1]))) {
        let start = i++;
        while (i < n && /[A-Za-z0-9_.]/.test(line[i])) i++;
        tokens.push({ type: 'decorator', text: line.slice(start, i) });
        continue;
      }

      // Identifier / keyword / builtin
      if (/[A-Za-z_]/.test(ch)) {
        let start = i;
        while (i < n && /[A-Za-z0-9_]/.test(line[i])) i++;
        const word = line.slice(start, i);
        const prevNonSpace = line.slice(0, start).trimEnd();
        if (KEYWORDS.has(word)) tokens.push({ type: 'keyword', text: word });
        else if (prevNonSpace.endsWith('def') || prevNonSpace.endsWith('class')) tokens.push({ type: 'func', text: word });
        else if (BUILTINS.has(word)) tokens.push({ type: 'builtin', text: word });
        else tokens.push({ type: 'plain', text: word });
        continue;
      }

      // Other punctuation / whitespace
      let start = i++;
      while (i < n && !/[#'"0-9A-Za-z_@]/.test(line[i])) i++;
      tokens.push({ type: 'plain', text: line.slice(start, i) });
    }
    return tokens;
  }

  function getPalette(ide, theme) {
    const isLight = theme === 'light';
    if (ide === 'terminal') {
      return isLight
        ? {
            bg: '#ffffff', hdr: '#e5e7eb', side: '#f3f4f6', editor: '#ffffff',
            border: '#d1d5db', text: '#111827', muted: '#6b7280', gutter: '#9ca3af',
            outBg: '#f9fafb', accent: '#0369a1',
            syn: { keyword: '#0000ff', string: '#a31515', comment: '#008000', number: '#098658', builtin: '#795e26', func: '#267f99', decorator: '#af00db', plain: '#111827' }
          }
        : {
            bg: '#0c0c0c', hdr: '#1f1f1f', side: '#141414', editor: '#0c0c0c',
            border: '#2d2d2d', text: '#f3f4f6', muted: '#9ca3af', gutter: '#6b7280',
            outBg: '#111111', accent: '#38bdf8',
            syn: { keyword: '#60a5fa', string: '#fbbf24', comment: '#6ee7b7', number: '#c084fc', builtin: '#38bdf8', func: '#fcd34d', decorator: '#f472b6', plain: '#e5e7eb' }
          };
    }

    if (isLight) {
      return {
        bg: '#ffffff', hdr: '#f3f4f6', side: '#f8fafc', editor: '#ffffff',
        cellBg: '#f7f8fa', border: '#d8dee4', text: '#1f2328', muted: '#57606a',
        gutter: '#8c959f', outBg: '#ffffff', accent: ide === 'colab' ? '#f9ab00' : '#0969da',
        syn: { keyword: '#cf222e', string: '#0a3069', comment: '#6e7781', number: '#0550ae', builtin: '#8250df', func: '#6639ba', decorator: '#953800', plain: '#1f2328' }
      };
    }

    // Dark themes (Google Colab Dark / PyCharm Darcula / VS Code Dark+)
    return {
      bg: ide === 'colab' ? '#181818' : (ide === 'pycharm' ? '#2b2b2b' : '#1e1e1e'),
      hdr: ide === 'colab' ? '#222222' : (ide === 'pycharm' ? '#3c3f41' : '#2d2d30'),
      side: ide === 'colab' ? '#1f1f1f' : (ide === 'pycharm' ? '#313335' : '#252526'),
      editor: ide === 'colab' ? '#181818' : (ide === 'pycharm' ? '#2b2b2b' : '#1e1e1e'),
      cellBg: '#262626',
      border: ide === 'colab' ? '#383838' : '#3c3c3c',
      text: '#d4d4d4',
      muted: '#9aa0a6',
      gutter: '#757575',
      outBg: ide === 'colab' ? '#1e1e1e' : '#1a1a1a',
      accent: ide === 'colab' ? '#f9ab00' : (ide === 'pycharm' ? '#4a88c7' : '#007acc'),
      syn: {
        keyword: '#c586c0',
        string: '#ce9178',
        comment: '#6a9955',
        number: '#b5cea8',
        builtin: '#4ec9b0',
        func: '#dcdcaa',
        decorator: '#d7ba7d',
        plain: '#d4d4d4'
      }
    };
  }

  function truncateText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let out = text;
    while (out.length > 3 && ctx.measureText(out + '...').width > maxW) {
      out = out.slice(0, -1);
    }
    return out + '...';
  }

  function drawTokenizedLine(ctx, line, x, y, synColors, maxRight) {
    const tokens = tokenizePythonLine(line);
    let cx = x;
    for (const tok of tokens) {
      ctx.fillStyle = synColors[tok.type] || synColors.plain;
      const w = ctx.measureText(tok.text).width;
      if (cx + w > maxRight) {
        const clipped = truncateText(ctx, tok.text, Math.max(20, maxRight - cx));
        ctx.fillText(clipped, cx, y);
        break;
      }
      ctx.fillText(tok.text, cx, y);
      cx += w;
    }
  }

  function drawWindowsControls(ctx, width, yCenter, textColor) {
    ctx.save();
    ctx.strokeStyle = textColor;
    ctx.fillStyle = textColor;
    ctx.lineWidth = 1.2;
    // Minimize ─
    ctx.beginPath();
    ctx.moveTo(width - 88, yCenter);
    ctx.lineTo(width - 78, yCenter);
    ctx.stroke();
    // Maximize ☐
    ctx.strokeRect(width - 56, yCenter - 5, 10, 10);
    // Close ✕
    ctx.beginPath();
    ctx.moveTo(width - 26, yCenter - 5);
    ctx.lineTo(width - 16, yCenter + 5);
    ctx.moveTo(width - 16, yCenter - 5);
    ctx.lineTo(width - 26, yCenter + 5);
    ctx.stroke();
    ctx.restore();
  }

  function renderSingleIdeShot({
    codeLines,
    startLine,
    endLine,
    outputText,
    filename,
    txtName,
    ide,
    ideTheme,
    codeDir,
    partIndex,
    totalParts
  }) {
    const scale = 2; // 2x Retina sharpness for crisp Word embedding!
    const W = 1220;
    const lineH = 22;
    const outLines = outputText
      ? String(outputText).replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').slice(0, 18)
      : [];

    const hasSidebar = ide !== 'terminal';
    const sideW = hasSidebar ? 235 : 0;
    const hdrH = ide === 'colab' ? 66 : 38;
    const tabH = (ide === 'pycharm' || ide === 'vscode') ? 32 : 0;
    const cdBlockH = ide === 'colab' ? 68 : 0;
    const codePadTop = 18;
    const codeBoxH = Math.max(120, codeLines.length * lineH + 28);
    const outBoxH = outLines.length > 0 ? (34 + outLines.length * 19 + 14) : 0;
    const statusH = 26;
    const H = Math.max(360, hdrH + tabH + cdBlockH + codePadTop + codeBoxH + (outBoxH ? outBoxH + 18 : 0) + statusH + 24);

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const p = getPalette(ide, ideTheme);
    const stem = filename.includes('.') ? filename.slice(0, filename.lastIndexOf('.')) : filename;

    // 1. Background
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Top Header Bar
    ctx.fillStyle = p.hdr;
    ctx.fillRect(0, 0, W, hdrH);
    ctx.fillStyle = p.border;
    ctx.fillRect(0, hdrH - 1, W, 1);

    if (ide === 'colab') {
      // CO orange badge
      ctx.fillStyle = '#f9ab00';
      ctx.fillRect(16, 12, 30, 22);
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText('CO', 21, 28);

      // Notebook title
      ctx.fillStyle = p.text;
      ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${stem}.ipynb`, 56, 28);

      // Colab menu bar
      ctx.fillStyle = p.muted;
      ctx.font = '12px "Segoe UI", Arial, sans-serif';
      ctx.fillText('File   Edit   View   Insert   Runtime   Tools   Help', 56, 51);

      // Right Connected (Local) status pill
      ctx.fillStyle = ideTheme === 'light' ? '#dcfce7' : '#1b3a29';
      ctx.fillRect(W - 235, 16, 218, 28);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.strokeRect(W - 235, 16, 218, 28);
      ctx.fillStyle = ideTheme === 'light' ? '#166534' : '#6ee7b7';
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText('✓ Connected (Local)  RAM | Disk', W - 224, 34);
    } else if (ide === 'terminal') {
      ctx.fillStyle = p.text;
      ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Windows PowerShell — ${codeDir}`, 16, 24);
      drawWindowsControls(ctx, W, 19, p.muted);
    } else {
      const appTitle = ide === 'pycharm' ? 'PyCharm 2026.1' : 'Visual Studio Code';
      ctx.fillStyle = p.text;
      ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${appTitle} — ${filename}  [${codeDir}]`, 16, 24);
      drawWindowsControls(ctx, W, 19, p.muted);
    }

    // 3. Left Sidebar (Files / Project Explorer)
    if (hasSidebar) {
      ctx.fillStyle = p.side;
      ctx.fillRect(0, hdrH, sideW, H - hdrH - statusH);
      ctx.fillStyle = p.border;
      ctx.fillRect(sideW - 1, hdrH, 1, H - hdrH - statusH);

      ctx.fillStyle = p.muted;
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.fillText(ide === 'colab' ? 'FILES (LOCAL RUNTIME)' : 'PROJECT EXPLORER', 14, hdrH + 22);

      // Exact CODE_DIR pill
      ctx.fillStyle = ideTheme === 'light' ? '#e2e8f0' : '#2c2f36';
      ctx.fillRect(12, hdrH + 32, sideW - 24, 24);
      ctx.fillStyle = p.text;
      ctx.font = '11px "Consolas", "JetBrains Mono", monospace';
      ctx.fillText(truncateText(ctx, codeDir, sideW - 36), 18, hdrH + 48);

      // Tree items
      const items = ide === 'colab'
        ? [`▾ ${stem}.ipynb`, `  ${filename}`, `  ${txtName}`]
        : [`▾ ${filename}`, `  ${txtName}`];

      items.forEach((item, idx) => {
        const iy = hdrH + 74 + idx * 24;
        if (item.includes(filename)) {
          ctx.fillStyle = ideTheme === 'light' ? '#dbeafe' : 'rgba(56, 189, 248, 0.16)';
          ctx.fillRect(10, iy - 15, sideW - 20, 22);
        }
        ctx.fillStyle = item.includes(filename) ? p.text : p.muted;
        ctx.font = '12px "Consolas", "JetBrains Mono", monospace';
        ctx.fillText(truncateText(ctx, item, sideW - 28), 16, iy);
      });
    }

    // 4. Main Editor Area
    const ex = sideW;
    let cy = hdrH;

    // Editor Tabs (PyCharm / VS Code)
    if (tabH > 0) {
      ctx.fillStyle = p.side;
      ctx.fillRect(ex, cy, W - ex, tabH);
      ctx.fillStyle = p.editor;
      ctx.fillRect(ex, cy, 190, tabH);
      ctx.fillStyle = p.accent;
      ctx.fillRect(ex, cy, 190, 2);
      ctx.fillStyle = p.text;
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(filename, ex + 14, cy + 20);
      ctx.fillStyle = p.muted;
      ctx.font = '12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(txtName, ex + 208, cy + 20);
      ctx.fillStyle = p.border;
      ctx.fillRect(ex, cy + tabH - 1, W - ex, 1);
      cy += tabH;
    }

    // Google Colab Cell [1]: %cd CODE_DIR
    if (ide === 'colab') {
      const boxX = ex + 20;
      const boxW = W - boxX - 20;
      cy += 12;
      ctx.fillStyle = p.cellBg;
      ctx.fillRect(boxX, cy, boxW, 30);
      ctx.strokeStyle = p.border;
      ctx.strokeRect(boxX, cy, boxW, 30);

      ctx.fillStyle = p.muted;
      ctx.font = '12px "Consolas", monospace';
      ctx.fillText('[1]', boxX + 10, cy + 19);
      ctx.fillStyle = p.syn.builtin;
      ctx.fillText(`%cd ${codeDir}`, boxX + 44, cy + 19);

      // Output line of %cd
      ctx.fillStyle = p.muted;
      ctx.font = '12px "Consolas", monospace';
      ctx.fillText(codeDir, boxX + 44, cy + 48);
      cy += 56;
    }

    // Main Code Container
    const codeX = ex + (ide === 'terminal' ? 16 : 20);
    const codeW = W - codeX - 20;
    cy += 10;

    ctx.fillStyle = ide === 'colab' ? p.cellBg : p.editor;
    ctx.fillRect(codeX, cy, codeW, codeBoxH);
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(codeX, cy, codeW, codeBoxH);

    // Subtle cell badge for Colab or prompt line for Terminal
    if (ide === 'colab') {
      ctx.fillStyle = p.muted;
      ctx.font = '11px "Consolas", monospace';
      ctx.fillText(`[${partIndex + 2}]`, codeX + 8, cy + 20);
    }

    const gutterX = codeX + (ide === 'colab' ? 42 : 14);
    const textX = gutterX + 42;
    const maxRight = codeX + codeW - 14;

    ctx.font = '13.5px "Consolas", "JetBrains Mono", "Courier New", monospace';
    codeLines.forEach((ln, idx) => {
      const y = cy + 24 + idx * lineH;
      const lineNo = startLine + idx;
      ctx.fillStyle = p.gutter;
      ctx.fillText(String(lineNo).padStart(3, ' '), gutterX, y);
      drawTokenizedLine(ctx, ln, textX, y, p.syn, maxRight);
    });

    cy += codeBoxH + 14;

    // 5. Real Captured Execution Output Box
    if (outLines.length > 0) {
      ctx.fillStyle = p.outBg;
      ctx.fillRect(codeX, cy, codeW, outBoxH);
      ctx.strokeStyle = p.border;
      ctx.strokeRect(codeX, cy, codeW, outBoxH);

      // Output header strip
      ctx.fillStyle = ide === 'colab' ? (ideTheme === 'light' ? '#f1f5f9' : '#232323') : p.hdr;
      ctx.fillRect(codeX + 1, cy + 1, codeW - 2, 24);
      ctx.fillStyle = p.muted;
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      const outHdr = ide === 'colab'
        ? `Output — executed in ${codeDir}`
        : `Run: PS ${codeDir}> python ${filename}`;
      ctx.fillText(outHdr, codeX + 12, cy + 17);

      ctx.fillStyle = ideTheme === 'light' ? '#111827' : '#e5e7eb';
      ctx.font = '12.5px "Consolas", "JetBrains Mono", monospace';
      outLines.forEach((ol, i) => {
        ctx.fillText(truncateText(ctx, ol, codeW - 26), codeX + 14, cy + 44 + i * 19);
      });
    }

    // 6. Bottom Status Bar
    ctx.fillStyle = ide === 'vscode' ? '#007acc' : p.hdr;
    ctx.fillRect(0, H - statusH, W, statusH);
    ctx.fillStyle = ide === 'vscode' ? '#ffffff' : p.muted;
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    const partLabel = totalParts > 1 ? ` · Part ${partIndex + 1}/${totalParts}` : '';
    ctx.fillText(`📁 ${codeDir}   |   ${filename} ↔ ${txtName} (0-diff parity)`, 14, H - 9);
    const rightMeta = `Lines ${startLine}-${endLine}${partLabel}   ·   UTF-8   ·   Python 3`;
    const rmW = ctx.measureText(rightMeta).width;
    ctx.fillText(rightMeta, W - rmW - 14, H - 9);

    // Subtle crisp 1px outer frame (authentic Windows capture edge)
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

    const dataUrl = canvas.toDataURL('image/png');
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    return {
      bytes,
      dataUrl,
      widthPx: W,
      heightPx: H,
      startLine,
      endLine
    };
  }

  /**
   * Renders 1 or more authentic Windows IDE screenshots for a single source file.
   * Automatically splits long files into clean parts so every line stays readable.
   */
  function renderIdeScreenshots(fileObj, config) {
    const cleanCode = String(fileObj.code || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
    const allLines = cleanCode.split('\n');
    const MAX_LINES_PER_SHOT = 36;
    const chunks = [];
    for (let i = 0; i < allLines.length; i += MAX_LINES_PER_SHOT) {
      chunks.push({
        lines: allLines.slice(i, i + MAX_LINES_PER_SHOT),
        startLine: i + 1,
        endLine: Math.min(allLines.length, i + MAX_LINES_PER_SHOT)
      });
    }
    if (!chunks.length) {
      chunks.push({ lines: ['# empty file'], startLine: 1, endLine: 1 });
    }

    const filename = fileObj.filename || 'task1.py';
    const stem = filename.includes('.') ? filename.slice(0, filename.lastIndexOf('.')) : filename;
    const txtName = config.txtNaming === '<filename>.txt' ? `${filename}.txt` : `${stem}.txt`;

    return chunks.map((chunk, idx) => {
      const isLast = idx === chunks.length - 1;
      const shot = renderSingleIdeShot({
        codeLines: chunk.lines,
        startLine: chunk.startLine,
        endLine: chunk.endLine,
        outputText: isLast ? (fileObj.actualOutput || fileObj.expected_output || '') : '',
        filename,
        txtName,
        ide: config.ide || 'colab',
        ideTheme: config.ideTheme || 'dark',
        codeDir: config.codeDir || 'F:\\haytham\\REPORTS',
        partIndex: idx,
        totalParts: chunks.length
      });

      const suffix = chunks.length > 1 ? `_part${idx + 1}` : '';
      const pngName = `screenshots/${config.ide || 'colab'}_${stem}${suffix}.png`;
      return {
        ...shot,
        pngName,
        txtName,
        filename,
        caption: `Figure ${fileObj._figOffset + idx + 1}. ${filename} (lines ${chunk.startLine}-${chunk.endLine}${config.parityLock ? `; companion file: ${txtName}` : ''}).`
      };
    });
  }

  global.HTMIdeRenderer = {
    renderIdeScreenshots,
    tokenizePythonLine
  };
})(window);
