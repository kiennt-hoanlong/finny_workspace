#!/usr/bin/env node
/**
 * harness.js — Harness CLI (Windows-compatible, Node.js 22+)
 * Uses the built-in `node:sqlite` module; no npm dependencies needed.
 *
 * Usage (from workspace root):
 *   node .claude/harness/harness.js init
 *   node .claude/harness/harness.js migrate
 *   node .claude/harness/harness.js query matrix
 *   node .claude/harness/harness.js query stats
 *   node .claude/harness/harness.js query backlog [--open] [--closed]
 *   node .claude/harness/harness.js query friction
 *   node .claude/harness/harness.js query intakes
 *   node .claude/harness/harness.js query traces
 *   node .claude/harness/harness.js query decisions
 *   node .claude/harness/harness.js intake --type <type> --summary <text> --lane <lane>
 *   node .claude/harness/harness.js story add --id <id> --title <text> --lane <lane>
 *   node .claude/harness/harness.js story update --id <id> --status <status>
 *   node .claude/harness/harness.js decision add --id <id> --title <text>
 *   node .claude/harness/harness.js backlog add --title <text> --pain <text>
 *   node .claude/harness/harness.js backlog close --id <n> --outcome <text>
 *   node .claude/harness/harness.js trace --summary <text> --outcome <outcome> [options]
 *   node .claude/harness/harness.js score-trace [--id N]
 */

import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = resolve(process.cwd(), 'harness.db');
const SCHEMA_PATH = resolve(__dirname, 'schema', '001-init.sql');

// ── DB helpers ───────────────────────────────────────────────────────────────

