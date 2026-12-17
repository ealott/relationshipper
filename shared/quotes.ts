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
