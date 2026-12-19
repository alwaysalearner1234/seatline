import gitignore from '../submission/.gitignore?raw';
import agentConfigExample from '../submission/agent_config.example.yaml?raw';
import requirementsTxt from '../submission/requirements.txt?raw';
import readmeMd from '../submission/README.md?raw';
import factoryMd from '../submission/FACTORY.md?raw';
import checklistMd from '../submission/SUBMISSION_CHECKLIST.md?raw';
import plannerMandate from '../submission/mandates/planner.md?raw';
import builderMandate from '../submission/mandates/builder.md?raw';
import checkerMandate from '../submission/mandates/checker.md?raw';
import testerMandate from '../submission/mandates/tester.md?raw';
import runRoomPy from '../submission/run_room.py?raw';
import kiroSeatPy from '../submission/kiro_seat.py?raw';
import testerPy from '../submission/tester.py?raw';
import checkConnectionsPy from '../submission/check_connections.py?raw';
import seatsPy from '../submission/seats.py?raw';
import stage1RunMd from '../submission/stage-1/RUN.md?raw';

export type FileGroup = 'Docs & Config' | 'Mandates' | 'Factory Code' | 'Stage Template';

export interface PackFile {
  path: string;
  group: FileGroup;
  description: string;
  content: string;
  status: 'Ready' | 'Template';
}

export interface RunMetrics {
  title: string;
  summary: string;
  repoUrl: string;
  videoUrl: string;
  finalStage: string;
  totalRuns: string;
  wallTime: string;
  totalTokens: string;
  totalSpend: string;
  plannerTurns: string;
  plannerIn: string;
  plannerOut: string;
  plannerSpend: string;
  builderTurns: string;
  builderIn: string;
  builderOut: string;
  builderSpend: string;
  checkerTurns: string;
  checkerIn: string;
  checkerOut: string;
  checkerSpend: string;
  testerTurns: string;
  driverTurns: string;
  defectTag: string;
  defectRound: string;
  defectCatcher: string;
  defectSummary: string;
  defectFix: string;
  defectVerdict: string;
}

export const DEFAULT_RUN_METRICS: RunMetrics = {
  title: 'Autonomous Band Dark Factory with Kiro Seats & AST-Gated Test Loop',
  summary:
    'An autonomous multi-agent coding factory in Band running three Kiro ACP seats (Planner, Builder, Checker) plus a deterministic AST-gated Tester seat. From one tagged job, agents plan, build, execute isolated unittest suites, and fix bugs across up to 3 rounds with zero human steering.',
  repoUrl: 'https://github.com/alwaysalearner1234/seatline',
  videoUrl: 'https://youtu.be/Jq4Zo7I9sEs',
  finalStage: '',
  totalRuns: '',
  wallTime: '',
  totalTokens: '',
  totalSpend: '',
  plannerTurns: '',
  plannerIn: '',
  plannerOut: '',
  plannerSpend: '',
  builderTurns: '',
  builderIn: '',
  builderOut: '',
  builderSpend: '',
  checkerTurns: '',
  checkerIn: '',
  checkerOut: '',
  checkerSpend: '',
  testerTurns: '',
  driverTurns: '',
  defectTag: '',
  defectRound: '',
  defectCatcher: 'Tester Agent',
  defectSummary: '',
  defectFix: '',
  defectVerdict: 'Pass',
};

const fill = (val: string, fallback: string) => (val.trim() ? val.trim() : fallback);

