import { splitQuotes } from '../../shared/quotes';

/** An answer or reply as written, with lines starting with ">" shown as quotes (#75). */
export function QuotedText({ text, class: className }: { text: string; class: string }) {
  const blocks = splitQuotes(text);
  if (!blocks.some((b) => b.quote)) return <div class={className}>{text}</div>;
  return <div class={`${className} has-quotes`}>{blocks.map((b) => (b.quote ? <blockquote class="quote">{b.text}</blockquote> : <p>{b.text}</p>))}</div>;
}
