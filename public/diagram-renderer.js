/* ============================================================================
   HTM REPORT KILLER V3 — 2x Retina Engineering Diagram & Flowchart Renderer
   Generates 3 authentic university technical figures directly in-browser:
     Figure 1 — System interaction diagram (linear processing pipeline)
     Figure 2 — Program block diagram (top-to-bottom modular flow)
     Figure 3 — Detailed algorithm flowchart (subgraphs, decision diamonds, loops)
   Respects Strict Monochrome (#000000) mode OR Classic Academic Diagram palette.
   ============================================================================ */

(function (global) {
  'use strict';

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(cand).width <= maxW) {
        cur = cand;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1.6) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function drawDiamond(ctx, cx, cy, hw, hh, fill, stroke, lineWidth = 1.6) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function drawArrow(ctx, x1, y1, x2, y2, color = '#111111', head = 8) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCenteredText(ctx, text, cx, cy, maxW, font, color = '#111111', lineH = 18) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, text, maxW);
    const totalH = (lines.length - 1) * lineH;
    lines.forEach((ln, i) => ctx.fillText(ln, cx, cy - totalH / 2 + i * lineH));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function canvasToPng(canvas) {
    const dataUrl = canvas.toDataURL('image/png');
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, dataUrl };
  }

  function getDiagramColors(mono) {
    if (mono) {
      return {
        bg: '#ffffff',
        nodeFill: '#ffffff',
        nodeStroke: '#000000',
        termFill: '#ffffff',
        phaseFill: '#ffffff',
        phaseStroke: '#000000',
        diamondFill: '#ffffff',
        text: '#000000',
        muted: '#222222',
        arrow: '#000000'
      };
    }
    // Authentic PSU/Mermaid academic diagram look (matching khalid term.pdf Figure 3!)
    return {
      bg: '#ffffff',
      nodeFill: '#ececff',
      nodeStroke: '#9370db',
      termFill: '#e8e8ff',
      phaseFill: '#ffffde',
      phaseStroke: '#aaaa33',
      diamondFill: '#ececff',
      text: '#1a1a1a',
      muted: '#444444',
      arrow: '#333333'
    };
  }

  /**
   * Figure 1 — System Interaction Diagram (Horizontal/Vertical Linear Pipeline)
   */
  function renderSystemInteractionDiagram(steps, mono) {
    const items = (steps && steps.length >= 3) ? steps.slice(0, 5) : [
      { title: 'Input Data & Parameters', sub: 'User inputs / dataset' },
      { title: 'Validation & Preprocessing', sub: 'Schema & range checks' },
      { title: 'Core Algorithm Engine', sub: 'Primary computation' },
      { title: 'Verification & Metrics', sub: 'Accuracy & edge tests' },
      { title: 'Structured Output', sub: 'Console & report results' }
    ];

    const scale = 2;
    const W = 1080;
    const boxW = 540;
    const boxH = 68;
    const gap = 36;
    const H = 60 + items.length * boxH + (items.length - 1) * gap + 40;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const c = getDiagramColors(mono);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    items.forEach((item, idx) => {
      const y = 40 + idx * (boxH + gap);
      const x = cx - boxW / 2;
      const isEdge = idx === 0 || idx === items.length - 1;
      drawRoundedRect(ctx, x, y, boxW, boxH, isEdge ? 22 : 8, isEdge ? c.termFill : c.nodeFill, c.nodeStroke, 1.8);
      drawCenteredText(ctx, item.title || String(item), cx, y + (item.sub ? 25 : 34), boxW - 36, 'bold 15px "Segoe UI", Arial, sans-serif', c.text, 19);
      if (item.sub) {
        drawCenteredText(ctx, item.sub, cx, y + 48, boxW - 36, 'italic 12.5px "Segoe UI", Arial, sans-serif', c.muted, 16);
      }
      if (idx < items.length - 1) {
        drawArrow(ctx, cx, y + boxH, cx, y + boxH + gap, c.arrow, 9);
      }
    });

    const { bytes, dataUrl } = canvasToPng(canvas);
    return { bytes, dataUrl, widthPx: W, heightPx: H, pngName: 'diagrams/fig1_system_interaction.png', caption: 'Figure 1 -- System interaction diagram.' };
  }

  /**
   * Figure 2 — Program Block Diagram (BEGIN -> Modules -> END)
   */
  function renderProgramBlockDiagram(blocks, mono) {
    const mid = (blocks && blocks.length >= 3) ? blocks.slice(0, 6) : [
      'Initialize Configuration & Directory',
      'Read / Prepare Input Structures',
      'Execute Core Processing Module',
      'Validate Intermediate & Final States',
      'Format & Display Verification Results'
    ];

    const scale = 2;
    const W = 1040;
    const termW = 220, termH = 46;
    const boxW = 480, boxH = 54;
    const gap = 30;
    const H = 40 + termH + gap + mid.length * (boxH + gap) + termH + 40;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const c = getDiagramColors(mono);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    let y = 36;

    // BEGIN terminator
    drawRoundedRect(ctx, cx - termW / 2, y, termW, termH, 23, c.termFill, c.nodeStroke, 1.8);
    drawCenteredText(ctx, 'BEGIN', cx, y + termH / 2, termW - 20, 'bold 15px "Segoe UI", Arial, sans-serif', c.text);
    drawArrow(ctx, cx, y + termH, cx, y + termH + gap, c.arrow, 9);
    y += termH + gap;

    mid.forEach((blk) => {
      const label = typeof blk === 'string' ? blk : (blk.title || blk.name || 'Processing Step');
      drawRoundedRect(ctx, cx - boxW / 2, y, boxW, boxH, 6, c.nodeFill, c.nodeStroke, 1.7);
      drawCenteredText(ctx, label, cx, y + boxH / 2, boxW - 30, '600 14.5px "Segoe UI", Arial, sans-serif', c.text, 18);
      drawArrow(ctx, cx, y + boxH, cx, y + boxH + gap, c.arrow, 9);
      y += boxH + gap;
    });

    // END terminator
    drawRoundedRect(ctx, cx - termW / 2, y, termW, termH, 23, c.termFill, c.nodeStroke, 1.8);
    drawCenteredText(ctx, 'END', cx, y + termH / 2, termW - 20, 'bold 15px "Segoe UI", Arial, sans-serif', c.text);

    const { bytes, dataUrl } = canvasToPng(canvas);
    return { bytes, dataUrl, widthPx: W, heightPx: H, pngName: 'diagrams/fig2_program_block.png', caption: 'Figure 2 -- Program block diagram.' };
  }

  /**
   * Figure 3 — Detailed Algorithm Flowchart (Subgraph Phases, Decision Diamonds, Loop Arrows!)
   * Directly inspired by Penza State University Coursework Figure 3 standard.
   */
  function renderDetailedFlowchart(flowSpec, mono) {
    const f = flowSpec || {};
    const inputLabel = f.input_step || 'Input problem parameters & data';
    const initTitle = f.init_phase_title || 'Initialization phase';
    const initPrep = f.init_prep || 'Allocate working structures & defaults';
    const initCond = f.init_condition || 'Valid input entry?';
    const initYes = f.init_yes || 'Store initialized value';
    const initNo = f.init_no || 'Assign fallback / sentinel';
    const loopTitle = f.core_phase_title || 'Core computation loop phase';
    const loopStep = f.core_step || 'Select next element / iteration';
    const loopCond = f.core_condition || 'Condition met?';
    const loopYes = f.core_yes || 'Update state & accumulate result';
    const loopBack = f.core_loop_note || 'Repeat until all elements processed';
    const outStep = f.output_step || 'Format metrics & display final output';

    const scale = 2;
    const W = 1040;
    const H = 1220;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const c = getDiagramColors(mono);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;

    // 1. Start -> Input -> Call Core
    drawRoundedRect(ctx, cx - 75, 24, 150, 42, 21, c.termFill, c.nodeStroke, 1.8);
    drawCenteredText(ctx, 'Start', cx, 45, 130, 'bold 14.5px "Segoe UI", Arial, sans-serif', c.text);
    drawArrow(ctx, cx, 66, cx, 94, c.arrow);

    drawRoundedRect(ctx, cx - 210, 94, 420, 46, 7, c.nodeFill, c.nodeStroke, 1.7);
    drawCenteredText(ctx, inputLabel, cx, 117, 390, '600 14px "Segoe UI", Arial, sans-serif', c.text);
    drawArrow(ctx, cx, 140, cx, 174, c.arrow);

    // 2. Phase 1 Subgraph Frame (Initialization)
    const p1X = 110, p1Y = 174, p1W = 820, p1H = 385;
    drawRoundedRect(ctx, p1X, p1Y, p1W, p1H, 12, c.phaseFill, c.phaseStroke, 1.6);
    ctx.fillStyle = c.text;
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(initTitle, p1X + 18, p1Y + 26);

    // Prep rect
    drawRoundedRect(ctx, 185, p1Y + 42, 340, 44, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, initPrep, 355, p1Y + 64, 320, '600 13.5px "Segoe UI", Arial, sans-serif', c.text);
    drawArrow(ctx, 355, p1Y + 86, 355, p1Y + 114, c.arrow);

    // Decision diamond 1
    const d1x = 355, d1y = p1Y + 162;
    drawDiamond(ctx, d1x, d1y, 115, 48, c.diamondFill, c.nodeStroke, 1.7);
    drawCenteredText(ctx, initCond, d1x, d1y, 175, '600 13px "Segoe UI", Arial, sans-serif', c.text, 16);

    // YES branch -> right
    drawArrow(ctx, d1x + 115, d1y, 560, d1y - 24, c.arrow);
    ctx.fillStyle = c.text; ctx.font = 'italic 12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('yes', d1x + 130, d1y - 18);
    drawRoundedRect(ctx, 560, d1y - 46, 265, 44, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, initYes, 692, d1y - 24, 245, '600 13px "Segoe UI", Arial, sans-serif', c.text);

    // NO branch -> down then right
    ctx.strokeStyle = c.arrow; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(d1x, d1y + 48); ctx.lineTo(d1x, d1y + 84); ctx.stroke();
    drawArrow(ctx, d1x, d1y + 84, 560, d1y + 84, c.arrow);
    ctx.fillStyle = c.text; ctx.font = 'italic 12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('no', d1x + 12, d1y + 74);
    drawRoundedRect(ctx, 560, d1y + 62, 265, 44, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, initNo, 692, d1y + 84, 245, '600 13px "Segoe UI", Arial, sans-serif', c.text);

    // Merge both branches to loop-end box
    ctx.strokeStyle = c.arrow; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(825, d1y - 24); ctx.lineTo(862, d1y - 24); ctx.lineTo(862, d1y + 138); ctx.lineTo(cx + 170, d1y + 138);
    ctx.moveTo(692, d1y + 106); ctx.lineTo(692, d1y + 138);
    ctx.stroke();
    drawArrow(ctx, cx + 170, d1y + 138, cx + 170, p1Y + 324, c.arrow);

    drawRoundedRect(ctx, cx - 180, p1Y + 324, 360, 44, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, 'Complete initialization pass', cx, p1Y + 346, 330, '600 13.5px "Segoe UI", Arial, sans-serif', c.text);

    // Arrow to Phase 2
    drawArrow(ctx, cx, p1Y + p1H, cx, 600, c.arrow);

    // 3. Phase 2 Subgraph Frame (Core Computation Loop)
    const p2X = 110, p2Y = 600, p2W = 820, p2H = 385;
    drawRoundedRect(ctx, p2X, p2Y, p2W, p2H, 12, c.phaseFill, c.phaseStroke, 1.6);
    ctx.fillStyle = c.text;
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(loopTitle, p2X + 18, p2Y + 26);

    // Loop step box
    drawRoundedRect(ctx, 210, p2Y + 46, 310, 44, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, loopStep, 365, p2Y + 68, 290, '600 13.5px "Segoe UI", Arial, sans-serif', c.text);
    drawArrow(ctx, 365, p2Y + 90, 365, p2Y + 122, c.arrow);

    // Decision diamond 2
    const d2x = 365, d2y = p2Y + 174;
    drawDiamond(ctx, d2x, d2y, 118, 52, c.diamondFill, c.nodeStroke, 1.7);
    drawCenteredText(ctx, loopCond, d2x, d2y, 180, '600 13px "Segoe UI", Arial, sans-serif', c.text, 16);

    // YES branch -> Update state
    drawArrow(ctx, d2x + 118, d2y, 560, d2y, c.arrow);
    ctx.fillStyle = c.text; ctx.font = 'italic 12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('yes', d2x + 132, d2y - 10);
    drawRoundedRect(ctx, 560, d2y - 26, 295, 52, 6, c.nodeFill, c.nodeStroke, 1.6);
    drawCenteredText(ctx, loopYes, 707, d2y, 275, '600 13px "Segoe UI", Arial, sans-serif', c.text, 16);

    // Loop-back lines (both NO and post-YES return to loopStep left edge!)
    ctx.strokeStyle = c.arrow; ctx.lineWidth = 1.6;
    ctx.beginPath();
    // NO path down -> left -> up to loopStep
    ctx.moveTo(d2x, d2y + 52); ctx.lineTo(d2x, p2Y + 295); ctx.lineTo(155, p2Y + 295); ctx.lineTo(155, p2Y + 68);
    // YES path down -> join loop-back line
    ctx.moveTo(707, d2y + 26); ctx.lineTo(707, p2Y + 322); ctx.lineTo(138, p2Y + 322); ctx.lineTo(138, p2Y + 68);
    ctx.stroke();
    drawArrow(ctx, 138, p2Y + 68, 210, p2Y + 68, c.arrow);

    ctx.fillStyle = c.text; ctx.font = 'italic 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('no, skip', d2x + 12, d2y + 76);
    drawCenteredText(ctx, loopBack, cx, p2Y + 356, 560, 'italic 13px "Segoe UI", Arial, sans-serif', c.muted);

    // 4. Exit Phase 2 -> Output -> End
    drawArrow(ctx, cx, p2Y + p2H, cx, 1026, c.arrow);
    drawRoundedRect(ctx, cx - 220, 1026, 440, 48, 7, c.nodeFill, c.nodeStroke, 1.7);
    drawCenteredText(ctx, outStep, cx, 1050, 410, '600 14px "Segoe UI", Arial, sans-serif', c.text);

    drawArrow(ctx, cx, 1074, cx, 1112, c.arrow);
    drawRoundedRect(ctx, cx - 75, 1112, 150, 44, 22, c.termFill, c.nodeStroke, 1.8);
    drawCenteredText(ctx, 'End', cx, 1134, 130, 'bold 14.5px "Segoe UI", Arial, sans-serif', c.text);

    const { bytes, dataUrl } = canvasToPng(canvas);
    return { bytes, dataUrl, widthPx: W, heightPx: H, pngName: 'diagrams/fig3_algorithm_flowchart.png', caption: 'Figure 3 -- Detailed flowchart of program functions and control flow.' };
  }

  global.HTMDiagramRenderer = {
    renderSystemInteractionDiagram,
    renderProgramBlockDiagram,
    renderDetailedFlowchart
  };
})(window);
