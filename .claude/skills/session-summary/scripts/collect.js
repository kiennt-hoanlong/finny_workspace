'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { discoverRepos } = require('./lib/repos');
const { currentBranch } = require('./lib/git');
const { resolveBaseline, resolveBranchBase } = require('./lib/baseline');
const { collectRepoChanges, collectUnpushedCommits } = require('./lib/changes');
const { grepReferences } = require('./lib/references');
const { deriveFeatureName } = require('./lib/feature');
const { runDirName } = require('./lib/runs');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--feature') args.feature = argv[++i];
    else if (a === '--base') args.base = argv[++i];
    else if (a === '--repos') args.repos = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--root') args.root = argv[++i];
    else if (a === '--stamp') args.stamp = argv[++i];
    else if (a === '--unpushed-only') args.unpushedOnly = true;
    else if (a === '--include-pushed') args.includePushed = true; // legacy alias — now the default
  }
  return args;
}

function fail(msg, code = 1) {
  process.stderr.write(msg + '\n');
  process.exit(code);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const workspaceRoot = path.resolve(args.root || process.cwd());

  const rootBranch = currentBranch(workspaceRoot);
  const feature = args.feature || deriveFeatureName(rootBranch);
  if (!feature) {
    fail('NEED_FEATURE: cannot derive feature name from root branch (' +
      (rootBranch || 'unknown') + '). Re-run with --feature <name>.', 2);
  }

  const allRepos = discoverRepos(workspaceRoot);
  // sub-repo directory names → used to attribute reference paths to the right repo
  const subRepoNames = new Set(allRepos.filter((r) => r.path !== '.').map((r) => r.name));
  let repos = allRepos;
  if (args.repos) repos = repos.filter((r) => args.repos.includes(r.name));

  const stamp = args.stamp || new Date().toISOString();
  const out = { generatedAt: stamp, workspaceRoot: workspaceRoot.replace(/\\/g, '/'), feature, repos: [] };

  for (const repo of repos) {
    const cwd = path.join(workspaceRoot, repo.path);
    const branch = currentBranch(cwd);
    // Default baseline = fork point of the current branch from the default branch
    // (merge-base HEAD <origin/HEAD>), i.e. the code BEFORE the feature was started.
    // That captures every commit of the feature (pushed or not) + working changes.
    // `--unpushed-only` restores the old "only what is not pushed yet" behaviour.
    let resolved;
    if (args.base) {
      resolved = { baseline: args.base, baselineKind: 'explicit' };
    } else if (args.unpushedOnly) {
      resolved = resolveBaseline(cwd, branch);
    } else {
      resolved = resolveBranchBase(cwd);
      if (resolved.baselineKind === 'none') resolved = resolveBaseline(cwd, branch);
    }

    const files = collectRepoChanges(cwd, resolved.baseline);
    if (!files.length) continue;

    const commits = collectUnpushedCommits(cwd, resolved.baseline);
    out.repos.push({
      name: repo.name,
      path: repo.path,
      branch: branch || '(unknown)',
      baseline: resolved.baseline,
      baselineKind: resolved.baselineKind,
      unpushedCommits: commits,
      files,
    });
  }

  if (!out.repos.length) {
    process.stdout.write('NO_CHANGES: no session changes found across the workspace.\n');
    process.exit(3);
  }

  for (const repo of out.repos) {
    for (const file of repo.files) {
      if (!file.symbols.length) continue;
      const selfPath = `${repo.path === '.' ? '' : repo.path + '/'}${file.path}`.replace(/^\//, '');
      const refs = grepReferences(workspaceRoot, file.symbols).filter((r) => r.file !== selfPath);
      file.references = refs.map((r) => {
        const firstSeg = r.file.split('/')[0];
        return {
          repo: subRepoNames.has(firstSeg) ? firstSeg : '(root)',
          path: r.file,
          line: r.line,
          match: r.match,
        };
      });
    }
  }

  // Per-run folder under .session-summary/runs/ — keeps a log history and
  // prevents a stale analysis.json from being paired with a newer data.json.
  const runDir = path.join(workspaceRoot, '.session-summary', 'runs', runDirName(feature, stamp));
  fs.mkdirSync(runDir, { recursive: true });
  const dataPath = path.join(runDir, 'data.json');
  fs.writeFileSync(dataPath, JSON.stringify(out, null, 2));
  process.stdout.write('RUN_DIR: ' + runDir + '\n');
  process.stdout.write('OK: wrote ' + dataPath + '\n');
}

main();