export function renderFactoryMd(m: RunMetrics, hasRoomJson: boolean, hasUsageJson: boolean): string {
  let md = factoryMd;

  const replacements: Array<[string, string]> = [
    ['[FILL FROM YOUR RUN: e.g., stage-1]', fill(m.finalStage, '[FILL FROM YOUR RUN: e.g., stage-1]')],
    ['- **Total autonomous runs**: `[FILL FROM YOUR RUN]`', `- **Total autonomous runs**: \`${fill(m.totalRuns, '[FILL FROM YOUR RUN]')}\``],
    ['- **Total wall-clock time**: `[FILL FROM YOUR RUN]`', `- **Total wall-clock time**: \`${fill(m.wallTime, '[FILL FROM YOUR RUN]')}\``],
    ['- **Total tokens used**: `[FILL FROM YOUR RUN — see usage.json]`', `- **Total tokens used**: \`${fill(m.totalTokens, '[FILL FROM YOUR RUN — see usage.json]')}\``],
    ['- **Total spend (USD)**: `[FILL FROM YOUR RUN — see usage.json]`', `- **Total spend (USD)**: \`${fill(m.totalSpend, '[FILL FROM YOUR RUN — see usage.json]')}\``],
    [
      '- **Band room export**: `room.json` (`[ADD AFTER EXPORTING FROM BAND DESKTOP]`)',
      `- **Band room export**: \`room.json\` (${hasRoomJson ? 'attached' : '`[ADD AFTER EXPORTING FROM BAND DESKTOP]`'})`,
    ],
    [
      '- **Usage export**: `usage.json` (`[ADD AFTER RUNNING: python -m harness usage]`)',
      `- **Usage export**: \`usage.json\` (${hasUsageJson ? 'attached' : '`[ADD AFTER RUNNING: python -m harness usage]`'})`,
    ],
    [
      '| Planner Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |',
      `| Planner Agent | \`minimax-m2.5\` | ${fill(m.plannerTurns, '`[FILL]`')} | ${fill(m.plannerIn, '`[FILL]`')} | ${fill(m.plannerOut, '`[FILL]`')} | ${fill(m.plannerSpend, '`[FILL]`')} |`,
    ],
    [
      '| Builder Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |',
      `| Builder Agent | \`minimax-m2.5\` | ${fill(m.builderTurns, '`[FILL]`')} | ${fill(m.builderIn, '`[FILL]`')} | ${fill(m.builderOut, '`[FILL]`')} | ${fill(m.builderSpend, '`[FILL]`')} |`,
    ],
    [
      '| Checker Agent | `minimax-m2.5` | `[FILL]` | `[FILL]` | `[FILL]` | `[FILL]` |',
      `| Checker Agent | \`minimax-m2.5\` | ${fill(m.checkerTurns, '`[FILL]`')} | ${fill(m.checkerIn, '`[FILL]`')} | ${fill(m.checkerOut, '`[FILL]`')} | ${fill(m.checkerSpend, '`[FILL]`')} |`,
    ],
    [
      '| Tester Agent | none (rule-based) | `[FILL]` | 0 | 0 | $0.00 |',
      `| Tester Agent | none (rule-based) | ${fill(m.testerTurns, '`[FILL]`')} | 0 | 0 | $0.00 |`,
    ],
    [
      '| Driver Agent | none (orchestrator) | `[FILL]` | 0 | 0 | $0.00 |',
      `| Driver Agent | none (orchestrator) | ${fill(m.driverTurns, '`[FILL]`')} | 0 | 0 | $0.00 |`,
    ],
    [
      '| `[FILL]` | `[FILL]` | `[Tester / Checker]` | `[FILL verbatim test error or review finding]` | `[FILL change made by Builder Agent]` | `[Pass / Fail]` |',
      `| ${fill(m.defectTag, '`[FILL]`')} | ${fill(m.defectRound, '`[FILL]`')} | ${fill(m.defectCatcher, '`[Tester / Checker]`')} | ${fill(m.defectSummary, '`[FILL verbatim test error or review finding]`')} | ${fill(m.defectFix, '`[FILL change made by Builder Agent]`')} | ${fill(m.defectVerdict, '`[Pass / Fail]`')} |`,
    ],
  ];

  for (const [target, replacement] of replacements) {
    md = md.replace(target, replacement);
  }
  return md;
}

export function renderChecklistMd(m: RunMetrics): string {
  let md = checklistMd;
  if (m.title.trim()) {
    md = md.replace(
      'Autonomous Band Dark Factory with Kiro Seats & AST-Gated Test Loop',
      m.title.trim()
    );
    md = md.replace('*(66 / 80 characters)*', `*(${m.title.trim().length} / 80 characters)*`);
  }
  if (m.summary.trim()) {
    md = md.replace(
      'An autonomous multi-agent coding factory in Band running three Kiro ACP seats (Planner, Builder, Checker) plus a deterministic AST-gated Tester seat. From one tagged job, agents plan, build, execute isolated unittest suites, and fix bugs across up to 3 rounds with zero human steering.',
      m.summary.trim()
    );
    md = md.replace('*(279 / 280 characters)*', `*(${m.summary.trim().length} / 280 characters)*`);
  }
  if (m.repoUrl.trim()) {
    md = md.replace('https://github.com/<your-username>/<your-repo>.git', m.repoUrl.trim());
  }
  if (m.videoUrl.trim()) {
    md = md.replace(
      '## 4. Demo Video Script (YouTube, ≤ 5 minutes)',
      `## 4. Demo Video Script (YouTube, ≤ 5 minutes)\n\n- **Video Link**: ${m.videoUrl.trim()}`
    );
  }
  return md;
}

