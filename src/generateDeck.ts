import { jsPDF } from 'jspdf';
import type { RunMetrics } from './submissionFiles';

const BG: [number, number, number] = [11, 15, 23];
const SURFACE: [number, number, number] = [17, 24, 39];
const BORDER: [number, number, number] = [30, 41, 59];
const TEXT: [number, number, number] = [241, 245, 249];
const MUTED: [number, number, number] = [148, 163, 184];
const ACCENT: [number, number, number] = [56, 189, 248];
const GREEN: [number, number, number] = [52, 211, 153];
const AMBER: [number, number, number] = [251, 191, 36];

// 16:9 widescreen slide in points (13.333" x 7.5" -> 960 x 540 pt)
const W = 960;
const H = 540;
const MX = 56;

const fill = (v: string, fallback: string) => (v.trim() ? v.trim() : fallback);

function paintSlideBase(doc: jsPDF, pageNum: number, sectionLabel: string) {
  doc.setFillColor(...BG);
  doc.rect(0, 0, W, H, 'F');

  // Subtle top hairline
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(1);
  doc.line(MX, 44, W - MX, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text('Dark Factory Hackathon  ·  Starfield Labs & Band', MX, 32);

  doc.setTextColor(...ACCENT);
  doc.text(sectionLabel, W - MX, 32, { align: 'right' });

  // Footer
  doc.setDrawColor(...BORDER);
  doc.line(MX, H - 38, W - MX, H - 38);
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  doc.text('Autonomous Band Dark Factory (Kiro ACP + AST-Gated Tester)', MX, H - 20);
  doc.text(`${pageNum} / 7`, W - MX, H - 20, { align: 'right' });
}

function drawCard(doc: jsPDF, x: number, y: number, w: number, h: number) {
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, w, h, 8, 8, 'FD');
}

function drawTitle(doc: jsPDF, title: string, subtitle?: string) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...TEXT);
  doc.text(title, MX, 92);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12.5);
    doc.setTextColor(...MUTED);
    doc.text(subtitle, MX, 118, { maxWidth: W - MX * 2 });
  }
}

function drawArrow(doc: jsPDF, x1: number, y1: number, x2: number, y2: number, color: [number, number, number]) {
  doc.setDrawColor(...color);
  doc.setLineWidth(1.6);
  doc.line(x1, y1, x2, y2);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = 7;
  doc.setFillColor(...color);
  doc.triangle(
    x2,
    y2,
    x2 - len * Math.cos(angle - Math.PI / 6),
    y2 - len * Math.sin(angle - Math.PI / 6),
    x2 - len * Math.cos(angle + Math.PI / 6),
    y2 - len * Math.sin(angle + Math.PI / 6),
    'F'
  );
}

