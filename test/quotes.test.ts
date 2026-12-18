import { describe, expect, it } from 'vitest';
import { ownWords, questionsIn, splitQuotes, unanswered, withQuote } from '../shared/quotes';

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

describe('your partner’s questions, for answering', () => {
  it('are the sentences ending in a question mark, in their own words', () => {
    expect(questionsIn('The night market, for the noise. What would you pick? I know mine.')).toEqual(['What would you pick?']);
    expect(questionsIn('Do you remember?? Really?!\nAnd the band, was it “the one”?')).toEqual(['Do you remember??', 'Really?!', 'And the band, was it “the one”?']);
    // Not a question they asked: one they quoted from you.
    expect(questionsIn('> What would you pick?\n\nThe pottery class. You?')).toEqual(['You?']);
    // A decimal point doesn't end a sentence.
    expect(questionsIn('Was it 3.5 hours? Worth it.')).toEqual(['Was it 3.5 hours?']);
    expect(questionsIn('No questions here.')).toEqual([]);
    expect(questionsIn('?? Ok.')).toEqual([]);
  });

  it('stay until a reply of yours answers them, by quoting them or by quoting nothing at all', () => {
    const lea = (text: string) => ({ mine: false, text });
    const you = (text: string) => ({ mine: true, text });
    const answer = lea('The night market. What would you pick? And would you go back?');
    expect(unanswered([answer])).toEqual(['What would you pick?', 'And would you go back?']);
    // A reply that quotes one answers it, wherever it is in the quote and with or without the "?".
    expect(unanswered([answer, you('> what would you   pick\n\nThe pottery class.')])).toEqual(['And would you go back?']);
    expect(unanswered([answer, you('> The night market. What would you pick?\n\nThe pottery class.')])).toEqual(['And would you go back?']);
    // So does the reply you're writing.
    expect(unanswered([answer], '> What would you pick?\n\n')).toEqual(['And would you go back?']);
    // A reply that quotes something else leaves them, even if it repeats one without quoting it.
    expect(unanswered([answer, you('> The night market.\n\nWhat would you pick? Hmm.')])).toEqual(['What would you pick?', 'And would you go back?']);
    // A reply that quotes nothing answers everything before it, as replies did before quoting.
    expect(unanswered([answer, you('The pottery class, and yes.')])).toEqual([]);
    // Questions after it wait for the next one: the latest three, each once.
    const later = [answer, you('Yes.'), lea('Where next? Why then? How long?'), lea('Where next? And who drives?')];
    expect(unanswered(later)).toEqual(['How long?', 'Where next?', 'And who drives?']);
  });
});
