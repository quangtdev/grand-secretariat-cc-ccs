// A session (or a whole day) of the annals as Markdown, to paste into a stand-up note or a ticket.
// Pure: no DOM, no clock. The text is plain English whatever the world; only the buttons are in
// the world's words. It is built from the annals summary of /api/annals and never prints the
// repository's absolute path: files are repo-relative already, anything absolute is cut down to
// its file name, and home directories in free text (commit messages, the last line) become "~".
import { formatWaited, clockTime } from './court-annals-text.js';

export const FILES_SHOWN = 10;
export const COMMITS_SHOWN = 5;
const TEXT_MAX = 280;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const baseName = (p) => String(p).split(/[\\/]/).filter(Boolean).pop() || String(p);
// Home directories of every platform the annals may come from (also WSL's /mnt/c/Users and Windows paths).
const HOME_PATH = /(?:\/mnt\/[a-z]\/Users\/|\/home\/|\/Users\/|[A-Za-z]:[\\/]Users[\\/])[^/\\\s]+|\/root(?![\w-])/gi;
// Everything that can start emphasis, a link, an image, a code span, a table cell, a mention or HTML.
const MARKDOWN_SPECIAL = /[\\[\]()`_~|@<>*]/g;
const HOME_MARK = '\uE000'; // stands for "~" while the text is escaped, so the home mark itself stays unescaped

/** A file path that is safe to print: repo-relative stays, an absolute one becomes ".../name". */
export function publicPath(file) {
  const text = String(file ?? '');
  return /^(?:[\\/]|~|[A-Za-z]:[\\/])/.test(text) ? `…/${baseName(text)}` : text;
}

/** Home directories become "~" and the repository's own path becomes its folder name. */
export function scrubHome(text, repo = '', home = '~') {
  let out = String(text ?? '');
  if (repo) out = out.split(repo).join(baseName(repo));
  return out.replace(HOME_PATH, home);
}

/**
 * One line of free text that cannot render as Markdown: whitespace flattened, cut to length, every
 * Markdown character escaped (so no link, image, mention, code span, table cell or tag can form), a
 * bare URL or address broken so it does not auto-link, and nothing at the start can open a block.
 */
export function plainText(text, repo = '', max = TEXT_MAX) {
  let out = scrubHome(text, repo, HOME_MARK).replace(/\s+/g, ' ').trim();
  if (out.length > max) out = `${out.slice(0, max - 1).trimEnd()}…`;
  return out
    .replace(MARKDOWN_SPECIAL, '\\$&')
    .replace(/:\/\//g, '\\://').replace(/\bwww\./gi, 'www\\.')
    .replace(/^([#+-])/, '\\$1').replace(/^(\d+)\./, '$1\\.')
    .replaceAll(HOME_MARK, '~');
}

/** Inline code: a backtick inside cannot close the span, so it is dropped. */
const code = (text) => `\`${String(text).replace(/[`\r\n]+/g, '')}\``;

const span = (s) => {
  if (!s.firstT) return '';
  const from = clockTime(s.firstT);
  const to = s.lastT ? clockTime(s.lastT) : from;
  return from === to ? from : `${from}–${to}`;
};

function timeLine(s) {
  const waited = formatWaited((s.waitedMs?.asking || 0) + (s.waitedMs?.done || 0));
  const work = s.workMs > 0 ? `Worked ${formatWaited(s.workMs)}${span(s) ? ` (${span(s)})` : ''}` : span(s) && `Active ${span(s)}`;
  return [work, waited && `waited on me ${waited}`].filter(Boolean).join(', ');
}

function countsLine(s) {
  const calls = s.toolCount > 0 ? `${plural(s.toolCount, 'tool call')}${s.failCount > 0 ? `, ${s.failCount} failed` : ''}` : '';
  return [
    s.orderCount > 0 && plural(s.orderCount, 'order'),
    calls,
    s.soldierCount > 0 && plural(s.soldierCount, 'sub-agent'),
    s.commitCount > 0 && plural(s.commitCount, 'commit'),
  ].filter(Boolean).join(' · ');
}

function filesLine(s) {
  const files = (s.files || []).slice(0, FILES_SHOWN);
  const total = Math.max(s.fileCount || 0, files.length);
  if (!total) return '';
  const more = total - files.length;
  return `Files (${total}): ${files.map((f) => code(publicPath(f))).join(', ')}${more > 0 ? `${files.length ? ', and ' : ''}${more} more` : ''}`;
}

function commitsLine(s) {
  const commits = (s.commits || []).slice(0, COMMITS_SHOWN).map((c) => plainText(c.msg, s.repo, 120)).filter(Boolean);
  const total = Math.max(s.commitCount || 0, commits.length);
  if (!commits.length) return '';
  const more = total - commits.length;
  return `Commits: ${commits.join('; ')}${more > 0 ? `; and ${more} more` : ''}`;
}

function lastLine(s) {
  if (!s.last?.text) return '';
  return `${s.last.kind === 'question' ? 'Last question' : 'Last result'}: ${plainText(s.last.text, s.repo)}`;
}

/** The recap of one agent: a header line and a bullet per fact that is not zero. */
export function scribeRecap(s, dayLabelText) {
  const head = [`**${plainText(s.ticket, s.repo, 80) || 'agent'}**`, plainText(s.repoName, '', 80), dayLabelText].filter(Boolean).join(' · ');
  const bullets = [timeLine(s), countsLine(s), filesLine(s), commitsLine(s), lastLine(s)].filter(Boolean);
  return [head, ...bullets.map((line) => `- ${line}`)].join('\n');
}

/** Every agent of a day under a "## day" heading, then one totals line. */
export function dayRecap(scribes, dayLabelText) {
  const heading = `## ${dayLabelText}`;
  if (!scribes?.length) return `${heading}\n\nNothing recorded.`;
  const sum = (key) => scribes.reduce((n, s) => n + (s[key] || 0), 0);
  const tools = sum('toolCount');
  const totals = [
    plural(scribes.length, 'agent'),
    sum('orderCount') > 0 && plural(sum('orderCount'), 'order'),
    tools > 0 && `${plural(tools, 'tool call')}${sum('failCount') > 0 ? `, ${sum('failCount')} failed` : ''}`,
    sum('commitCount') > 0 && plural(sum('commitCount'), 'commit'),
  ].filter(Boolean).join(' · ');
  return `${heading}\n\n${scribes.map((s) => scribeRecap(s, '')).join('\n\n')}\n\n**Total:** ${totals}`;
}