function openDb() {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode=WAL');
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

function requireDb() {
  if (!existsSync(DB_PATH)) {
    console.error('Database not initialized. Run: node .claude/harness/harness.js init');
    process.exit(1);
  }
}

function toJsonField(val) {
  if (!val) return null;
  if (val.trim() === 'none') return JSON.stringify([]);
  return JSON.stringify(val.split(',').map(s => s.trim()));
}

// ── Commands ─────────────────────────────────────────────────────────────────

function cmdInit() {
  if (existsSync(DB_PATH)) {
    console.log(`Database already exists at ${DB_PATH}`);
    return;
  }
  if (!existsSync(SCHEMA_PATH)) {
    console.error(`Schema file not found: ${SCHEMA_PATH}`);
    process.exit(1);
  }
  const sql = readFileSync(SCHEMA_PATH, 'utf-8');
  const db = new DatabaseSync(DB_PATH);
  db.exec(sql);
  db.close();
  console.log(`Initialized harness.db at ${DB_PATH}`);
}

function cmdMigrate() {
  requireDb();
  const db = openDb();
  try {
    const row = db.prepare('SELECT MAX(version) AS v FROM schema_version').get();
    console.log(`Database is at schema version ${row.v}. No pending migrations.`);
  } catch {
    console.error('schema_version table missing — re-run init.');
  }
  db.close();
}

function cmdIntake(flags) {
  requireDb();
  const validTypes = new Set(['new_spec','spec_slice','change_request','new_initiative','maintenance','harness_improvement']);
  const validLanes = new Set(['tiny','normal','high_risk']);
  const type = flags['--type'];
  const summary = flags['--summary'];
  const lane = flags['--lane'];
  if (!type || !validTypes.has(type)) { console.error(`--type must be one of: ${[...validTypes].join(', ')}`); process.exit(1); }
  if (!summary) { console.error('--summary is required'); process.exit(1); }
  if (!lane || !validLanes.has(lane)) { console.error(`--lane must be one of: ${[...validLanes].join(', ')}`); process.exit(1); }
  const db = openDb();
  const stmt = db.prepare(
    'INSERT INTO intake (input_type, summary, risk_lane, risk_flags, affected_docs, story_id, notes) VALUES (?,?,?,?,?,?,?)'
  );
  const { lastInsertRowid } = stmt.run(
    type, summary, lane,
    flags['--flags'] ? JSON.stringify(flags['--flags'].split(',')) : null,
    flags['--docs'] ? JSON.stringify(flags['--docs'].split(',')) : null,
    flags['--story'] ?? null,
    flags['--notes'] ?? null,
  );
  db.close();
  console.log(`Intake recorded (id=${lastInsertRowid}): [${lane}] ${summary}`);
}

function cmdStory(subCmd, flags) {
  requireDb();
  const db = openDb();
  if (subCmd === 'add') {
    const validLanes = new Set(['tiny','normal','high_risk']);
    if (!flags['--id']) { console.error('--id required'); process.exit(1); }
    if (!flags['--title']) { console.error('--title required'); process.exit(1); }
    if (!validLanes.has(flags['--lane'])) { console.error(`--lane must be: ${[...validLanes].join(', ')}`); process.exit(1); }
    db.prepare('INSERT OR IGNORE INTO story (id, title, risk_lane, contract_doc, notes) VALUES (?,?,?,?,?)').run(
      flags['--id'], flags['--title'], flags['--lane'], flags['--doc'] ?? null, flags['--notes'] ?? null
    );
    console.log(`Story added: ${flags['--id']} — ${flags['--title']}`);
  } else if (subCmd === 'update') {
    if (!flags['--id']) { console.error('--id required'); process.exit(1); }
    const validStatuses = new Set(['planned','in_progress','implemented','changed','retired']);
    const sets = []; const params = [];
    if (flags['--status']) {
      if (!validStatuses.has(flags['--status'])) { console.error(`--status must be: ${[...validStatuses].join(', ')}`); process.exit(1); }
      sets.push('status=?'); params.push(flags['--status']);
    }
    if (flags['--unit'] !== undefined) { sets.push('unit_proof=?'); params.push(Number(flags['--unit'])); }
    if (flags['--integration'] !== undefined) { sets.push('integration_proof=?'); params.push(Number(flags['--integration'])); }
    if (flags['--e2e'] !== undefined) { sets.push('e2e_proof=?'); params.push(Number(flags['--e2e'])); }
    if (flags['--evidence']) { sets.push('evidence=?'); params.push(flags['--evidence']); }
    if (flags['--notes']) { sets.push('notes=?'); params.push(flags['--notes']); }
    if (!sets.length) { console.log('Nothing to update.'); db.close(); return; }
    params.push(flags['--id']);
    db.prepare(`UPDATE story SET ${sets.join(', ')} WHERE id=?`).run(...params);
    console.log(`Story updated: ${flags['--id']}`);
  } else {
    console.error(`Unknown story subcommand: ${subCmd}. Use: add | update`);
    process.exit(1);
  }
  db.close();
}

function cmdDecision(subCmd, flags) {
  requireDb();
  const db = openDb();
  if (subCmd === 'add') {
    if (!flags['--id'] || !flags['--title']) { console.error('--id and --title required'); process.exit(1); }
    db.prepare('INSERT OR IGNORE INTO decision (id, title, status, doc_path, notes) VALUES (?,?,?,?,?)').run(
      flags['--id'], flags['--title'], flags['--status'] ?? 'proposed', flags['--doc'] ?? null, flags['--notes'] ?? null
    );
    console.log(`Decision recorded: ${flags['--id']} — ${flags['--title']}`);
  }
  db.close();
}

function cmdBacklog(subCmd, flags) {
  requireDb();
  const db = openDb();
  if (subCmd === 'add') {
    if (!flags['--title']) { console.error('--title required'); process.exit(1); }
    db.prepare(
      'INSERT INTO backlog (title, discovered_while, current_pain, suggested_improvement, risk, predicted_impact, notes) VALUES (?,?,?,?,?,?,?)'
    ).run(
      flags['--title'], flags['--discovered'] ?? null, flags['--pain'] ?? null,
      flags['--improvement'] ?? null, flags['--risk'] ?? null,
      flags['--predicted'] ?? null, flags['--notes'] ?? null,
    );
    console.log(`Backlog item added: ${flags['--title']}`);
  } else if (subCmd === 'close') {
    if (!flags['--id']) { console.error('--id required'); process.exit(1); }
    db.prepare("UPDATE backlog SET status=?, actual_outcome=?, implemented_at=datetime('now') WHERE id=?").run(
      flags['--status'] ?? 'implemented', flags['--outcome'] ?? null, Number(flags['--id'])
    );
    console.log(`Backlog item ${flags['--id']} closed.`);
  } else {
    console.error(`Unknown backlog subcommand: ${subCmd}. Use: add | close`);
    process.exit(1);
  }
  db.close();
}

function cmdTrace(flags) {
  requireDb();
  const validOutcomes = new Set(['completed','blocked','partial','failed']);
  if (!flags['--summary']) { console.error('--summary required'); process.exit(1); }
  if (!validOutcomes.has(flags['--outcome'])) {
    console.error(`--outcome must be: ${[...validOutcomes].join(', ')}`); process.exit(1);
  }
  const db = openDb();
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO trace
      (task_summary, intake_id, story_id, agent, actions_taken, files_read,
       files_changed, decisions_made, errors, outcome, duration_seconds,
       token_estimate, harness_friction, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(
    flags['--summary'],
    flags['--intake'] ? Number(flags['--intake']) : null,
    flags['--story'] ?? null,
    flags['--agent'] ?? 'claude',
    toJsonField(flags['--actions']),
    toJsonField(flags['--read']),
    toJsonField(flags['--changed']),
    toJsonField(flags['--decisions']),
    toJsonField(flags['--errors']),
    flags['--outcome'],
    flags['--duration'] ? Number(flags['--duration']) : null,
    flags['--tokens'] ? Number(flags['--tokens']) : null,
    flags['--friction'] ?? null,
    flags['--notes'] ?? null,
  );
  db.close();
  console.log(`Trace recorded (id=${lastInsertRowid}): ${flags['--outcome']} — ${flags['--summary'].slice(0, 60)}`);
}

function scoreTraceRow(row) {
  const issues = [];
  let score = 1;
  if (!row.task_summary || row.task_summary.length < 10) issues.push('task_summary too short (need ≥10 chars)');
  if (!row.outcome) issues.push('outcome is missing');
  const stdFields = ['agent','actions_taken','files_read','files_changed'];
  const hasStd = stdFields.every(f => row[f]);
  const hasFrictionOrErrors = row.harness_friction || row.errors;
  if (hasStd && hasFrictionOrErrors) {
    score = 2;
    if (row.decisions_made) score = 3;
  } else {
    const missing = stdFields.filter(f => !row[f]);
    if (missing.length) issues.push(`Standard fields missing: ${missing.join(', ')}`);
    if (!hasFrictionOrErrors) issues.push('Neither harness_friction nor errors is filled (Standard requires one)');
  }
  return { score, issues };
}

function cmdScoreTrace(flags) {
  requireDb();
  const db = openDb();
  let rows;
  if (flags['--id']) {
    rows = db.prepare('SELECT * FROM trace WHERE id=?').all(Number(flags['--id']));
  } else {
    rows = db.prepare('SELECT * FROM trace ORDER BY id DESC LIMIT 1').all();
  }
  if (!rows.length) { console.log('No traces found.'); db.close(); return; }
  for (const row of rows) {
    const { score, issues } = scoreTraceRow(row);
    console.log(`\nTrace id=${row.id}: ${String(row.task_summary).slice(0, 60)}`);
    console.log(`  Outcome: ${row.outcome}`);
    console.log(`  Score:   ${score}/3`);
    if (issues.length) { console.log('  Issues:'); issues.forEach(i => console.log(`    - ${i}`)); }
    else console.log('  All checks passed.');
  }
  db.close();
}

function cmdQuery(subCmd, flags) {
  requireDb();
  const db = openDb();

  if (subCmd === 'matrix') {
    const rows = db.prepare('SELECT id, title, risk_lane, status, unit_proof, integration_proof, e2e_proof, platform_proof FROM story ORDER BY id').all();
    if (!rows.length) { console.log('No stories in matrix yet.'); db.close(); return; }
    console.log(`\n${'ID'.padEnd(12)} ${'Lane'.padEnd(10)} ${'Status'.padEnd(14)} ${'Unit'.padStart(5)} ${'Intg'.padStart(5)} ${'E2E'.padStart(5)} ${'Plat'.padStart(5)}  Title`);
    console.log('-'.repeat(90));
    for (const r of rows) {
      console.log(`${String(r.id).padEnd(12)} ${String(r.risk_lane).padEnd(10)} ${String(r.status).padEnd(14)} ${String(r.unit_proof).padStart(5)} ${String(r.integration_proof).padStart(5)} ${String(r.e2e_proof).padStart(5)} ${String(r.platform_proof).padStart(5)}  ${r.title}`);
    }

  } else if (subCmd === 'backlog') {
    let rows;
    if (flags['--open']) rows = db.prepare("SELECT * FROM backlog WHERE status IN ('proposed','accepted') ORDER BY id").all();
    else if (flags['--closed']) rows = db.prepare("SELECT * FROM backlog WHERE status IN ('implemented','rejected') ORDER BY id").all();
    else rows = db.prepare('SELECT * FROM backlog ORDER BY id').all();
    if (!rows.length) { console.log('No backlog items.'); db.close(); return; }
    for (const r of rows) {
      console.log(`\n[${r.id}] ${r.title} (${r.status})`);
      if (r.current_pain) console.log(`  Pain:      ${r.current_pain}`);
      if (r.predicted_impact) console.log(`  Predicted: ${r.predicted_impact}`);
      if (r.actual_outcome) console.log(`  Outcome:   ${r.actual_outcome}`);
    }

  } else if (subCmd === 'stats') {
    const s = db.prepare('SELECT COUNT(*) AS c FROM story').get();
    const i = db.prepare('SELECT COUNT(*) AS c FROM intake').get();
    const t = db.prepare('SELECT COUNT(*) AS c FROM trace').get();
    const b = db.prepare("SELECT COUNT(*) AS c FROM backlog WHERE status IN ('proposed','accepted')").get();
    const impl = db.prepare("SELECT COUNT(*) AS c FROM story WHERE status='implemented'").get();
    console.log(`\nHarness stats:`);
    console.log(`  Stories:      ${s.c} total, ${impl.c} implemented`);
    console.log(`  Intakes:      ${i.c}`);
    console.log(`  Traces:       ${t.c}`);
    console.log(`  Backlog open: ${b.c}`);

  } else if (subCmd === 'friction') {
    const rows = db.prepare(`
      SELECT t.id, t.task_summary, t.harness_friction, i.risk_lane
      FROM trace t LEFT JOIN intake i ON t.intake_id=i.id
      WHERE t.harness_friction IS NOT NULL AND t.harness_friction != ''
      ORDER BY t.id DESC LIMIT 20
    `).all();
    if (!rows.length) { console.log('No friction recorded yet.'); db.close(); return; }
    console.log('\nRecent friction:');
    for (const r of rows) {
      console.log(`\n  [${r.id}] (${r.risk_lane ?? '?'}) ${String(r.task_summary).slice(0, 50)}`);
      console.log(`    Friction: ${r.harness_friction}`);
    }

  } else if (subCmd === 'intakes') {
    const rows = db.prepare('SELECT * FROM intake ORDER BY id DESC LIMIT 20').all();
    if (!rows.length) { console.log('No intakes recorded.'); db.close(); return; }
    console.log(`\n${'ID'.padEnd(5)} ${'Lane'.padEnd(10)} ${'Type'.padEnd(22)} Summary`);
    console.log('-'.repeat(70));
    for (const r of rows) {
      console.log(`${String(r.id).padEnd(5)} ${String(r.risk_lane).padEnd(10)} ${String(r.input_type).padEnd(22)} ${String(r.summary).slice(0, 40)}`);
    }

  } else if (subCmd === 'traces') {
    const rows = db.prepare('SELECT id, task_summary, outcome, agent, created_at FROM trace ORDER BY id DESC LIMIT 20').all();
    if (!rows.length) { console.log('No traces recorded.'); db.close(); return; }
    console.log(`\n${'ID'.padEnd(5)} ${'Outcome'.padEnd(12)} ${'Agent'.padEnd(12)} Summary`);
    console.log('-'.repeat(70));
    for (const r of rows) {
      console.log(`${String(r.id).padEnd(5)} ${String(r.outcome ?? '?').padEnd(12)} ${String(r.agent ?? '?').padEnd(12)} ${String(r.task_summary).slice(0, 40)}`);
    }

  } else if (subCmd === 'decisions') {
    const rows = db.prepare('SELECT * FROM decision ORDER BY id').all();
    if (!rows.length) { console.log('No decisions recorded.'); db.close(); return; }
    for (const r of rows) {
      console.log(`\n[${r.id}] ${r.title} (${r.status})`);
      if (r.doc_path) console.log(`  Doc: ${r.doc_path}`);
    }

  } else {
    console.error(`Unknown query subcommand: ${subCmd}`);
    console.error('Available: matrix | backlog | stats | friction | intakes | traces | decisions');
    process.exit(1);
  }

  db.close();
}

// ── Arg parser ────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      flags[argv[i]] = argv[i + 1] ?? true;
      i++;
    } else {
      positional.push(argv[i]);
    }
  }
  return { positional, flags };
}

