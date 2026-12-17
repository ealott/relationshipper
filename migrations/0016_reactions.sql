-- Reactions (#73): an emoji on your partner's answer or reply, once you've both answered. Each
-- answer and reply has one author, so its one reaction can only come from the other partner: it's
-- kept on the row itself, from the list in shared/reactions.ts, or NULL. It goes with the row.
ALTER TABLE answers ADD COLUMN reaction TEXT;
ALTER TABLE responses ADD COLUMN reaction TEXT;
