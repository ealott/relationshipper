import { useLocation } from 'preact-iso';
import { CalendarIcon, CardsIcon, NotebookIcon, PersonIcon, SunIcon } from './Icons';
import { Raccoon } from './Raccoon';

// Questions holds the library, your answers and your drafts, and Self holds Settings, which keeps
// the bar to five tabs. On large screens it's a sidebar, with the app's name at the top (#69).
const TABS = [
  { href: '/', label: 'Today', Icon: SunIcon, match: (p: string) => p === '/' || p === '/today' },
  {
    href: '/questions',
    label: 'Questions',
    Icon: CardsIcon,
    match: (p: string) => p.startsWith('/questions') || p.startsWith('/q/') || p.startsWith('/answers') || p.startsWith('/drafts'),
  },
  { href: '/journal', label: 'Journal', Icon: NotebookIcon, match: (p: string) => p.startsWith('/journal') },
  { href: '/dates', label: 'Dates', Icon: CalendarIcon, match: (p: string) => p.startsWith('/dates') },
  { href: '/self', label: 'Self', Icon: PersonIcon, match: (p: string) => p.startsWith('/self') || p.startsWith('/settings') },
];

export function TabBar({ badges = {} }: { badges?: Record<string, number> }) {
  const { path } = useLocation();
  return (
    <nav class="tabbar" aria-label="Main">
      <span class="tabbar__brand" aria-hidden="true">
        <Raccoon size={30} /> Relationshipper
      </span>
      {TABS.map(({ href, label, Icon, match }) => {
        const active = match(path);
        const badge = badges[href] ?? 0;
        return (
          <a
            href={href}
            class={`tabbar__tab${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={badge > 0 ? `${label}, ${badge} waiting for you` : undefined}
          >
            <span class="tabbar__icon">
              <Icon size={24} />
              {badge > 0 && (
                <span class="tabbar__badge" aria-hidden="true">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            <span class="tabbar__label">{label}</span>
          </a>
        );
      })}
    </nav>
  );
}
