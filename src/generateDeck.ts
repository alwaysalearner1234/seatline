import { jsPDF } from 'jspdf';
import type { RunMetrics } from './submissionFiles';

const BG: [number, number, number] = [9, 13, 22];
const SURFACE: [number, number, number] = [16, 23, 38];
const SURFACE_ALT: [number, number, number] = [21, 30, 48];
const BORDER: [number, number, number] = [34, 48, 72];
const TEXT: [number, number, number] = [244, 247, 251];
const MUTED: [number, number, number] = [152, 168, 192];
const DIM: [number, number, number] = [108, 125, 150];
const ACCENT: [number, number, number] = [56, 189, 248];
const GREEN: [number, number, number] = [52, 211, 153];
const AMBER: [number, number, number] = [251, 191, 36];

const DEFAULT_REPO = 'https://github.com/alwaysalearner1234/seatline';
const DEFAULT_VIDEO = 'https://youtu.be/Jq4Zo7I9sEs';

// 16:9 widescreen slide in points (960 x 540 pt)
const W = 960;
const H = 540;
const MX = 52;
const CW = W - MX * 2;

const fill = (v: string | undefined, fallback: string) => (v && v.trim() ? v.trim() : fallback);

function paintSlideBase(doc: jsPDF, pageNum: number, sectionLabel: string) {
  doc.setFillColor(...BG);
  doc.rect(0, 0, W, H, 'F');

  // Subtle top accent bar (thin, crisp)
  doc.setFillColor(...ACCENT);
  doc.rect(0, 0, W, 3, 'F');

  // Header metadata
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.line(MX, 44, W - MX, 44);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT);
  doc.text('seatline', MX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...DIM);
  doc.text('  ·  Dark Factory Hackathon  ·  Starfield Labs & Band', MX + 38, 30);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ACCENT);
  doc.text(sectionLabel, W - MX, 30, { align: 'right' });

  // Footer
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.line(MX, H - 36, W - MX, H - 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...DIM);
  doc.text('github.com/alwaysalearner1234/seatline   ·   youtu.be/Jq4Zo7I9sEs', MX, H - 19);
  doc.text(`${pageNum} / 7`, W - MX, H - 19, { align: 'right' });
}

function drawCard(doc: jsPDF, x: number, y: number, w: number, h: number, alt = false) {
  doc.setFillColor(...(alt ? SURFACE_ALT : SURFACE));
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.9);
  doc.roundedRect(x, y, w, h, 8, 8, 'FD');
}

function drawHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(25);
  doc.setTextColor(...TEXT);
  doc.text(title, MX, 86);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(...MUTED);
  doc.text(subtitle, MX, 110, { maxWidth: CW });
}