export function buildPackFiles(m: RunMetrics, hasRoomJson: boolean, hasUsageJson: boolean): PackFile[] {
  return [
    {
      path: 'README.md',
      group: 'Docs & Config',
      description: 'Setup, run instructions, environment variables, and harness verification commands.',
      content: readmeMd,
      status: 'Ready',
    },
    {
      path: 'FACTORY.md',
      group: 'Docs & Config',
      description: 'Architecture, seat roster, guardrails, cost accounting, and defects caught.',
      content: renderFactoryMd(m, hasRoomJson, hasUsageJson),
      status: m.finalStage.trim() && m.totalTokens.trim() && m.totalSpend.trim() ? 'Ready' : 'Template',
    },
    {
      path: 'SUBMISSION_CHECKLIST.md',
      group: 'Docs & Config',
      description: 'Form copy, pre-push security checks, demo video script, and PDF deck outline.',
      content: renderChecklistMd(m),
      status: 'Ready',
    },
    {
      path: 'agent_config.example.yaml',
      group: 'Docs & Config',
      description: 'Safe credential template with zero live API keys.',
      content: agentConfigExample,
      status: 'Ready',
    },
    {
      path: 'requirements.txt',
      group: 'Docs & Config',
      description: 'Pinned band-sdk and agent-client-protocol versions.',
      content: requirementsTxt,
      status: 'Ready',
    },
    {
      path: '.gitignore',
      group: 'Docs & Config',
      description: 'Excludes agent_config.yaml, .env, .venv/, and .band-workspaces/.',
      content: gitignore,
      status: 'Ready',
    },
    {
      path: 'mandates/planner.md',
      group: 'Mandates',
      description: 'Generic Planner Agent mandate matching Starfield Labs exact headings.',
      content: plannerMandate,
      status: 'Ready',
    },
    {
      path: 'mandates/builder.md',
      group: 'Mandates',
      description: 'Generic Builder Agent mandate matching Starfield Labs exact headings.',
      content: builderMandate,
      status: 'Ready',
    },
    {
      path: 'mandates/checker.md',
      group: 'Mandates',
      description: 'Generic Checker Agent mandate matching Starfield Labs exact headings.',
      content: checkerMandate,
      status: 'Ready',
    },
    {
      path: 'mandates/tester.md',
      group: 'Mandates',
      description: 'Deterministic Tester Agent mandate documenting the AST gate and runner.',
      content: testerMandate,
      status: 'Ready',
    },
    {
      path: 'run_room.py',
      group: 'Factory Code',
      description: 'Starts all seats, posts one tagged job, and exits on Pass or Fail.',
      content: runRoomPy,
      status: 'Ready',
    },
    {
      path: 'kiro_seat.py',
      group: 'Factory Code',
      description: 'Cross-platform Kiro ACP adapter with Band-only tool permission resolver.',
      content: kiroSeatPy,
      status: 'Ready',
    },
    {
      path: 'tester.py',
      group: 'Factory Code',
      description: 'Cross-platform AST safety gate and isolated unittest runner.',
      content: testerPy,
      status: 'Ready',
    },
    {
      path: 'check_connections.py',
      group: 'Factory Code',
      description: 'Checks Band credentials for each agent without posting to the room.',
      content: checkConnectionsPy,
      status: 'Ready',
    },
    {
      path: 'seats.py',
      group: 'Factory Code',
      description: 'Non-AI scripted smoke-test seat rules.',
      content: seatsPy,
      status: 'Ready',
    },
    {
      path: 'stage-1/RUN.md',
      group: 'Stage Template',
      description: 'Template to replace with your real factory stage output and offline Dockerfile.',
      content: stage1RunMd,
      status: 'Template',
    },
  ];
}