function printHelp() {
  console.log(`
harness.js — Harness CLI (Node.js 22+, no extra dependencies)

Commands:
  init                                Initialize harness.db
  migrate                             Check migration status
  query matrix                        Show story proof matrix
  query stats                         Summary counts
  query backlog [--open|--closed]     List backlog items
  query friction                      Recent friction records
  query intakes                       Recent intake records
  query traces                        Recent trace records
  query decisions                     All decisions

  intake --type <t> --summary <s> --lane <l>
  story add --id <id> --title <t> --lane <l>
  story update --id <id> [--status <s>] [--unit 0|1] [--integration 0|1] [--e2e 0|1]
  decision add --id <id> --title <t>
  backlog add --title <t> [--pain <p>]
  backlog close --id <n> [--outcome <o>]
  trace --summary <s> --outcome <o> [--agent <a>] [--story <id>] [--intake <n>]
        [--actions <csv>] [--read <csv>] [--changed <csv>]
        [--decisions <csv>] [--errors <csv>] [--friction <text>]
        [--duration <sec>] [--tokens <n>] [--notes <text>]
  score-trace [--id N]

Lanes:    tiny | normal | high_risk
Outcomes: completed | blocked | partial | failed
Types:    new_spec | spec_slice | change_request | new_initiative | maintenance | harness_improvement
`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

const { positional, flags } = parseArgs(process.argv.slice(2));
const [cmd, sub, sub2] = positional;

switch (cmd) {
  case 'init':    cmdInit(); break;
  case 'migrate': cmdMigrate(); break;
  case 'intake':  cmdIntake(flags); break;
  case 'story':   cmdStory(sub, flags); break;
  case 'decision': cmdDecision(sub, flags); break;
  case 'backlog': cmdBacklog(sub, flags); break;
  case 'trace':   cmdTrace(flags); break;
  case 'score-trace': cmdScoreTrace(flags); break;
  case 'query':   cmdQuery(sub, flags); break;
  case undefined:
  case '--help':
  case 'help':    printHelp(); break;
  default:
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
}
