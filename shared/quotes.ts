// Quotes (#75): in an answer or reply, lines starting with ">" are quoted, as in email and Markdown.

export interface TextBlock {
  quote: boolean;
  text: string;
}

const QUOTED = /^[ \t]*>[ \t]?/;

/** Runs of quoted and unquoted lines, without the ">" marks or blank lines at their edges. */
export function splitQuotes(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  for (const line of text.split('\n')) {
    const quote = QUOTED.test(line);
    const content = quote ? line.replace(QUOTED, '') : line;
    const last = blocks[blocks.length - 1];
    if (last && last.quote === quote) last.text += `\n${content}`;
    else blocks.push({ quote, text: content });
  }
  return blocks.map((b) => ({ ...b, text: b.text.replace(/^(?:[ \t]*\n)+/, '').trimEnd() })).filter((b) => b.text);
}

/** What someone wrote themselves, leaving out what they quoted (or all of it, if it's only quotes). */
export function ownWords(text: string): string {
  const own = splitQuotes(text).filter((b) => !b.quote);
  return own.length ? own.map((b) => b.text).join('\n') : text;
}

/** A reply with a quote added at the end, each line marked with ">", ready to write below it. */
export function withQuote(reply: string, quoted: string): string {
  const lines = quoted
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `> ${l}`);
  if (!lines.length) return reply;
  const before = reply.trimEnd();
  return `${before ? `${before}\n\n` : ''}${lines.join('\n')}\n\n`;
}

/** A line's sentences, each ending where ".", "!" or "?" meets a space or the end (so not in "3.5"). */
function sentences(line: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (const m of line.matchAll(/[.!?]+["”’)\]]*(?=\s|$)/g)) {
    const end = m.index! + m[0].length;
    out.push(line.slice(start, end).trim());
    start = end;
  }
  out.push(line.slice(start).trim());
  return out.filter(Boolean);
}

/** The questions in someone's own words (#77): sentences ending in "?", outside anything they quoted. */
export function questionsIn(text: string): string[] {
  return splitQuotes(text)
    .filter((b) => !b.quote)
    .flatMap((b) => b.text.split('\n'))
    .flatMap(sentences)
    .filter((s) => /\?[!?]*["”’)\]]*$/.test(s) && /[\p{L}\p{N}]/u.test(s));
}

/** For comparing: lower case, spaces as one, no closing marks (a quote that leaves off the "?" counts). */
const key = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/[\s.!?"”’)\]]+$/, '')
    .trim();

/** A message in a conversation: whether you wrote it, and what it says. */
export interface Said {
  mine: boolean;
  text: string;
}

/**
 * Your partner's questions still waiting for an answer (#77): the latest `limit`, each once. It
 * goes through the conversation in order (their answer, then the replies). A reply of yours
 * answers the questions it quotes, and a reply that quotes nothing answers everything before it,
 * as replies did before quoting. `draft`, the reply you're writing, answers what it quotes.
 */
export function unanswered(said: Said[], draft = '', limit = 3): string[] {
  let open: string[] = [];
  /** Takes out the questions a reply quotes. False if it quotes nothing. */
  const answer = (reply: string) => {
    const quoted = splitQuotes(reply)
      .filter((b) => b.quote)
      .map((b) => key(b.text));
    open = open.filter((q) => !quoted.some((t) => t.includes(key(q))));
    return quoted.length > 0;
  };
  for (const { mine, text } of said) {
    if (!mine) for (const q of questionsIn(text)) open = [...open.filter((o) => key(o) !== key(q)), q];
    else if (!answer(text)) open = [];
  }
  answer(draft);
  return open.slice(-limit);
}
