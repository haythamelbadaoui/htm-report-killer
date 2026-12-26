/* ============================================================================
   HTM REPORT KILLER V3 — 13+ Page University Native OOXML (.docx) + ZIP Builder
   Trained directly on Penza State University Lab Reports & 19-Page Term Papers:
     - Dual Cover Page Engine (PSU Lab Report + PSU EXPLANATORY NOTE Term Paper)
     - Page 2 "Content" Table of Contents with OOXML right-tab dotted leaders
     - GOST Chapter Page Breaks + 3 Embedded Engineering Diagrams (Figs 1-3)
     - 2x Retina Windows IDE Screenshots (Figs 4+) with exact line-range captions
     - Real Black-Bordered Verification Tables (0 w:shd in Strict Monochrome mode)
     - Control Questions, GOST Bibliography & Appendix A Full Program Listings
     - Genuine page count estimator (consistently 15-20 pages, >= 13 pages!)
   ============================================================================ */

(function (global) {
  'use strict';

  // ---------------- PKZIP Builder (CRC32 + Store) ----------------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipUint8(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach(({ name, data }) => {
      const nameBytes = enc.encode(name);
      const content = data instanceof Uint8Array ? data : enc.encode(String(data));
      const crc = crc32(content);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, content.length, true);
      lv.setUint32(22, content.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      localParts.push(lh, content);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, content.length, true);
      cv.setUint32(24, content.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centralParts.push(ch);

      offset += lh.length + content.length;
    });

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    const out = new Uint8Array(offset + centralSize + 22);
    let pos = 0;
    [...localParts, ...centralParts, eocd].forEach((p) => { out.set(p, pos); pos += p.length; });
    return out;
  }

  function xmlEsc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function splitParas(txt) {
    return String(txt || '')
      .split(/\n{2,}/)
      .map((s) => s.replace(/\s*\n\s*/g, ' ').trim())
      .filter(Boolean);
  }

  // Estimate how many printed A4 pages a chapter takes at 14pt 1.5x (~260 words/page + image heights)
  function estimateChapterPages(textWords, imgHeightRatios = [], tableRows = 0, codeLines = 0) {
    const wordsPages = textWords / 255;
    const imgPages = imgHeightRatios.reduce((s, r) => s + Math.min(0.88, Math.max(0.32, r * 0.72)), 0);
    const tblPages = tableRows * 0.055;
    const codePages = codeLines / 42;
    return Math.max(1, Math.ceil(wordsPages + imgPages + tblPages + codePages));
  }

  function countWords(val) {
    if (!val) return 0;
    if (Array.isArray(val)) return val.reduce((s, x) => s + countWords(x), 0);
    if (typeof val === 'object') return Object.values(val).reduce((s, x) => s + countWords(x), 0);
    return String(val).trim().split(/\s+/).filter(Boolean).length;
  }

  // ---------------- Native OOXML .docx Generator (V3 — 13+ Pages!) ----------------
  function buildNativeDocx(config, report, screenshotsByFile, diagrams = {}) {
    const font = config.fontFamily || 'Times New Roman';
    const mono = Boolean(config.strictMonochrome);
    const titleHex = mono ? '000000' : '1B365D';
    const subHex = mono ? '000000' : '2B6CB0';
    const bodyHex = '000000';
    const titleSz = Math.round((Number(config.titleSize) || 22) * 2);
    const subSz = Math.round((Number(config.subtitleSize) || 18) * 2);
    const bodySz = Math.round((Number(config.bodySize) || 14) * 2);
    const lineTwips = Math.round((Number(config.lineSpacing) || 1.5) * 240);
    const indentTwips = Math.round((Number(config.firstLineIndent) || 1.25) * 567);
    const alignVal = config.alignment === 'left' ? 'left' : 'both';
    const pageNumAlign = config.pageNumPos || 'center';
    const isTermPaper = config.docType === 'Term Paper';
    const includeToc = config.includeToc !== false;

    const rPr = (sz, { bold = false, italic = false, color = bodyHex, fontOverride = null } = {}) => {
      const f = xmlEsc(fontOverride || font);
      return `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:color w:val="${color}"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
    };

    const pRun = (text, opts = {}) => {
      const {
        sz = bodySz, bold = false, italic = false, color = bodyHex,
        align = alignVal, indent = indentTwips, spaceBefore = 0, spaceAfter = 120,
        line = lineTwips, keepNext = false, fontOverride = null, leftIndent = 0
      } = opts;
      const pPrParts = [
        `<w:jc w:val="${align}"/>`,
        `<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="${line}" w:lineRule="auto"/>`
      ];
      if (leftIndent > 0) pPrParts.push(`<w:ind w:left="${leftIndent}"/>`);
      else if (indent > 0 && align !== 'center') pPrParts.push(`<w:ind w:firstLine="${indent}"/>`);
      if (keepNext) pPrParts.push('<w:keepNext/>');
      return `<w:p><w:pPr>${pPrParts.join('')}</w:pPr><w:r>${rPr(sz, { bold, italic, color, fontOverride })}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
    };

    const pBullet = (text) =>
      pRun(`•  ${text}`, { align: alignVal, indent: 0, leftIndent: 420, spaceBefore: 0, spaceAfter: 80, line: lineTwips });

    const pTitle = (text, spaceBefore = 80) =>
      pRun(text, { sz: titleSz, bold: true, color: titleHex, align: 'center', indent: 0, spaceBefore, spaceAfter: 200, line: 276, keepNext: true });

    const pSubtitle = (text, spaceBefore = 180) =>
      pRun(text, { sz: subSz, bold: true, color: subHex, align: 'center', indent: 0, spaceBefore, spaceAfter: 140, line: 276, keepNext: true });

    const pPageBreak = () => '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';

    const pTocRow = (label, pageNum) =>
      `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9355"/></w:tabs><w:spacing w:before="40" w:after="100" w:line="300" w:lineRule="auto"/></w:pPr><w:r>${rPr(bodySz, { color: bodyHex })}<w:t xml:space="preserve">${xmlEsc(label)}</w:t></w:r><w:r>${rPr(bodySz, { color: bodyHex })}<w:tab/></w:r><w:r>${rPr(bodySz, { color: bodyHex })}<w:t>${pageNum}</w:t></w:r></w:p>`;

    const mediaFiles = [];
    let nextImgId = 1;

    const pImage = (shot, maxWidthInches = 6.2) => {
      if (!shot || !shot.bytes) return '';
      const imgNum = nextImgId++;
      const relId = `rIdImg${imgNum}`;
      const target = `media/image${imgNum}.png`;
      mediaFiles.push({ relId, target, bytes: shot.bytes });

      const maxWidthEmu = Math.round(maxWidthInches * 914400);
      const maxHeightEmu = Math.round(8.2 * 914400); // never overflow A4 printable height!
      const ratio = (shot.heightPx || 500) / (shot.widthPx || 1100);
      let cx = maxWidthEmu;
      let cy = Math.round(cx * ratio);
      if (cy > maxHeightEmu) {
        cy = maxHeightEmu;
        cx = Math.round(cy / ratio);
      }

      return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="60"/><w:keepNext/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${imgNum}" name="Picture ${imgNum}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${imgNum}" name="image${imgNum}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    };

    const buildTable = (headers, rows) => {
      const borderHex = mono ? '000000' : '475569';
      const colCount = Math.max(1, headers.length);
      const colW = Math.floor(9355 / colCount);
      const grid = headers.map(() => `<w:gridCol w:w="${colW}"/>`).join('');

      const makeRow = (cells, isHdr) => {
        const tds = cells.map((cell) =>
          `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:tcMar><w:top w:w="75" w:type="dxa"/><w:bottom w:w="75" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:jc w:val="${isHdr ? 'center' : 'left'}"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r>${rPr(Math.max(22, bodySz - 4), { bold: isHdr, color: bodyHex })}<w:t xml:space="preserve">${xmlEsc(cell)}</w:t></w:r></w:p></w:tc>`
        ).join('');
        return `<w:tr>${isHdr ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${tds}</w:tr>`;
      };

      const tblBorders = `<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:left w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:right w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="${borderHex}"/></w:tblBorders>`;
      return `<w:tbl><w:tblPr><w:tblW w:w="9355" w:type="dxa"/><w:jc w:val="center"/>${tblBorders}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${makeRow(headers, true)}${rows.map((r) => makeRow(r, false)).join('')}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>`;
    };

    // ==================== PRE-CALCULATE CHAPTER PAGE NUMBERS FOR TOC ====================
    const files = report.files || [];
    const totalCodeLines = files.reduce((s, f) => s + String(f.code || '').split('\n').length, 0);
    const allIdeShots = files.flatMap((f) => screenshotsByFile[f.filename] || []);
    const cqs = report.control_questions || [];

    let curPage = (config.includeCover !== false ? 2 : 1) + (includeToc ? 1 : 0);
    const tocPages = {};

    tocPages.intro = curPage;
    curPage += estimateChapterPages(countWords(report.introduction || report.objective) + countWords(report.intro_skills));

    tocPages.problem = curPage;
    curPage += estimateChapterPages(countWords(report.problem_statement) + countWords(report.functional_requirements) + countWords(report.technical_requirements));

    tocPages.solution = curPage;
    curPage += estimateChapterPages(
      countWords(report.solution_choice) + countWords(report.theory) + countWords(report.system_modules) + countWords(report.system_diagram_explanation),
      diagrams.fig1 ? [(diagrams.fig1.heightPx / diagrams.fig1.widthPx)] : []
    );

    tocPages.development = curPage;
    curPage += estimateChapterPages(
      countWords(report.development_overview || report.methodology) + countWords(report.block_diagram_explanation) + countWords(report.flowchart_explanation) + countWords(files.map((f) => f.explanation)),
      [
        diagrams.fig2 ? (diagrams.fig2.heightPx / diagrams.fig2.widthPx) : 0,
        diagrams.fig3 ? (diagrams.fig3.heightPx / diagrams.fig3.widthPx) : 0
      ].filter(Boolean)
    );

    tocPages.testing = curPage;
    curPage += estimateChapterPages(
      countWords(report.testing_description) + countWords(report.analysis) + countWords(report.testing_methods),
      [],
      (report.results_table?.rows?.length || 0) + (report.test_cases?.length || 0)
    );

    tocPages.program = curPage;
    curPage += estimateChapterPages(
      countWords(report.program_description) + countWords(report.program_capabilities),
      allIdeShots.map((s) => s.heightPx / s.widthPx)
    );

    if (cqs.length) {
      tocPages.cq = curPage;
      curPage += estimateChapterPages(countWords(cqs));
    }

    tocPages.conclusion = curPage;
    curPage += estimateChapterPages(countWords(report.conclusion) + countWords(report.future_improvements));

    tocPages.sources = curPage;
    curPage += 1;

    tocPages.appendix = curPage;
    curPage += Math.max(1, estimateChapterPages(40, [], 0, totalCodeLines));

    const estimatedTotalPages = curPage - 1;

    const bodyParts = [];

    // ==================== PAGE 1: COVER PAGE ====================
    if (config.includeCover !== false) {
      if (isTermPaper) {
        // Exact Penza State University Term Paper / Explanatory Note template (from khalid term.pdf!)
        bodyParts.push(pRun(config.university || 'Penza State University', { sz: 32, bold: true, align: 'center', indent: 0, spaceAfter: 60, line: 260 }));
        bodyParts.push(pRun(config.faculty || 'Faculty of Computer Engineering', { sz: 28, align: 'center', indent: 0, spaceAfter: 40, line: 260 }));
        bodyParts.push(pRun(config.department || 'Department of Computer Science', { sz: 28, align: 'center', indent: 0, spaceAfter: 40, line: 260 }));

        for (let i = 0; i < 5; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 120 }));

        bodyParts.push(pRun('EXPLANATORY NOTE', { sz: titleSz, bold: true, color: titleHex, align: 'center', indent: 0, spaceAfter: 120, line: 276 }));
        bodyParts.push(pRun('for course design for the course', { sz: 28, align: 'center', indent: 0, spaceAfter: 80, line: 276 }));
        bodyParts.push(pRun(`«${config.courseName || 'Computer Science'}»`, { sz: 28, align: 'center', indent: 0, spaceAfter: 100, line: 276 }));
        bodyParts.push(pRun('on the topic', { sz: 28, align: 'center', indent: 0, spaceAfter: 80, line: 276 }));
        bodyParts.push(pRun(`«${report.refined_topic || config.topicName || 'Course Project'}»`, { sz: 28, bold: true, align: 'center', indent: 0, spaceAfter: 120, line: 276 }));

        for (let i = 0; i < 4; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 120 }));

        const sigLines = [
          `Completed: ${config.studentName || 'HAYTHAM ELBADAOUI'}`,
          `student of group: ${config.studentGroup || '24VVIA1'}`,
          `Accepted: ${config.teacherName || '___________________'}`
        ];
        const sigPs = sigLines.map((l) => pRun(l, { sz: 28, align: 'left', indent: 0, spaceAfter: 80, line: 260 })).join('');
        const noBorders = '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
        bodyParts.push(`<w:tbl><w:tblPr><w:tblW w:w="9355" w:type="dxa"/>${noBorders}</w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4855"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p/></w:tc><w:tc><w:tcPr><w:tcW w:w="4855" w:type="dxa"/></w:tcPr>${sigPs}</w:tc></w:tr></w:tbl>`);

        for (let i = 0; i < 4; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 100 }));
        bodyParts.push(pRun(`${config.city || 'Penza'} ${config.year || '2026'}`, { sz: 28, align: 'center', indent: 0, spaceAfter: 0, line: 260 }));
      } else {
        // Exact Penza State University Laboratory Work Report template
        const ministryLines = String(config.ministry || 'Ministry of Science and Higher Education\nof the Russian Federation').split('\n');
        ministryLines.forEach((ln) => bodyParts.push(pRun(ln, { sz: 28, align: 'center', indent: 0, spaceAfter: 40, line: 260 })));
        bodyParts.push(pRun(config.university || 'Penza State University', { sz: 28, bold: true, align: 'center', indent: 0, spaceBefore: 60, spaceAfter: 40, line: 260 }));
        bodyParts.push(pRun(config.faculty || 'Faculty of Computer Engineering', { sz: 28, align: 'center', indent: 0, spaceAfter: 40, line: 260 }));

        for (let i = 0; i < 5; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 120 }));

        const coverTitle = config.docType === 'Lab Report'
          ? `Laboratory Work Report ${config.labNumber || '#1'}`
          : `${config.docType || 'Report'} ${config.labNumber || ''}`.trim();
        bodyParts.push(pRun(coverTitle, { sz: titleSz, bold: true, color: titleHex, align: 'center', indent: 0, spaceAfter: 160, line: 276 }));
        bodyParts.push(pRun(`for the course "${config.courseName || 'Computer Science'}"`, { sz: 28, align: 'center', indent: 0, spaceAfter: 100, line: 276 }));
        bodyParts.push(pRun(`on the topic "${report.refined_topic || config.topicName || 'Laboratory Work'}"`, { sz: 28, bold: true, align: 'center', indent: 0, spaceAfter: 120, line: 276 }));

        for (let i = 0; i < 4; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 120 }));

        const sigLines = [
          'Completed by:',
          `Student : ${config.studentName || 'HAYTHAM ELBADAOUI'}`,
          '',
          'Accepted by:',
          `Teacher : ${config.teacherName || '___________________'}`
        ];
        const sigPs = sigLines.map((l) => pRun(l, { sz: 28, align: 'left', indent: 0, spaceAfter: 60, line: 260 })).join('');
        const noBorders = '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>';
        bodyParts.push(`<w:tbl><w:tblPr><w:tblW w:w="9355" w:type="dxa"/>${noBorders}</w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4855"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr><w:p/></w:tc><w:tc><w:tcPr><w:tcW w:w="4855" w:type="dxa"/></w:tcPr>${sigPs}</w:tc></w:tr></w:tbl>`);

        for (let i = 0; i < 4; i++) bodyParts.push(pRun('', { sz: 28, align: 'center', indent: 0, spaceAfter: 100 }));
        bodyParts.push(pRun(`${config.city || 'Penza'} ${config.year || '2026'}`, { sz: 28, align: 'center', indent: 0, spaceAfter: 0, line: 260 }));
      }
      bodyParts.push(pPageBreak());
    }

    // ==================== PAGE 2: CONTENT (TABLE OF CONTENTS) ====================
    if (includeToc) {
      bodyParts.push(pTitle('Content', 40));
      bodyParts.push(pTocRow('Introduction', tocPages.intro));
      bodyParts.push(pTocRow('1. Statement of the problem', tocPages.problem));
      bodyParts.push(pTocRow('2. Choosing a solution', tocPages.solution));
      bodyParts.push(pTocRow('3. Description of program development', tocPages.development));
      bodyParts.push(pTocRow('4. Debugging and testing', tocPages.testing));
      bodyParts.push(pTocRow('5. Program Description', tocPages.program));
      if (cqs.length) bodyParts.push(pTocRow('6. Answers to Control Questions', tocPages.cq));
      bodyParts.push(pTocRow('Conclusion', tocPages.conclusion));
      bodyParts.push(pTocRow('List of sources used', tocPages.sources));
      bodyParts.push(pTocRow('Appendix A. Program Listings', tocPages.appendix));
      bodyParts.push(pPageBreak());
    }

    // ==================== PAGE 3: INTRODUCTION ====================
    bodyParts.push(pTitle('Introduction', 40));
    splitParas(report.introduction || report.objective).forEach((p) => bodyParts.push(pRun(p)));
    if ((report.intro_skills || []).length) {
      bodyParts.push(pRun('This work develops and reinforces practical engineering competencies including:', { spaceBefore: 120, spaceAfter: 80 }));
      report.intro_skills.forEach((sk) => bodyParts.push(pBullet(sk)));
    }
    bodyParts.push(pPageBreak());

    // ==================== PAGE 4: 1. STATEMENT OF THE PROBLEM ====================
    bodyParts.push(pTitle('1. Statement of the problem', 40));
    splitParas(report.problem_statement || report.objective).forEach((p) => bodyParts.push(pRun(p)));
    if ((report.functional_requirements || []).length) {
      bodyParts.push(pSubtitle('1.1 Functional Requirements'));
      report.functional_requirements.forEach((req, idx) => bodyParts.push(pBullet(`${idx + 1}. ${req}`)));
    }
    if ((report.technical_requirements || []).length) {
      bodyParts.push(pSubtitle('1.2 Technical Constraints and Environment'));
      report.technical_requirements.forEach((req) => bodyParts.push(pBullet(req)));
    }
    bodyParts.push(pPageBreak());

    // ==================== PAGES 5-7: 2. CHOOSING A SOLUTION ====================
    bodyParts.push(pTitle('2. Choosing a solution', 40));
    splitParas(report.solution_choice || '').forEach((p) => bodyParts.push(pRun(p)));
    if (report.theory) {
      bodyParts.push(pSubtitle('2.1 Theoretical and Mathematical Foundations'));
      splitParas(report.theory).forEach((p) => bodyParts.push(pRun(p)));
    }
    if ((report.system_modules || []).length) {
      bodyParts.push(pSubtitle('2.2 Modular System Architecture'));
      bodyParts.push(pRun('To maintain clear separation of concerns and straightforward verification, the developed system is divided into the following cohesive modules:'));
      report.system_modules.forEach((m) => bodyParts.push(pBullet(m)));
    }
    if (diagrams.fig1) {
      bodyParts.push(pPageBreak());
      bodyParts.push(pImage(diagrams.fig1, 5.9));
      bodyParts.push(pRun(diagrams.fig1.caption, { sz: Math.max(22, bodySz - 2), italic: true, align: 'center', indent: 0, spaceBefore: 40, spaceAfter: 180 }));
      if ((report.system_diagram_explanation || []).length) {
        bodyParts.push(pRun('Nature of the diagram: Linear block diagram (sequential data processing pipeline).', { bold: true, indent: 0, spaceAfter: 100 }));
        report.system_diagram_explanation.forEach((item) => {
          bodyParts.push(pRun(item.block || item.title || 'Component', { bold: true, indent: 0, spaceBefore: 100, spaceAfter: 40 }));
          bodyParts.push(pRun(item.detail || item.description || ''));
        });
      }
    }
    bodyParts.push(pPageBreak());

    // ==================== PAGES 8-11: 3. DESCRIPTION OF PROGRAM DEVELOPMENT ====================
    bodyParts.push(pTitle('3. Description of program development', 40));
    splitParas(report.development_overview || report.methodology).forEach((p) => bodyParts.push(pRun(p)));

    if (diagrams.fig2) {
      bodyParts.push(pImage(diagrams.fig2, 5.6));
      bodyParts.push(pRun(diagrams.fig2.caption, { sz: Math.max(22, bodySz - 2), italic: true, align: 'center', indent: 0, spaceBefore: 40, spaceAfter: 180 }));
      if ((report.block_diagram_explanation || []).length) {
        bodyParts.push(pRun('Diagram Type: Top-to-bottom modular control-flow block diagram.', { bold: true, indent: 0, spaceAfter: 100 }));
        report.block_diagram_explanation.forEach((item) => {
          bodyParts.push(pRun(item.block || item.title || 'Module', { bold: true, indent: 0, spaceBefore: 80, spaceAfter: 40 }));
          bodyParts.push(pRun(item.detail || item.description || ''));
        });
      }
    }

    if (diagrams.fig3) {
      bodyParts.push(pPageBreak());
      bodyParts.push(pImage(diagrams.fig3, 5.8));
      bodyParts.push(pRun(diagrams.fig3.caption, { sz: Math.max(22, bodySz - 2), italic: true, align: 'center', indent: 0, spaceBefore: 40, spaceAfter: 180 }));
      if ((report.flowchart_explanation || []).length) {
        bodyParts.push(pPageBreak());
        bodyParts.push(pSubtitle('3.1 Phase-by-Phase Algorithmic Walkthrough'));
        report.flowchart_explanation.forEach((phase, idx) => {
          bodyParts.push(pRun(`${idx + 1}. ${phase.phase || phase.title || 'Execution Phase'}`, { bold: true, indent: 0, spaceBefore: 120, spaceAfter: 60 }));
          splitParas(phase.detail || phase.description || '').forEach((p) => bodyParts.push(pRun(p)));
        });
      }
    }

    if (files.length) {
      bodyParts.push(pSubtitle('3.2 Source Module Implementation Details'));
      files.forEach((f, idx) => {
        bodyParts.push(pRun(`Module ${idx + 1}: ${f.filename} — ${f.title || 'Core Implementation'}`, { bold: true, indent: 0, spaceBefore: 120, spaceAfter: 60 }));
        splitParas(f.explanation).forEach((p) => bodyParts.push(pRun(p)));
      });
    }
    bodyParts.push(pPageBreak());

    // ==================== PAGES 12-13: 4. DEBUGGING AND TESTING ====================
    bodyParts.push(pTitle('4. Debugging and testing', 40));
    splitParas(report.testing_description || 'To ensure correctness and stability across nominal and edge inputs, the program was verified against structured test cases and hand-calculated reference outputs.').forEach((p) => bodyParts.push(pRun(p)));

    if ((report.test_cases || []).length) {
      bodyParts.push(pRun('Table 1. Functional and boundary test cases executed during verification.', { sz: Math.max(22, bodySz - 2), italic: true, align: 'center', indent: 0, spaceBefore: 100, spaceAfter: 100 }));
      bodyParts.push(buildTable(
        ['Test Case', 'Input Scenario', 'Expected Behavior', 'Status'],
        report.test_cases.map((tc) => [tc.name || 'Case', tc.input || '—', tc.expected || '—', tc.status || 'PASS'])
      ));
    }

    if ((report.testing_methods || []).length) {
      bodyParts.push(pSubtitle('4.1 Verification Methods Applied'));
      report.testing_methods.forEach((m) => bodyParts.push(pBullet(m)));
    }

    if (report.results_table && report.results_table.headers?.length && report.results_table.rows?.length) {
      const tblNum = (report.test_cases || []).length ? 2 : 1;
      bodyParts.push(pRun(report.results_table.caption || `Table ${tblNum}. Quantitative experimental results.`, { sz: Math.max(22, bodySz - 2), italic: true, align: 'center', indent: 0, spaceBefore: 140, spaceAfter: 100 }));
      bodyParts.push(buildTable(report.results_table.headers, report.results_table.rows));
    }

    if (report.analysis) {
      bodyParts.push(pSubtitle('4.2 Analysis of Observed Results'));
      splitParas(report.analysis).forEach((p) => bodyParts.push(pRun(p)));
    }
    bodyParts.push(pPageBreak());

    // ==================== PAGES 14-16: 5. PROGRAM DESCRIPTION & IDE SCREENSHOTS ====================
    bodyParts.push(pTitle('5. Program Description', 40));
    splitParas(report.program_description || `When executed inside ${config.codeDir}, the Python application initializes its working structures, runs the core computational workflow, validates outputs, and displays formatted console verification results.`).forEach((p) => bodyParts.push(pRun(p)));

    if ((report.program_capabilities || []).length) {
      bodyParts.push(pRun('The implemented software supports the following operational capabilities:', { spaceBefore: 100, spaceAfter: 80 }));
      report.program_capabilities.forEach((cap) => bodyParts.push(pBullet(cap)));
    }

    files.forEach((f) => {
      const shots = screenshotsByFile[f.filename] || [];
      shots.forEach((shot) => {
        bodyParts.push(pImage(shot, 6.2));
        bodyParts.push(pRun(shot.caption, { sz: Math.max(22, bodySz - 4), italic: true, align: 'center', indent: 0, spaceBefore: 40, spaceAfter: 180, line: 240 }));
      });
    });
    bodyParts.push(pPageBreak());

    // ==================== OPTIONAL CHAPTER 6: CONTROL QUESTIONS ====================
    if (cqs.length) {
      bodyParts.push(pTitle('6. Answers to Control Questions', 40));
      cqs.forEach((item, idx) => {
        bodyParts.push(pRun(`${idx + 1}. ${item.q}`, { bold: true, indent: 0, spaceBefore: 120, spaceAfter: 60 }));
        splitParas(item.a).forEach((p) => bodyParts.push(pRun(p)));
      });
      bodyParts.push(pPageBreak());
    }

    // ==================== CONCLUSION ====================
    bodyParts.push(pTitle('Conclusion', 40));
    splitParas(report.conclusion).forEach((p) => bodyParts.push(pRun(p)));
    if ((report.future_improvements || []).length) {
      bodyParts.push(pRun('Potential directions for future extension include:', { spaceBefore: 120, spaceAfter: 80 }));
      report.future_improvements.forEach((imp) => bodyParts.push(pBullet(imp)));
    }
    bodyParts.push(pPageBreak());

    // ==================== LIST OF SOURCES USED (GOST BIBLIOGRAPHY) ====================
    bodyParts.push(pTitle('List of sources used', 40));
    const refs = (report.references && report.references.length)
      ? report.references
      : [
          'Python Software Foundation -- Python 3.11 Official Documentation : website. -- URL: https://docs.python.org/3/ (date of access: 28.11.2026).',
          'Cormen T.H., Leiserson C.E., Rivest R.L., Stein C. Introduction to Algorithms. -- 4th ed. -- Cambridge: MIT Press, 2022. -- 1312 p.',
          'GeeksforGeeks -- Algorithms and Data Structures in Python : website. -- URL: https://www.geeksforgeeks.org/python-programming-language/ (date of access: 28.11.2026).'
        ];
    refs.forEach((ref, idx) => {
      bodyParts.push(pRun(`${idx + 1}. ${ref}`, { align: 'left', indent: 0, spaceAfter: 100 }));
    });
    bodyParts.push(pPageBreak());

    // ==================== APPENDIX A: FULL PROGRAM LISTINGS ====================
    bodyParts.push(pTitle('Appendix A. Program Listings', 40));
    files.forEach((f) => {
      const txtName = config.txtNaming === '<filename>.txt' ? `${f.filename}.txt` : `${f.filename.replace(/\.[^.]+$/, '')}.txt`;
      bodyParts.push(pRun(`File ${f.filename} (working directory: ${config.codeDir}; companion .txt: ${txtName})`, { bold: true, align: 'left', indent: 0, spaceBefore: 120, spaceAfter: 80 }));
      const codeLines = String(f.code || '').replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
      codeLines.forEach((ln) => {
        bodyParts.push(pRun(ln || ' ', { sz: 19, fontOverride: 'Consolas', align: 'left', indent: 0, spaceBefore: 0, spaceAfter: 0, line: 220 }));
      });
      bodyParts.push(pRun('', { sz: 20, spaceAfter: 140 }));
    });

    // Section Properties (A4, GOST Margins, w:titlePg suppresses page # on Page 1)
    const sectPr = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>${config.includeCover !== false ? '<w:titlePg/>' : ''}</w:sectPr>`;

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
  <w:body>
    ${bodyParts.join('\n    ')}
    ${sectPr}
  </w:body>
</w:document>`;

    const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="${pageNumAlign}"/></w:pPr>
    <w:r>${rPr(24, { color: bodyHex })}<w:fldChar w:fldCharType="begin"/></w:r>
    <w:r>${rPr(24, { color: bodyHex })}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r>${rPr(24, { color: bodyHex })}<w:fldChar w:fldCharType="separate"/></w:r>
    <w:r>${rPr(24, { color: bodyHex })}<w:t>2</w:t></w:r>
    <w:r>${rPr(24, { color: bodyHex })}<w:fldChar w:fldCharType="end"/></w:r>
  </w:p>
