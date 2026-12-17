import { describe, expect, it } from 'vitest';
import { ownWords, splitQuotes, withQuote } from '../shared/quotes';

describe('quotes in answers and replies', () => {
  it('split text into quoted and unquoted runs, without the marks', () => {
    expect(splitQuotes('Just words')).toEqual([{ quote: false, text: 'Just words' }]);
    expect(splitQuotes('> What would you pick?\n>Second line\n\nThe pottery class.\nAnd more.')).toEqual([
      { quote: true, text: 'What would you pick?\nSecond line' },
      { quote: false, text: 'The pottery class.\nAnd more.' },
    ]);
    expect(splitQuotes('First\n  > quoted, indented\nLast')).toEqual([
      { quote: false, text: 'First' },
      { quote: true, text: 'quoted, indented' },
      { quote: false, text: 'Last' },
    ]);
    // A ">" further along a line is just a character.
    expect(splitQuotes('5 > 3')).toEqual([{ quote: false, text: '5 > 3' }]);
  });

  it('add a quote to a reply, ready to write below it', () => {
    expect(withQuote('', 'What would you pick?')).toBe('> What would you pick?\n\n');
    expect(withQuote('Thinking about it.\n', 'Line one\n\n  Line two  ')).toBe('Thinking about it.\n\n> Line one\n> Line two\n\n');
    expect(withQuote('Unchanged', '  \n ')).toBe('Unchanged');
  });

  it('quote someone’s own words, not what they quoted', () => {
    expect(ownWords('> What would you pick?\n\nThe pottery class.')).toBe('The pottery class.');
    expect(ownWords('> Only a quote')).toBe('> Only a quote');
    expect(ownWords('No quotes here')).toBe('No quotes here');
  });
});
