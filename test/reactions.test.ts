import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JournalDay, QuestionResponse, QuestionState } from '../shared/api';
import { createTestEnv, pairedCouple } from './helpers/env';

let t: Awaited<ReturnType<typeof createTestEnv>>;
beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t?.dispose());

type Partner = Awaited<ReturnType<typeof pairedCouple>>['a'];
const q = 'love-maps-002';
const answer = (p: Partner, text: string) => p.client.put<QuestionState>(`/api/questions/${q}/answer`, { text });
const state = async (p: Partner) => (await p.client.get<QuestionResponse>(`/api/questions/${q}`)).body.state;
const reactToAnswer = (p: Partner, emoji: unknown) => p.client.put<QuestionState>(`/api/questions/${q}/answer/reaction`, { emoji });
const reactToReply = (p: Partner, id: string, emoji: unknown) => p.client.put<QuestionState>(`/api/questions/${q}/responses/${id}/reaction`, { emoji });

describe('reactions', () => {
  it('go on your partner’s answer once you’ve both answered: one each, changed or taken off', async () => {
    const { a, b } = await pairedCouple(t.env, t.ctx);
    await answer(a, 'Alex’s answer');
    // Before the reveal, there's nothing to react to.
    expect((await reactToAnswer(b, '🍇')).status).toBe(409);
    expect((await state(a)).mine).toMatchObject({ reaction: null });

    await answer(b, 'Sam’s answer');
    for (const emoji of ['👍', 'grape', '', '🍇🍇', 42, undefined]) {
      expect((await reactToAnswer(b, emoji)).status, String(emoji)).toBe(400);
    }
    const grape = await reactToAnswer(b, '🍇');
    expect(grape.status).toBe(200);
    expect(grape.body.partner).toMatchObject({ text: 'Alex’s answer', reaction: '🍇' });
    expect(grape.body.mine).toMatchObject({ reaction: null });
    // Alex sees it on their own answer.
    expect(await state(a)).toMatchObject({ mine: { reaction: '🍇' }, partner: { reaction: null } });

    expect((await reactToAnswer(b, '❤️')).body.partner).toMatchObject({ reaction: '❤️' });
    expect((await reactToAnswer(b, null)).body.partner).toMatchObject({ reaction: null });
    expect((await state(a)).mine).toMatchObject({ reaction: null });

    // Both can react, each to the other's.
    await reactToAnswer(a, '😂');
    await reactToAnswer(b, '🍇');
    expect(await state(a)).toMatchObject({ mine: { reaction: '🍇' }, partner: { reaction: '😂' } });
    expect(await state(b)).toMatchObject({ mine: { reaction: '😂' }, partner: { reaction: '🍇' } });
  });

  it('go on your partner’s replies, not your own, and stay through an edit', async () => {
    const { a, b } = await pairedCouple(t.env, t.ctx);
    await answer(a, 'One');
    await answer(b, 'Two');
    const reply = (await a.client.post<QuestionState>(`/api/questions/${q}/responses`, { text: 'Greaaat' })).body.responses[0]!;
    expect(reply.reaction).toBeNull();

    expect((await reactToReply(a, reply.id, '🍇')).status).toBe(403);
    expect((await reactToReply(b, 'no-such-reply', '🍇')).status).toBe(404);
    expect((await reactToReply(b, reply.id, '🥹')).status).toBe(400);
    expect((await reactToReply(b, reply.id, '🍇')).body.responses[0]).toMatchObject({ id: reply.id, reaction: '🍇' });
    expect((await state(a)).responses[0]).toMatchObject({ reaction: '🍇' });

    await a.client.patch(`/api/questions/${q}/responses/${reply.id}`, { text: 'Greaaaaat' });
    expect((await state(b)).responses[0]).toMatchObject({ text: 'Greaaaaat', reaction: '🍇' });

    // Another couple can't reach it.
    const others = await pairedCouple(t.env, t.ctx);
    expect((await reactToReply(others.b, reply.id, '😢')).status).toBe(404);
    expect((await state(a)).responses[0]).toMatchObject({ reaction: '🍇' });
  });

  it('work on journal days, and appear in the journal download', async () => {
    const { a, b } = await pairedCouple(t.env, t.ctx);
    const entry = { good: ['A long lunch outside'], hard: [], thanks: [], note: '' };
    await a.client.put('/api/journal/today', entry);
    const day = (await b.client.put<JournalDay>('/api/journal/today', { ...entry, good: ['A nap'] })).body;
    const reacted = await b.client.put<QuestionState>(`/api/questions/${day.questionId}/answer/reaction`, { emoji: '🤗' });
    expect(reacted.body.partner).toMatchObject({ reaction: '🤗' });

    await answer(a, 'An answer');
    await answer(b, 'Another');
    await reactToAnswer(a, '🍇');
    const journal = (await a.client.get('/api/export')).raw;
    expect(journal).toContain('_Sam reacted 🤗_');
    expect(journal).toContain('Another\n\n_Alex reacted 🍇_');
  });
});
