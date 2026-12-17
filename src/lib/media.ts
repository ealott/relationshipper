import { useEffect, useState } from 'preact/hooks';

// Large screens (#69). The tab bar becomes a sidebar at (min-width: 900px) and (min-height: 540px),
// in styles.css alone; Today also needs this query in its markup, so keep the two in step.

/** Room for Today's two columns beside the sidebar. Phones turned sideways aren't tall enough. */
export const SPLIT = '(min-width: 1200px) and (min-height: 540px)';

/** Whether a media query matches, kept current as the window changes size. */
export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}