export function createPresentationPdf(m: RunMetrics): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [W, H] });

  // ---------------- SLIDE 1: COVER ----------------
  paintSlideBase(doc, 1, 'Overview');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ACCENT);
  doc.text('STARFIELD LABS DARK FACTORY HACKATHON', MX, 148);

  doc.setFontSize(38);
  doc.setTextColor(...TEXT);
  const titleLines = doc.splitTextToSize(
    fill(m.title, 'Autonomous Band Dark Factory with Kiro Seats & AST-Gated Test Loop'),
    W - MX * 2 - 40
  );
  doc.text(titleLines, MX, 198);

  const afterTitleY = 198 + titleLines.length * 44;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(...MUTED);
  doc.text(
    fill(
      m.summary,
      'An autonomous multi-agent coding factory in Band running three Kiro ACP seats (Planner, Builder, Checker) plus a deterministic AST-gated Tester seat.'
    ),
    MX,
    Math.min(afterTitleY + 10, 326),
    { maxWidth: 680 }
  );

  // Bottom summary strip
  const metaY = 408;
  const metaW = (W - MX * 2 - 36) / 3;
  const metas = [
    ['Agent Runtime', 'Band SDK 9.1.0 + Kiro CLI ACP v3'],
    ['Coding Model', 'minimax-m2.5 (3 Kiro seats)'],
    ['Final Stage', fill(m.finalStage, '[Add from real run]')],
  ];
  metas.forEach(([label, value], i) => {
    const x = MX + i * (metaW + 18);
    drawCard(doc, x, metaY, metaW, 64);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 16, metaY + 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...(i === 2 && !m.finalStage.trim() ? AMBER : TEXT));
    doc.text(value, x + 16, metaY + 46);
  });

  // ---------------- SLIDE 2: ARCHITECTURE ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 2, 'Architecture');
  drawTitle(
    doc,
    'Five-seat autonomous handoff pipeline',
    'One tagged dispatch triggers Planner, Builder, Tester, and Checker via Band @mentions with zero human steering.'
  );

  const nodes = [
    { name: 'Driver', role: 'Orchestrator', sub: 'Posts 1 tagged job', x: MX, color: MUTED },
    { name: 'Planner', role: 'Kiro / minimax', sub: '2–5 numbered steps', x: MX + 178, color: ACCENT },
    { name: 'Builder', role: 'Kiro / minimax', sub: 'Python + unittest', x: MX + 356, color: ACCENT },
    { name: 'Tester', role: 'Rule-based', sub: 'AST gate + runner', x: MX + 534, color: GREEN },
    { name: 'Checker', role: 'Kiro / minimax', sub: 'Pass / Fix / Fail', x: MX + 712, color: ACCENT },
  ];
  const nodeW = 136;
  const nodeH = 114;
  const nodeY = 200;

  nodes.forEach((n, i) => {
    drawCard(doc, n.x, nodeY, nodeW, nodeH);
    doc.setDrawColor(...n.color);
    doc.setLineWidth(2);
    doc.line(n.x + 14, nodeY + 18, n.x + 42, nodeY + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...TEXT);
    doc.text(n.name, n.x + 14, nodeY + 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(...n.color);
    doc.text(n.role, n.x + 14, nodeY + 69);

    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(n.sub, n.x + 14, nodeY + 92);

    if (i < nodes.length - 1) {
      drawArrow(doc, n.x + nodeW + 4, nodeY + nodeH / 2, nodes[i + 1].x - 4, nodeY + nodeH / 2, ACCENT);
    }
  });

  // Fix loop arrow (Checker -> Builder)
  const fixY = nodeY + nodeH + 46;
  doc.setDrawColor(...AMBER);
  doc.setLineWidth(1.6);
  doc.line(nodes[4].x + nodeW / 2, nodeY + nodeH + 2, nodes[4].x + nodeW / 2, fixY);
  doc.line(nodes[4].x + nodeW / 2, fixY, nodes[2].x + nodeW / 2, fixY);
  drawArrow(doc, nodes[2].x + nodeW / 2, fixY, nodes[2].x + nodeW / 2, nodeY + nodeH + 4, AMBER);

  doc.setFillColor(...BG);
  doc.rect(nodes[2].x + 100, fixY - 12, 230, 22, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...AMBER);
  doc.text('Fix loop (rounds 1 & 2 only)', nodes[2].x + 215, fixY + 3, { align: 'center' });

  // Pass / Fail return arrow (Checker -> Driver)
  const closeY = fixY + 58;
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(1.6);
  doc.line(nodes[4].x + nodeW - 22, nodeY + nodeH + 2, nodes[4].x + nodeW - 22, closeY);
  doc.line(nodes[4].x + nodeW - 22, closeY, nodes[0].x + nodeW / 2, closeY);
  drawArrow(doc, nodes[0].x + nodeW / 2, closeY, nodes[0].x + nodeW / 2, nodeY + nodeH + 4, GREEN);

  doc.setFillColor(...BG);
  doc.rect(MX + 220, closeY - 12, 390, 22, 'F');
  doc.setTextColor(...GREEN);
  doc.text('Pass or Fail (after round 3) closes stage and exits 0 / 1', MX + 415, closeY + 3, {
    align: 'center',
  });

  // ---------------- SLIDE 3: ROSTER & MANDATES ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 3, 'Mandates');
  drawTitle(
    doc,
    'Generic seat mandates following hackathon schema',
    'Every mandate in mandates/ declares Harness, Model, and exact headings: Owns, Picks up work, Passes work on, Says no when.'
  );

  const tableX = MX;
  const tableY = 160;
  const colW = [140, 225, 130, 240, 113];
  const headers = ['Seat', 'Harness', 'Model', 'Core Mandate', 'File'];
  const rows = [
    ['Planner Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Decompose jobs into 2–5 testable steps', 'planner.md'],
    ['Builder Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Write complete Python + unittest suites', 'builder.md'],
    ['Tester Agent', 'band-sdk LangGraphAdapter', 'deterministic', 'AST safety gate + isolated unittest run', 'tester.md'],
    ['Checker Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Verify plan coverage, emit Pass/Fix/Fail', 'checker.md'],
    ['Driver Agent', 'band-sdk LangGraphAdapter', 'orchestrator', 'Post tagged job and wait for verdict', 'run_room.py'],
  ];

  doc.setFillColor(...SURFACE);
  doc.rect(tableX, tableY, colW.reduce((a, b) => a + b, 0), 34, 'F');
  let cx = tableX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ACCENT);
  headers.forEach((h, i) => {
    doc.text(h, cx + 12, tableY + 21);
    cx += colW[i];
  });

  rows.forEach((row, r) => {
    const ry = tableY + 34 + r * 52;
    doc.setDrawColor(...BORDER);
    doc.line(tableX, ry, tableX + colW.reduce((a, b) => a + b, 0), ry);
    let rx = tableX;
    row.forEach((cell, i) => {
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setFontSize(11);
      doc.setTextColor(...(i === 0 ? TEXT : MUTED));
      doc.text(cell, rx + 12, ry + 31);
      rx += colW[i];
    });
  });

  // ---------------- SLIDE 4: GUARDRAILS ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 4, 'Guardrails');
  drawTitle(
    doc,
    'Built-in verification and safety guardrails',
    'Models never self-certify tests or invoke arbitrary host commands.'
  );

  const guards = [
    {
      title: '1. Band-only tool permissions',
      body: 'Every Kiro seat runs with --workspace-trust=untrusted. The band_tools_only permission callback approves Band MCP tools (allow_once) and refuses shell commands, file reads, and file writes.',
    },
    {
      title: '2. Run-tag isolation & dedupe',
      body: 'Each run creates a 6-character hex tag. Tester Agent and Driver Agent ignore prior room history and duplicate (tag, round) pairs so stale verdicts can never end a new run.',
    },
    {
      title: '3. Deterministic AST gate & runner',
      body: 'Before execution, Tester Agent rejects imports outside 15 stdlib modules, blocked builtins, and OS escape attributes. Passing code runs under python -I -X utf8 with a 60-second timeout.',
    },
    {
      title: '4. Bounded retry & fresh sessions',
      body: 'Checker Agent returns at most two Fix rounds before closing with Fail at round 3. Workspace folders are hashed from seat instructions so mandate edits never resume stale sessions.',
    },
  ];

  const gw = (W - MX * 2 - 24) / 2;
  const gh = 140;
  guards.forEach((g, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const gx = MX + col * (gw + 24);
    const gy = 166 + row * (gh + 22);
    drawCard(doc, gx, gy, gw, gh);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...TEXT);
    doc.text(g.title, gx + 22, gy + 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(...MUTED);
    doc.text(g.body, gx + 22, gy + 64, { maxWidth: gw - 44, lineHeightFactor: 1.45 });
  });

  // ---------------- SLIDE 5: DEFECTS CAUGHT ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 5, 'Verification');
  drawTitle(
    doc,
    'Autonomous defect capture & fix loop',
    'Populate directly from your unmodified room.json export before submitting.'
  );

  drawCard(doc, MX, 166, W - MX * 2, 230);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ACCENT);
  doc.text(`Run tag: ${fill(m.defectTag, '[Add from room.json]')}`, MX + 26, 206);
  doc.text(`Round: ${fill(m.defectRound, '[1 / 2 / 3]')}`, MX + 280, 206);
  doc.text(`Caught by: ${fill(m.defectCatcher, 'Tester Agent')}`, MX + 460, 206);
  doc.text(`Verdict: ${fill(m.defectVerdict, '[Pass / Fail]')}`, MX + 700, 206);

  doc.setDrawColor(...BORDER);
  doc.line(MX + 26, 224, W - MX - 26, 224);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...TEXT);
  doc.text('Failure / review finding', MX + 26, 256);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(...(m.defectSummary.trim() ? MUTED : AMBER));
  doc.text(
    fill(m.defectSummary, '[Paste the verbatim test error or Checker finding from your real room.json export]'),
    MX + 26,
    278,
    { maxWidth: W - MX * 2 - 52, lineHeightFactor: 1.4 }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...TEXT);
  doc.text('How Builder Agent resolved it', MX + 26, 336);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(...(m.defectFix.trim() ? MUTED : AMBER));
  doc.text(
    fill(m.defectFix, '[Describe the concrete fix shipped autonomously in round n + 1]'),
    MX + 26,
    358,
    { maxWidth: W - MX * 2 - 52, lineHeightFactor: 1.4 }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  doc.text(
    'Note: Run with --kiro so all three coding seats are model-powered rather than fixed smoke-test rules (seats.py).',
    MX,
    432
  );

  // ---------------- SLIDE 6: ECONOMICS ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 6, 'Economics');
  drawTitle(
    doc,
    'Cost, token usage & execution time',
    'Figures come from python -m harness usage (usage.json). Zero numbers are estimated or fabricated.'
  );

  const kw = (W - MX * 2 - 54) / 4;
  const kpis = [
    ['Total Runs', fill(m.totalRuns, '[FILL]')],
    ['Wall-Clock Time', fill(m.wallTime, '[FILL]')],
    ['Total Tokens', fill(m.totalTokens, '[usage.json]')],
    ['Total Spend (USD)', fill(m.totalSpend, '[usage.json]')],
  ];
  kpis.forEach(([label, val], i) => {
    const x = MX + i * (kw + 18);
    drawCard(doc, x, 158, kw, 76);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 16, 184);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...(val.startsWith('[') ? AMBER : TEXT));
    doc.text(val, x + 16, 214);
  });

  const econColW = [220, 155, 160, 160, 153];
  const econHeaders = ['Seat', 'Turns', 'Input Tokens', 'Output Tokens', 'Spend (USD)'];
  const econRows = [
    ['Planner Agent (minimax-m2.5)', fill(m.plannerTurns, '[FILL]'), fill(m.plannerIn, '[FILL]'), fill(m.plannerOut, '[FILL]'), fill(m.plannerSpend, '[FILL]')],
    ['Builder Agent (minimax-m2.5)', fill(m.builderTurns, '[FILL]'), fill(m.builderIn, '[FILL]'), fill(m.builderOut, '[FILL]'), fill(m.builderSpend, '[FILL]')],
    ['Checker Agent (minimax-m2.5)', fill(m.checkerTurns, '[FILL]'), fill(m.checkerIn, '[FILL]'), fill(m.checkerOut, '[FILL]'), fill(m.checkerSpend, '[FILL]')],
    ['Tester Agent (deterministic)', fill(m.testerTurns, '[FILL]'), '0', '0', '$0.00'],
    ['Driver Agent (orchestrator)', fill(m.driverTurns, '[FILL]'), '0', '0', '$0.00'],
  ];

  const ey = 262;
  doc.setFillColor(...SURFACE);
  doc.rect(MX, ey, econColW.reduce((a, b) => a + b, 0), 32, 'F');
  let ex = MX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ACCENT);
  econHeaders.forEach((h, i) => {
    doc.text(h, ex + 12, ey + 20);
    ex += econColW[i];
  });
  econRows.forEach((row, r) => {
    const ry = ey + 32 + r * 36;
    doc.setDrawColor(...BORDER);
    doc.line(MX, ry, MX + econColW.reduce((a, b) => a + b, 0), ry);
    let rx = MX;
    row.forEach((cell, i) => {
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(...(cell.startsWith('[') ? AMBER : i === 0 ? TEXT : MUTED));
      doc.text(cell, rx + 12, ry + 23);
      rx += econColW[i];
    });
  });

  // ---------------- SLIDE 7: ROADMAP & LINKS ----------------
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 7, 'Next Steps');
  drawTitle(
    doc,
    'Current scope, fixes completed & roadmap',
    'Transparent engineering boundaries and submission links.'
  );

  const halfW = (W - MX * 2 - 24) / 2;
  drawCard(doc, MX, 166, halfW, 210);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...TEXT);
  doc.text('Cross-platform hardening done', MX + 22, 200);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(...MUTED);
  [
    '•  Added generic mandates/ matching Starfield Labs headings.',
    '•  Cross-platform kiro-cli lookup via PATH + Windows fallback.',
    '•  Cross-platform tester.py env (SYSTEMROOT only on Windows).',
    '•  Scrubbed live credentials into agent_config.example.yaml.',
  ].forEach((line, i) => {
    doc.text(line, MX + 22, 236 + i * 32, { maxWidth: halfW - 44 });
  });

  drawCard(doc, MX + halfW + 24, 166, halfW, 210);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...TEXT);
  doc.text('Known constraint & next upgrade', MX + halfW + 46, 200);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(...MUTED);
  [
    '•  Current Tester Agent caps code at 1 Python file (≤ 100 lines)',
    '   using 15 stdlib modules with no files, network, or threads.',
    '•  Next step: swap the single-file AST gate for a containerized',
    '   Docker runner (--network none) to clear stages 1–4.',
  ].forEach((line, i) => {
    doc.text(line, MX + halfW + 46, 236 + i * 32, { maxWidth: halfW - 44 });
  });

  drawCard(doc, MX, 400, W - MX * 2, 74);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  doc.text('GitHub Repository:', MX + 22, 428);
  doc.text('Demo Video (YouTube):', MX + 22, 454);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...(m.repoUrl.trim() ? ACCENT : AMBER));
  doc.text(fill(m.repoUrl, '[Add public GitHub repository URL]'), MX + 170, 428);
  doc.setTextColor(...(m.videoUrl.trim() ? ACCENT : AMBER));
  doc.text(fill(m.videoUrl, '[Add YouTube demo link (≤ 5 min)]'), MX + 170, 454);

  return doc;
}

export function downloadPresentationPdf(m: RunMetrics): void {
  const doc = createPresentationPdf(m);
  doc.save('dark-factory-presentation.pdf');
}

export function getPresentationPdfBlob(m: RunMetrics): Blob {
  const doc = createPresentationPdf(m);
  return doc.output('blob');
}
