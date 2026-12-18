import { useEffect, useRef, useState } from 'preact/hooks';
import { LIMITS, type QuestionState, type ResponseDTO, type VersionDTO, type VersionsResponse } from '../../shared/api';
import { entryText, JOURNAL_PREFIX, parseEntry } from '../../shared/journal';
import { ownWords, unanswered, withQuote } from '../../shared/quotes';
import { api } from '../api';
import { useDraft } from '../lib/drafts';
import { relativeTime } from '../lib/format';
import { useMe } from '../lib/session';
import { toastError } from '../lib/toast';
import { VersionList } from './Entry';
import { AutoTextarea, SAVE_KEYS } from './Field';
import { QuoteIcon } from './Icons';
import { QuotedText } from './Quoted';
import { Reaction } from './Reaction';

/** A stable pick per question, so the tip doesn't change while you write. */
export const pick = (list: string[], id: string, salt = 0) => list[([...id].reduce((n, ch) => n + ch.charCodeAt(0), salt)) % list.length]!;

// Responding well is where the benefit is (perceived responsiveness; Gable’s work on
// active-constructive responding; question-asking and liking). See docs/research.md.
const RESPONSE_PROMPTS = [
  'Reflect back what you heard before adding your own view.',
  'Ask a follow-up question — curiosity is one of the clearest signs of care.',
  'Name something they wrote that you appreciated or didn’t know.',
  'If something surprised or moved you, say so, and ask about it.',
  'Share what it meant to you, not just whether you agree.',
];

/** The written conversation after a reveal, and the box for replying. */
export function Conversation({
  questionId,
  state,
  onChange,
  versions,
  loadVersions,
}: {
  questionId: string;
  state: QuestionState;
  onChange: (s: QuestionState) => void;
  versions: VersionsResponse | null;
  loadVersions: () => void;
}) {
  const me = useMe();
  const partnerName = me.partner?.name ?? 'your partner';
  // A reply sent since a draft was saved (maybe from another device) makes that draft stale.
  const lastSent = Math.max(0, ...state.responses.filter((r) => r.userId === me.user.id).map((r) => r.createdAt));
  const draft = useDraft(me.user.id, questionId, 'response', { staleBefore: lastSent });
  const text = draft.text;
  const [busy, setBusy] = useState(false);
  const tip = pick(RESPONSE_PROMPTS, questionId);
  const section = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const picked = useSelectionToQuote(section);
  // Your partner's questions (#77), in their answer and replies, until a reply of yours answers them.
  const theirs = state.partner && (questionId.startsWith(JOURNAL_PREFIX) ? entryText(parseEntry(state.partner.text)) : state.partner.text);
  const asks = unanswered(
    [...(theirs ? [{ mine: false, text: theirs }] : []), ...state.responses.map((r) => ({ mine: r.userId === me.user.id, text: r.text }))],
    text,
  );

  /** Adds a quote to the end of your reply (#75), and puts the cursor below it. */
  function quote(quoted: string) {
    const next = withQuote(draft.text, quoted);
    draft.setText(next);
    document.getSelection()?.removeAllRanges();
    picked.clear();
    requestAnimationFrame(() => {
      const box = form.current?.querySelector('textarea');
      if (!box) return;
      box.focus();
      box.setSelectionRange(next.length, next.length);
      box.scrollIntoView({ block: 'center' });
    });
  }

  async function send(e: Event) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await draft.settle();
      onChange(await api.respond(questionId, text));
      draft.clear();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section class="conversation" aria-label="Conversation" ref={section}>
      <h3 class="conversation__title">Conversation</h3>
      {picked.at && (
        <button
          type="button"
          class="quote-pick"
          style={{ top: `${picked.at.top}px`, left: `${picked.at.left}px` }}
          // Keeps the selection: on a computer, pressing the button would otherwise clear it.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => quote(picked.at!.text)}
        >
          <QuoteIcon size={16} /> Quote
        </button>
      )}
      {state.responses.length > 0 && (
        <ol class="thread">
          {state.responses.map((r) => (
            <Message
              key={r.id}
              reply={r}
              mine={r.userId === me.user.id}
              name={partnerName}
              questionId={questionId}
              versions={versions?.responses[r.id] ?? (versions ? [] : undefined)}
              loadVersions={loadVersions}
              onChange={onChange}
              onQuote={r.userId === me.user.id ? undefined : () => quote(ownWords(r.text))}
            />
          ))}
        </ol>
      )}
      <form class="composer composer--reply" onSubmit={send} ref={form}>
        {asks.length > 0 && (
          <div class="asks" role="group" aria-label={`${partnerName}’s questions`}>
            <span class="asks__label">{partnerName} asked</span>
            {asks.map((q) => (
              <button type="button" key={q} class="ask" title={q} onClick={() => quote(q)}>
                <QuoteIcon size={14} />
                <span class="ask__text">{q}</span>
              </button>
            ))}
          </div>
        )}
        <AutoTextarea
          value={text}
          onValue={draft.setText}
          maxLength={LIMITS.responseMax}
          rows={2}
          placeholder={state.responses.length ? 'Reply…' : `Respond to ${partnerName}…`}
          aria-label={`Respond to ${partnerName}`}
        />
        <div class="composer__footer">
          <span class="composer__tip">{tip}</span>
          <button class="btn btn--primary btn--sm" title={SAVE_KEYS} disabled={!text.trim() || busy}>
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </form>
    </section>
  );
}