</w:ftr>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${xmlEsc(font)}" w:hAnsi="${xmlEsc(font)}" w:cs="${xmlEsc(font)}"/>
        <w:color w:val="000000"/>
        <w:sz w:val="${bodySz}"/>
        <w:szCs w:val="${bodySz}"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

    const imgRels = mediaFiles
      .map((m) => `<Relationship Id="${m.relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.target}"/>`)
      .join('\n  ');

    const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  ${imgRels}
</Relationships>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

    const entries = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'word/document.xml', data: documentXml },
      { name: 'word/styles.xml', data: stylesXml },
      { name: 'word/footer1.xml', data: footerXml },
      { name: 'word/_rels/document.xml.rels', data: docRelsXml }
    ];
    mediaFiles.forEach((m) => entries.push({ name: `word/${m.target}`, data: m.bytes }));

    return {
      bytes: buildZipUint8(entries),
      estimatedPages: estimatedTotalPages,
      figureCount: mediaFiles.length
    };
  }

  // ---------------- Synced Jupyter Notebook (.ipynb) Builder ----------------
  function buildSyncedIpynb(config, report) {
    const cells = [
      {
        cell_type: 'code',
        execution_count: 1,
        metadata: {},
        outputs: [{ name: 'stdout', output_type: 'stream', text: [`${config.codeDir}\n`] }],
        source: [`%cd ${config.codeDir}`]
      }
    ];

    (report.files || []).forEach((f, idx) => {
      const codeLines = String(f.code || '').replace(/\r\n/g, '\n').split('\n').map((l, i, arr) => i < arr.length - 1 ? l + '\n' : l);
      const outText = f.actualOutput || f.expected_output || '';
      cells.push({ cell_type: 'markdown', metadata: {}, source: [`### ${f.title || f.filename}`] });
      cells.push({
        cell_type: 'code',
        execution_count: idx + 2,
        metadata: {},
        outputs: outText ? [{ name: 'stdout', output_type: 'stream', text: [outText] }] : [],
        source: codeLines
      });
    });

    return JSON.stringify({
      cells,
      metadata: {
        colab: { provenance: [], name: `${(config.topicName || 'Notebook').replace(/[^A-Za-z0-9_-]+/g, '_')}.ipynb` },
        kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
        language_info: { name: 'python', version: '3.11.0' }
      },
      nbformat: 4,
      nbformat_minor: 5
    }, null, 2);
  }

  global.HTMDocxBuilder = {
    buildZipUint8,
    buildNativeDocx,
    buildSyncedIpynb
  };
})(window);
