#!/usr/bin/env node
'use strict';

// Claude Code hook — browser-testing guard.
//
//   PreToolUse  (Bash)  node .claude/hooks/playwright-guard.js pre
//   PostToolUse (Bash)  node .claude/hooks/playwright-guard.js post
//
// pre  → denies bare `playwright-cli` calls (must go through `.claude/bin/pw`, which
//        pins cwd to the workspace root, forces headed Chrome + root profile, and
//        merges the required query params into every navigation). Also denies
//        VS Code/extension browser mode and JS-driven navigation that would drop
//        the query params.
// post → after a pw/playwright-cli call, checks the reported "Page URL:" against the
//        remembered required params and warns the model when the app lost them.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const PW = path.join(ROOT, '.claude', 'bin', 'pw');
const PARAMS_FILE = path.join(ROOT, '.playwright-cli', 'required-params.json');

function readStdin() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function readParams() {
  try {
    return JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

function context(text) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text },
    }),
  );
  process.exit(0);
}

// `playwright-cli` only when it sits in COMMAND position: start of the command or right
// after a separator (&& || ; | ( `), optionally preceded by VAR=value assignments or
// npx/sudo. Paths like `.playwright-cli/…` and prose inside strings are ignored.
const CMD_POS = '(^|[;&|(`\\n])\\s*(?:[A-Za-z_][A-Za-z0-9_]*=\\S*\\s+)*(?:npx\\s+|sudo\\s+)?';
const BARE_CMD = new RegExp(CMD_POS + 'playwright-cli(?=\\s|$)');
const BARE_CMD_G = new RegExp(CMD_POS + 'playwright-cli(?=\\s|$)', 'g');
const BARE_ALLOWED = new RegExp(CMD_POS + 'playwright-cli\\s+(--help|-h|--version|install\\b)');
const PW_CMD = /(^|[\s;&|(`"'])(?:node\s+)?(\S*\/)?\.claude\/bin\/pw(?=\s|$)/;

function pre(input) {
  const cmd = String((input.tool_input && input.tool_input.command) || '');
  const usesBare = BARE_CMD.test(cmd);
  const usesPw = PW_CMD.test(cmd);
  if (!usesBare && !usesPw) return;

  if (usesBare && !BARE_ALLOWED.test(cmd)) {
    const suggested = cmd.replace(BARE_CMD_G, (m) => m.replace(/playwright-cli$/, PW));
    deny(
      'Không gọi playwright-cli trực tiếp. Dùng wrapper pw (tự cd về workspace root, headed Chrome + chrome-profile ở root, ' +
        'tự giữ query params trên mọi navigation). Chạy lại:\n' +
        suggested +
        '\nXem rule .claude/rules/shared/browser-testing.md.',
    );
  }

  if (/--extension\b/.test(cmd)) {
    deny('Không mở browser qua --extension (VS Code / browser extension). Dùng pw open (headed Chrome, chrome-profile ở workspace root).');
  }

  if (/(location\.href\s*=|location\.assign\s*\(|location\.replace\s*\(|history\.(pushState|replaceState)\s*\()/.test(cmd)) {
    deny(
      'Không điều hướng bằng JS (location.href/assign/replace, history.pushState) — sẽ làm mất query params đã nhớ của app. ' +
        'Dùng: pw goto <url> (pw tự append params đã lưu) hoặc click link trong UI.',
    );
  }
}

function post(input) {
  const cmd = String((input.tool_input && input.tool_input.command) || '');
  if (!BARE_CMD.test(cmd) && !PW_CMD.test(cmd)) return;

  const map = readParams();
  if (!Object.keys(map).length) return;

  const out = JSON.stringify(input.tool_response || '');
  const urls = [...out.matchAll(/Page URL:\s*(https?:\/\/[^\s"\\]+)/g)].map((m) => m[1]);
  if (!urls.length) return;

  const warnings = [];
  for (const raw of urls) {
    let url;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    const required = map[url.origin];
    if (!required) continue;
    const missing = Object.keys(required).filter((k) => !url.searchParams.has(k));
    if (!missing.length) continue;
    for (const k of missing) url.searchParams.set(k, required[k]);
    warnings.push(`URL hiện tại ${raw} đã MẤT query params: ${missing.join(', ')}. App sẽ mất auth/context. Điều hướng lại ngay: ${PW} goto '${url.toString()}'`);
  }
  if (warnings.length) context('⚠ browser-testing guard: ' + warnings.join('\n'));
}

const mode = process.argv[2];
const input = readStdin();
if (mode === 'pre') pre(input);
else if (mode === 'post') post(input);
process.exit(0);