/** A reply in the conversation. You can edit your own; earlier versions are kept for both of you. */
function Message({
  reply,
  mine,
  name,
  questionId,
  versions,
  loadVersions,
  onChange,
  onQuote,
}: {
  reply: ResponseDTO;
  mine: boolean;
  name: string;
  questionId: string;
  versions: VersionDTO[] | undefined;
  loadVersions: () => void;
  onChange: (s: QuestionState) => void;
  /** Quotes your partner's reply in yours. */
  onQuote?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(reply.text);
  const [busy, setBusy] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  useEffect(() => {
    if (showVersions && !versions) loadVersions();
  }, [showVersions, versions]);

  async function save(e: Event) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    if (text.trim() === reply.text) return setEditing(false);
    setBusy(true);
    try {
      onChange(await api.editReply(questionId, reply.id, text));
      setEditing(false);
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li class={`message message--${mine ? 'me' : 'partner'}${editing ? ' message--editing' : ''}`}>
      <span class="message__meta">
        {mine ? 'You' : name} · {relativeTime(reply.createdAt)}
        {reply.editedAt && (
          <>
            {' · '}
            <button type="button" class="message__action" aria-expanded={showVersions} onClick={() => setShowVersions(!showVersions)}>
              edited
            </button>
          </>
        )}
        {onQuote && (
          <>
            {' · '}
            <button type="button" class="message__action" onClick={onQuote}>
              Quote
            </button>
          </>
        )}
        {mine && !editing && (
          <>
            {' · '}
            <button
              type="button"
              class="message__action"
              onClick={() => {
                setText(reply.text);
                setEditing(true);
              }}
            >
              Edit
            </button>
          </>
        )}
      </span>
      {editing ? (
        <form class="message__edit" onSubmit={save}>
          <AutoTextarea value={text} onValue={setText} maxLength={LIMITS.responseMax} rows={2} aria-label="Edit your reply" />
          <div class="row">
            <button type="button" class="btn btn--ghost btn--sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button class="btn btn--primary btn--sm" title={SAVE_KEYS} disabled={!text.trim() || busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <QuotedText class="message__text" text={reply.text} />
          <Reaction emoji={reply.reaction} onReact={mine ? undefined : async (emoji) => onChange(await api.reactToReply(questionId, reply.id, emoji))} />
        </>
      )}
      {showVersions && <VersionList versions={versions} />}
    </li>
  );
}

/**
 * The text selected in an answer or reply under this conversation, and where to show the Quote
 * button: just below the selection, measured from the conversation, whose box it's placed in.
 */
function useSelectionToQuote(section: { current: HTMLElement | null }) {
  const [at, setAt] = useState<{ text: string; top: number; left: number } | null>(null);
  useEffect(() => {
    let hide = 0;
    const update = () => {
      const here = section.current;
      const root = here?.closest('.reveal') ?? here;
      const sel = document.getSelection();
      const quotable = (node: Node | null) => {
        const el = node instanceof Element ? node : node?.parentElement;
        return Boolean(el && root?.contains(el) && el.closest('.entry__text, .entry__body, .message__text'));
      };
      const text = sel && sel.rangeCount && !sel.isCollapsed ? sel.toString().trim() : '';
      window.clearTimeout(hide);
      if (here && text && quotable(sel!.anchorNode) && quotable(sel!.focusNode)) {
        const range = sel!.getRangeAt(0).getBoundingClientRect();
        const box = here.getBoundingClientRect();
        const left = Math.min(Math.max(range.left + range.width / 2 - box.left, 48), box.width - 48);
        setAt({ text, top: range.bottom - box.top + 8, left });
      } else {
        // Not straight away: on a phone, tapping the button clears the selection before the tap lands.
        hide = window.setTimeout(() => setAt(null), 400);
      }
    };
    document.addEventListener('selectionchange', update);
    return () => {
      document.removeEventListener('selectionchange', update);
      window.clearTimeout(hide);
    };
  }, []);
  return { at, clear: () => setAt(null) };
}

