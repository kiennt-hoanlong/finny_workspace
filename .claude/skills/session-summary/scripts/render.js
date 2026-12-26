'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { renderHtml } = require('./lib/template');
const { sanitizeStamp, latestRunDir } = require('./lib/runs');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--root') args.root = argv[++i];
    else if (a === '--run') args.run = argv[++i];
    else if (a === '--stamp') args.stamp = argv[++i];
  }
  return args;
}

function fail(msg) { process.stderr.write(msg + '\n'); process.exit(1); }

function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = path.resolve(args.root || process.cwd());

  // Resolve which run to render: explicit --run, else the newest run folder.
  const runsRoot = path.join(root, '.session-summary', 'runs');
  const runDir = args.run ? path.resolve(args.run) : latestRunDir(runsRoot);
  if (!runDir) fail('No run found under ' + runsRoot + '. Chạy collect.js trước (Stage 1).');

  const dataPath = path.join(runDir, 'data.json');
  const analysisPath = path.join(runDir, 'analysis.json');

  if (!fs.existsSync(dataPath)) fail('Missing data.json in run: ' + dataPath);
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

  let analysis;
  if (fs.existsSync(analysisPath)) {
    analysis = JSON.parse(fs.readFileSync(analysisPath, 'utf8'));
  } else {
    analysis = { summary: '(chưa có phân tích LLM — chỉ liệt kê thay đổi thô)', items: [], reviewChecklist: [] };
  }

  if (args.stamp) data.generatedAt = args.stamp;

  const html = renderHtml(data, analysis);

  const stamp = sanitizeStamp(args.stamp || data.generatedAt || 'report');
  const out = args.out || path.join(root, 'docs', 'review', `${data.feature}-${stamp}.html`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  process.stdout.write('OK: wrote ' + out + '\n');
}

main();
