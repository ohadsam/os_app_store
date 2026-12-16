// Broken-link report for the catalog: asks every app's web / apk / sha / releases / repo link (HEAD, then GET) and prints the ones that fail.
// Informational only: private repos and rate limits give false alarms, so this never fails the build (exit code 0 unless --strict).
import { readFileSync } from 'node:fs';
const apps = JSON.parse(readFileSync(new URL('../web/data/apps.json', import.meta.url), 'utf8')), list = Array.isArray(apps) ? apps : apps.apps;
const bad = [];
const ok = async (url) => { for (const method of ['HEAD', 'GET']) { try { const r = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(15000) }); if (r.ok) return true; } catch { /* try next */ } } return false; };
for (const a of list) for (const [k, url] of Object.entries(a.links || {})) { if (typeof url !== 'string' || !/^https:\/\//.test(url)) continue; if (!(await ok(url))) bad.push(`${a.id} ${k} ${url}`); }
console.log(bad.length ? `Links that did not answer (${bad.length}):\n${bad.join('\n')}` : 'All catalog links answered.');
if (bad.length && process.argv.includes('--strict')) process.exit(1);