function drawArrow(doc: jsPDF, x1: number, y1: number, x2: number, y2: number, color: [number, number, number]) {
  doc.setDrawColor(...color);
  doc.setLineWidth(1.6);
  doc.line(x1, y1, x2, y2);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = 6.5;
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
  const repoUrl = fill(m.repoUrl, DEFAULT_REPO);
  const videoUrl = fill(m.videoUrl, DEFAULT_VIDEO);
  const projectTitle = fill(m.title, 'Autonomous Band Dark Factory with Kiro Seats & AST-Gated Test Loop');
  const projectSummary = fill(
    m.summary,
    'An autonomous multi-agent coding factory in Band running three Kiro ACP seats (Planner, Builder, Checker) plus a deterministic AST-gated Tester seat. From one tagged job, agents plan, build, execute isolated unittest suites, and fix bugs across up to 3 rounds with zero human steering.'
  );

  // ==================== SLIDE 1: COVER ====================
  paintSlideBase(doc, 1, '01  Overview');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ACCENT);
  doc.text('SEATLINE  ·  STARFIELD LABS DARK FACTORY HACKATHON', MX, 126);

  doc.setFontSize(34);
  doc.setTextColor(...TEXT);
  const titleLines = doc.splitTextToSize(projectTitle, CW - 40);
  doc.text(titleLines, MX, 174);

  const subY = 174 + titleLines.length * 40 + 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13.5);
  doc.setTextColor(...MUTED);
  doc.text(projectSummary, MX, subY, { maxWidth: 740, lineHeightFactor: 1.45 });

  // Links row
  const linksY = 326;
  const linkW = (CW - 18) / 2;
  drawCard(doc, MX, linksY, linkW, 56, true);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DIM);
  doc.text('PUBLIC GITHUB REPOSITORY', MX + 18, linksY + 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...ACCENT);
  doc.textWithLink(repoUrl, MX + 18, linksY + 41, { url: repoUrl });

  drawCard(doc, MX + linkW + 18, linksY, linkW, 56, true);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DIM);
  doc.text('DEMO VIDEO (YOUTUBE)', MX + linkW + 36, linksY + 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...ACCENT);
  doc.textWithLink(videoUrl, MX + linkW + 36, linksY + 41, { url: videoUrl });

  // Bottom metadata strip
  const metaY = 404;
  const metaW = (CW - 36) / 3;
  const metas = [
    ['Runtime & SDK', 'Band Desktop · band-sdk 9.1.0 · ACP v3', TEXT],
    ['Coding Model', 'minimax-m2.5 (3 Kiro seats)', TEXT],
    ['Target Mode', fill(m.finalStage, '5 seats · --kiro · max 3 rounds'), GREEN],
  ] as const;
  metas.forEach(([label, value, col], i) => {
    const x = MX + i * (metaW + 18);
    drawCard(doc, x, metaY, metaW, 66);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...DIM);
    doc.text(label, x + 16, metaY + 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...col);
    doc.text(value, x + 16, metaY + 47);
  });

  // ==================== SLIDE 2: ARCHITECTURE ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 2, '02  Architecture');
  drawHeader(
    doc,
    'Five-seat autonomous handoff pipeline',
    'One tagged dispatch triggers Planner, Builder, Tester, and Checker via Band @mentions with zero human steering.'
  );

  const nodeW = 148;
  const nodeH = 122;
  const gap = (CW - nodeW * 5) / 4;
  const nodeY = 176;
  const nodes = [
    { step: '01', name: 'Driver', role: 'Orchestrator', sub: 'Posts 1 tagged job;\nexits 0 / 1 on verdict', color: MUTED },
    { step: '02', name: 'Planner', role: 'Kiro · minimax-m2.5', sub: '2–5 numbered,\ntestable build steps', color: ACCENT },
    { step: '03', name: 'Builder', role: 'Kiro · minimax-m2.5', sub: 'Complete Python +\nunittest suite block', color: ACCENT },
    { step: '04', name: 'Tester', role: 'Deterministic Python', sub: 'AST safety gate +\nisolated unittest run', color: GREEN },
    { step: '05', name: 'Checker', role: 'Kiro · minimax-m2.5', sub: 'Audits plan coverage;\nPass / Fix / Fail', color: ACCENT },
  ];

  const xs = nodes.map((_, i) => MX + i * (nodeW + gap));
  nodes.forEach((n, i) => {
    const x = xs[i];
    drawCard(doc, x, nodeY, nodeW, nodeH);

    // Top thin role bar
    doc.setFillColor(...n.color);
    doc.rect(x + 14, nodeY + 14, 28, 3, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...DIM);
    doc.text(n.step, x + nodeW - 14, nodeY + 19, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...TEXT);
    doc.text(n.name, x + 14, nodeY + 46);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...n.color);
    doc.text(n.role, x + 14, nodeY + 66);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text(n.sub, x + 14, nodeY + 89, { lineHeightFactor: 1.35 });

    if (i < nodes.length - 1) {
      drawArrow(doc, x + nodeW + 3, nodeY + nodeH / 2, xs[i + 1] - 3, nodeY + nodeH / 2, ACCENT);
    }
  });

  // Fix loop (Checker -> Builder)
  const fixY = nodeY + nodeH + 46;
  doc.setDrawColor(...AMBER);
  doc.setLineWidth(1.6);
  doc.line(xs[4] + nodeW / 2, nodeY + nodeH + 2, xs[4] + nodeW / 2, fixY);
  doc.line(xs[4] + nodeW / 2, fixY, xs[2] + nodeW / 2, fixY);
  drawArrow(doc, xs[2] + nodeW / 2, fixY, xs[2] + nodeW / 2, nodeY + nodeH + 4, AMBER);

  doc.setFillColor(...BG);
  doc.rect((xs[2] + xs[4] + nodeW) / 2 - 125, fixY - 11, 250, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...AMBER);
  doc.text('Fix loop  ·  rounds 1 & 2 only (full file resend)', (xs[2] + xs[4] + nodeW) / 2, fixY + 4, {
    align: 'center',
  });

  // Pass / Fail return path (Checker -> Driver)
  const closeY = fixY + 56;
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(1.6);
  doc.line(xs[4] + nodeW - 24, nodeY + nodeH + 2, xs[4] + nodeW - 24, closeY);
  doc.line(xs[4] + nodeW - 24, closeY, xs[0] + nodeW / 2, closeY);
  drawArrow(doc, xs[0] + nodeW / 2, closeY, xs[0] + nodeW / 2, nodeY + nodeH + 4, GREEN);

  doc.setFillColor(...BG);
  doc.rect(W / 2 - 195, closeY - 11, 390, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...GREEN);
  doc.text('Pass or Fail (after round 3)  ·  Planner stays quiet, Driver exits 0 / 1', W / 2, closeY + 4, {
    align: 'center',
  });

  // Quiet bottom caption bar
  drawCard(doc, MX, 442, CW, 40, true);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(
    'Entry command:   python run_room.py --kiro --job "<task>"   ·   Omitting --kiro runs fixed non-AI smoke tests in seats.py.',
    MX + 18,
    466
  );

  // ==================== SLIDE 3: MANDATES & ROSTER ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 3, '03  Mandates');
  drawHeader(
    doc,
    'Seat roster & generic hackathon mandates',
    'No task-specific hints or endpoints. Every file in mandates/ declares Harness, Model, and the four required Starfield Labs headings.'
  );

  const colW = [148, 228, 128, 244, 108];
  const headers = ['Seat', 'Harness', 'Model', 'Core Mandate', 'Source'];
  const rows = [
    ['Planner Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Decomposes jobs into 2–5 testable steps', 'planner.md'],
    ['Builder Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Ships full Python + unittest builds per round', 'builder.md'],
    ['Tester Agent', 'band-sdk LangGraphAdapter', 'rule-based', 'AST allowlist check + isolated unittest run', 'tester.md'],
    ['Checker Agent', 'kiro-cli acp (v3, untrusted)', 'minimax-m2.5', 'Audits plan + test output; Pass / Fix / Fail', 'checker.md'],
    ['Driver Agent', 'band-sdk LangGraphAdapter', 'orchestrator', 'Posts tagged job; waits for matching verdict', 'run_room.py'],
  ];

  const tY = 148;
  drawCard(doc, MX, tY, CW, 248);
  doc.setFillColor(...SURFACE_ALT);
  doc.rect(MX + 1, tY + 1, CW - 2, 34, 'F');

  let cx = MX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...ACCENT);
  headers.forEach((h, i) => {
    doc.text(h, cx + 14, tY + 22);
    cx += colW[i];
  });

  rows.forEach((row, r) => {
    const ry = tY + 35 + r * 42;
    doc.setDrawColor(...BORDER);
    doc.line(MX, ry, W - MX, ry);
    let rx = MX;
    row.forEach((cell, i) => {
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(...(i === 0 ? TEXT : i === 4 ? ACCENT : MUTED));
      doc.text(cell, rx + 14, ry + 26);
      rx += colW[i];
    });
  });

  // Mandate schema strip
  const sY = 418;
  const sW = (CW - 36) / 4;
  const schema = [
    ['## Owns', 'Exact scope & duties of each seat'],
    ['## Picks up work', 'Trigger source & @mention filter'],
    ['## Passes work on', 'Output format & handoff target'],
    ['## Says no when', 'Refusals, limits & stop conditions'],
  ];
  schema.forEach(([heading, desc], i) => {
    const sx = MX + i * (sW + 12);
    drawCard(doc, sx, sY, sW, 60, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...GREEN);
    doc.text(heading, sx + 14, sY + 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text(desc, sx + 14, sY + 44);
  });

  // ==================== SLIDE 4: GUARDRAILS ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 4, '04  Guardrails');
  drawHeader(
    doc,
    'Zero-trust permissions & deterministic verification',
    'Models cannot self-certify tests, inspect local files, or execute arbitrary shell commands.'
  );

  const guards = [
    {
      num: '01',
      title: 'Fail-closed Band-only permissions',
      body: 'Every Kiro seat starts with --workspace-trust=untrusted. The band_tools_only callback approves only Band MCP tools (allow_once) and refuses shell commands, file reads, file writes, and non-Band MCP calls.',
      tag: 'kiro_seat.py  ·  band_tools_only()',
    },
    {
      num: '02',
      title: 'Run-tag isolation & deduplication',
      body: 'Every job receives a random 6-character hex tag (uuid4().hex[:6]). Tester Agent and Driver Agent ignore prior room history and duplicate (tag, round) pairs so stale verdicts can never end a new run.',
      tag: 'run_room.py  ·  tester.py',
    },
    {
      num: '03',
      title: 'AST safety gate + isolated test runner',
      body: 'Before execution, Tester Agent blocks disallowed imports, dangerous builtins (open/exec/eval/getattr/__import__), and OS escape attributes. Passing code runs via python -I -X utf8 with a 60s timeout.',
      tag: '15 stdlib modules  ·  Ran 0 tests -> FAILED',
    },
    {
      num: '04',
      title: 'Bounded retries & fresh sessions',
      body: 'Checker Agent may request at most two Fix rounds before closing the stage with Fail at round 3. Workspace folders are SHA-256 hashed from seat instructions so mandate updates never resume stale sessions.',
      tag: 'Max 3 rounds  ·  SHA-256 workspace key',
    },
  ];

  const gw = (CW - 22) / 2;
  const gh = 152;
  guards.forEach((g, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const gx = MX + col * (gw + 22);
    const gy = 152 + row * (gh + 20);
    drawCard(doc, gx, gy, gw, gh);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...ACCENT);
    doc.text(g.num, gx + 20, gy + 30);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...TEXT);
    doc.text(g.title, gx + 44, gy + 30);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.8);
    doc.setTextColor(...MUTED);
    doc.text(g.body, gx + 20, gy + 58, { maxWidth: gw - 40, lineHeightFactor: 1.45 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...GREEN);
    doc.text(g.tag, gx + 20, gy + gh - 18);
  });

  // ==================== SLIDE 5: VERIFICATION & DEFECTS ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 5, '05  Verification');
  drawHeader(
    doc,
    'How Tester & Checker catch bad code autonomously',
    'Every build passes deterministic validation before Checker decides to request a fix or close the stage.'
  );

  // Top 3 outcome cards
  const oW = (CW - 32) / 3;
  const outcomes = [
    { label: 'PASSED', color: GREEN, desc: 'Exit code 0 with ≥ 1 real test run. Checker still verifies every plan step and mock call.' },
    { label: 'FAILED', color: AMBER, desc: 'Assertion error, runtime exception, or "Ran 0 tests". Checker sends targeted Fix list (rounds 1–2).' },
    { label: 'NOT RUN', color: ACCENT, desc: 'Missing ```python block, AST violation, or 60s timeout. Returns exact block reason to Checker.' },
  ];
  outcomes.forEach((o, i) => {
    const ox = MX + i * (oW + 16);
    drawCard(doc, ox, 146, oW, 100);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...o.color);
    doc.text(o.label, ox + 18, 174);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);
    doc.text(o.desc, ox + 18, 196, { maxWidth: oW - 36, lineHeightFactor: 1.4 });
  });

  // Bottom run-log capture card (uses real defect if entered, otherwise clearly labeled example)
  const hasDefect = Boolean(m.defectSummary.trim() || m.defectTag.trim());
  drawCard(doc, MX, 270, CW, 206, true);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...TEXT);
  doc.text(
    hasDefect
      ? 'Recorded autonomous defect catch (from room.json)'
      : 'Example fix loop (illustrative — replace with your room.json excerpt)',
    MX + 22,
    302
  );
  doc.setDrawColor(...BORDER);
  doc.line(MX + 22, 316, W - MX - 22, 316);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...(hasDefect ? ACCENT : AMBER));
  doc.text(
    hasDefect ? `Run tag: ${fill(m.defectTag, '—')}` : 'Run tag: example (e.g. a1b2c3)',
    MX + 22,
    342
  );
  doc.text(
    hasDefect ? `Round: ${fill(m.defectRound, '—')}` : 'Round: 1 -> 2',
    MX + 240,
    342
  );
  doc.text(
    hasDefect ? `Caught by: ${fill(m.defectCatcher, 'Tester Agent')}` : 'Caught by: Tester Agent (AST gate)',
    MX + 420,
    342
  );
  doc.text(
    hasDefect ? `Final verdict: ${fill(m.defectVerdict, 'Pass')}` : 'Final verdict: Pass (round 2)',
    MX + 690,
    342
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...TEXT);
  doc.text('Failure / finding:', MX + 22, 374);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED);
  doc.text(
    hasDefect
      ? fill(m.defectSummary, '—')
      : 'NOT RUN — AST gate blocked disallowed import or missing test coverage (e.g. "imports os" outside the 15-module stdlib allowlist, or "Ran 0 tests" overridden to FAILED).',
    MX + 22,
    394,
    { maxWidth: CW - 44, lineHeightFactor: 1.35 }
  );

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...TEXT);
  doc.text('Resolution in next round:', MX + 22, 434);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED);
  doc.text(
    hasDefect
      ? fill(m.defectFix, '—')
      : 'Checker sends a concrete Fix list to Builder Agent. Builder resends the full self-contained file using allowed stdlib modules and unittest.TestCase assertions; Tester re-runs and reports PASSED.',
    MX + 22,
    454,
    { maxWidth: CW - 44, lineHeightFactor: 1.35 }
  );

  // ==================== SLIDE 6: ECONOMICS & USAGE ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 6, '06  Usage & Cost');
  const hasRealUsage = Boolean(
    m.totalTokens.trim() || m.totalSpend.trim() || m.totalRuns.trim() || m.wallTime.trim()
  );
  drawHeader(
    doc,
    'Cost profile & token accounting',
    hasRealUsage
      ? 'Measured totals from your real run. Deterministic Tester and Driver seats consume zero LLM tokens.'
      : 'Estimated single-run envelope (2-round pass) — replace with measured figures from python -m harness usage.'
  );

  const kw = (CW - 48) / 4;
  const kpis = [
    ['Total Runs', fill(m.totalRuns, '1 run (est.)')],
    ['Wall-Clock Time', fill(m.wallTime, '~2–5 min (est.)')],
    ['Total Tokens', fill(m.totalTokens, '~15.2k (est.)')],
    ['Total Spend (USD)', fill(m.totalSpend, '~$0.01–0.05 (est.)')],
  ];
  kpis.forEach(([label, val], i) => {
    const x = MX + i * (kw + 16);
    drawCard(doc, x, 148, kw, 72);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...DIM);
    doc.text(label, x + 16, 173);
    const isEst = val.includes('(est.)');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isEst ? 15 : 19);
    doc.setTextColor(...(isEst ? AMBER : TEXT));
    doc.text(val, x + 16, 202);
  });

  const econColW = [268, 130, 154, 154, 150];
  const econHeaders = ['Seat', 'Turns', 'Input Tokens', 'Output Tokens', 'Spend (USD)'];
  const econRows = [
    ['Planner Agent  (minimax-m2.5)', fill(m.plannerTurns, '~1'), fill(m.plannerIn, '~1,800'), fill(m.plannerOut, '~400'), fill(m.plannerSpend, 'est.')],
    ['Builder Agent  (minimax-m2.5)', fill(m.builderTurns, '~2'), fill(m.builderIn, '~4,500'), fill(m.builderOut, '~2,200'), fill(m.builderSpend, 'est.')],
    ['Checker Agent  (minimax-m2.5)', fill(m.checkerTurns, '~2'), fill(m.checkerIn, '~5,500'), fill(m.checkerOut, '~800'), fill(m.checkerSpend, 'est.')],
    ['Tester Agent  (deterministic)', fill(m.testerTurns, '~2'), '0', '0', '$0.00'],
    ['Driver Agent  (orchestrator)', fill(m.driverTurns, '1'), '0', '0', '$0.00'],
  ];

  const ey = 242;
  drawCard(doc, MX, ey, CW, 210);
  doc.setFillColor(...SURFACE_ALT);
  doc.rect(MX + 1, ey + 1, CW - 2, 32, 'F');
  let ex = MX;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...ACCENT);
  econHeaders.forEach((h, i) => {
    doc.text(h, ex + 14, ey + 21);
    ex += econColW[i];
  });
  econRows.forEach((row, r) => {
    const ry = ey + 33 + r * 35;
    doc.setDrawColor(...BORDER);
    doc.line(MX, ry, W - MX, ry);
    let rx = MX;
    row.forEach((cell, i) => {
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setFontSize(10.5);
      const col =
        i === 0
          ? TEXT
          : cell === '$0.00' || cell === '0'
            ? GREEN
            : cell.startsWith('~') || cell === 'est.'
              ? AMBER
              : MUTED;
      doc.setTextColor(...col);
      doc.text(cell, rx + 14, ry + 22);
      rx += econColW[i];
    });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DIM);
  doc.text(
    hasRealUsage
      ? 'Verified from usage.json (python -m harness usage)   ·   Isolated check: python -m harness check --mode isolated'
      : 'Note: Values prefixed with "~" or "est." are rough planning estimates — overwrite with python -m harness usage before final judging.',
    MX,
    478
  );

  // ==================== SLIDE 7: LINKS, HARDENING & ROADMAP ====================
  doc.addPage([W, H], 'landscape');
  paintSlideBase(doc, 7, '07  Roadmap');
  drawHeader(
    doc,
    'Hardening completed, scope limits & links',
    'Cross-platform, credential-safe, and ready to scale from single-file checks to containerized multi-file stages.'
  );

  const halfW = (CW - 22) / 2;
  drawCard(doc, MX, 152, halfW, 206);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...GREEN);
  doc.text('Completed for submission', MX + 22, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  [
    '•  Generic mandates/ matching Starfield Labs headings.',
    '•  Cross-platform kiro-cli lookup (env, PATH, Windows).',
    '•  Cross-platform tester.py minimal subprocess env.',
    '•  Credentials scrubbed to agent_config.example.yaml.',
    '•  Root & submission README, FACTORY.md, and checklist.',
  ].forEach((line, i) => {
    doc.text(line, MX + 22, 214 + i * 27, { maxWidth: halfW - 44 });
  });

  drawCard(doc, MX + halfW + 22, 152, halfW, 206);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...ACCENT);
  doc.text('Current limit & next upgrade', MX + halfW + 44, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  [
    '•  Current cap: 1 Python file (≤ 100 lines), 15 stdlib',
    '   modules, no filesystem, network, or threads.',
    '•  Next: swap single-file AST runner for a Docker',
    '   executor (--network none) for stages 1–4.',
    '•  Add automated cost/token parsing into FACTORY.md.',
  ].forEach((line, i) => {
    doc.text(line, MX + halfW + 44, 214 + i * 27, { maxWidth: halfW - 44 });
  });

  // Final links banner
  drawCard(doc, MX, 386, CW, 90, true);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...DIM);
  doc.text('GITHUB REPOSITORY', MX + 24, 416);
  doc.text('DEMO VIDEO (YOUTUBE)', MX + 24, 452);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...ACCENT);
  doc.textWithLink(repoUrl, MX + 190, 416, { url: repoUrl });
  doc.textWithLink(videoUrl, MX + 190, 452, { url: videoUrl });

  return doc;
}

export function downloadPresentationPdf(m: RunMetrics): void {
  const doc = createPresentationPdf(m);
  doc.save('seatline-presentation.pdf');
}

export function getPresentationPdfBlob(m: RunMetrics): Blob {
  const doc = createPresentationPdf(m);
  return doc.output('blob');
}
