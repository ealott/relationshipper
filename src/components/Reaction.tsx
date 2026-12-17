import { useState } from 'preact/hooks';
import { REACTIONS, reactionLabel } from '../../shared/reactions';
import { useMe } from '../lib/session';
import { toastError } from '../lib/toast';
import { SmileIcon } from './Icons';

/**
 * A reaction under an answer or reply (#73). Under yours, your partner's, once they've added one.
 * Under theirs, yours (`onReact`): add one, change it, or tap it again to take it off.
 */
export function Reaction({ emoji, onReact }: { emoji: string | null; onReact?: (emoji: string | null) => Promise<void> }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!onReact) {
    if (!emoji) return null;
    const by = me.partner?.name ?? 'Your partner';
    return (
      <div class="reaction">
        <span class="reaction__badge" role="img" aria-label={`${by} reacted: ${reactionLabel(emoji)}`} title={`${by}: ${reactionLabel(emoji)}`}>
          {emoji}
        </span>
      </div>
    );
  }

  async function choose(next: string) {
    setBusy(true);
    try {
      await onReact!(next === emoji ? null : next);
      setOpen(false);
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="reaction">
      {emoji ? (
        <button type="button" class="reaction__badge" aria-expanded={open} aria-label={`Your reaction: ${reactionLabel(emoji)}. Change it`} onClick={() => setOpen(!open)}>
          {emoji}
        </button>
      ) : (
        <button type="button" class="reaction__add" aria-expanded={open} aria-label="React" title="React" onClick={() => setOpen(!open)}>
          <SmileIcon size={18} />
        </button>
      )}
      {open && (
        <div class="reaction__picker" role="group" aria-label="React with">
          {REACTIONS.map((r) => (
            <button
              type="button"
              class="reaction__choice"
              aria-pressed={emoji === r.emoji}
              aria-label={r.label}
              title={r.label}
              disabled={busy}
              onClick={() => choose(r.emoji)}
            >
              {r.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
