#!/usr/bin/env node
// Builds the question sheet: node build.mjs <data.json> <out.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [dataPath, outPath] = process.argv.slice(2);
if (!dataPath || !outPath) {
  process.stderr.write('Usage: node build.mjs <data.json> <out.html>\n');
  process.exit(2);
}

const data = JSON.parse(readFileSync(dataPath, 'utf8'));
const errors = [];
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isTextList = (v) => Array.isArray(v) && v.length > 0 && v.every(isText);

for (const key of ['eyebrow', 'title', 'shortTitle', 'lead', 'responder']) {
  if (!isText(data[key])) errors.push(`"${key}" is required`);
}
if (!data.labels || !isText(data.labels.cur) || !isText(data.labels.new)) {
  errors.push('"labels.cur" and "labels.new" are required');
}
if (!Array.isArray(data.meta) || !data.meta.every((m) => Array.isArray(m) && m.length === 2 && m.every(isText))) {
  errors.push('"meta" must be a list of [label, value] pairs');
}
if (data.howto !== undefined && !isTextList(data.howto)) errors.push('"howto" must be a list of strings');
if (!Array.isArray(data.items) || data.items.length === 0) errors.push('"items" must not be empty');

const seen = new Set();
for (const [index, item] of (data.items ?? []).entries()) {
  const at = `items[${index}]`;
  // The id is a db document name and an HTML id: it must never change once published.
  if (!/^[A-Z]{1,4}\d{1,3}$/.test(item.id ?? '')) errors.push(`${at}.id must look like Q1, U12`);
  if (item.id === 'CHUNG') errors.push(`${at}.id "CHUNG" is reserved`);
  if (seen.has(item.id)) errors.push(`${at}.id "${item.id}" is used twice`);
  seen.add(item.id);
  for (const key of ['title', 'where', 'why']) {
    if (!isText(item[key])) errors.push(`${at}.${key} is required`);
  }
  for (const key of ['cur', 'new']) {
    if (!isTextList(item[key])) errors.push(`${at}.${key} must be a non-empty list of strings`);
  }
  if (item.added !== undefined && !/^\d{2}\/\d{2}\/\d{4}$/.test(item.added)) {
    errors.push(`${at}.added must be dd/mm/yyyy`);
  }
  if (item.table) {
    const { summary, head, rows } = item.table;
    const width = Array.isArray(head) ? head.length : 0;
    if (!isText(summary) || width === 0) errors.push(`${at}.table needs "summary" and "head"`);
    if (!Array.isArray(rows) || !rows.every((r) => Array.isArray(r) && r.length === width)) {
      errors.push(`${at}.table.rows must all have ${width} cells`);
    }
  }
}

if (errors.length > 0) {
  process.stderr.write(`${errors.join('\n')}\n`);
  process.exit(1);
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// cur / new / why are inserted as markup; only <q> (quoted wording) and <b> survive.
const toRichText = (s) => escapeHtml(s).replace(/&lt;(\/?)(q|b)&gt;/g, '<$1$2>');

for (const item of data.items) {
  item.cur = item.cur.map(toRichText);
  item.new = item.new.map(toRichText);
  item.why = toRichText(item.why);
}

const templatePath = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'template.html');
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const html = readFileSync(templatePath, 'utf8')
  .replace('__TITLE__', () => escapeHtml(data.shortTitle))
  .replace('/*__DATA__*/null', () => json);

writeFileSync(outPath, html);
process.stdout.write(`${outPath}: ${data.items.length} items\n`);
