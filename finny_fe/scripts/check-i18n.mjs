/**
 * Verifies every locale has the same translation keys for every namespace.
 * Usage: npm run i18n:check  (exit 1 when a file or key is missing)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const LOCALES_DIR = path.resolve(import.meta.dirname, '../src/i18n/locales');

const flattenKeys = (value, prefix = '') =>
  Object.entries(value).flatMap(([key, child]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    return child !== null && typeof child === 'object' ? flattenKeys(child, fullKey) : [fullKey];
  });

const readKeys = (locale, namespace) => {
  const file = path.join(LOCALES_DIR, locale, `${namespace}.json`);
  if (!existsSync(file)) return null;
  return new Set(flattenKeys(JSON.parse(readFileSync(file, 'utf8'))));
};

const locales = readdirSync(LOCALES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const namespaces = [
  ...new Set(
    locales.flatMap((locale) =>
      readdirSync(path.join(LOCALES_DIR, locale))
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.replace(/\.json$/, '')),
    ),
  ),
];

const problems = namespaces.flatMap((namespace) => {
  const keysByLocale = new Map(locales.map((locale) => [locale, readKeys(locale, namespace)]));
  const allKeys = new Set([...keysByLocale.values()].flatMap((keys) => [...(keys ?? [])]));
  return locales.flatMap((locale) => {
    const keys = keysByLocale.get(locale);
    if (!keys) return [`${locale}/${namespace}.json: file is missing`];
    return [...allKeys]
      .filter((key) => !keys.has(key))
      .map((key) => `${locale}/${namespace}.json: missing key "${key}"`);
  });
});

if (problems.length > 0) {
  console.error(
    `i18n check failed (${problems.length}):\n${problems.map((p) => `  - ${p}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(`i18n OK: ${locales.length} locales × ${namespaces.length} namespaces`);
