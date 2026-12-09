import type { ReactNode, RefObject } from 'react';
import type { IconName } from '../ui/ui.types';
import type { HomeScreenWay } from '@/lib/home-screen.types';
import type { ApiToken, Dashboard } from '@/lib/types';

export type ShellValue = {
  // The add-a-vacancy sheet: by link first; from a board column, straight into that stage.
  openAdd: (stageId?: string) => void;
  // The counts in the sidebar and the bell, loaded once and again after a change.
  summary: Dashboard | undefined;
  refresh: () => void;
  // The AI agents connected (MCP connectors and personal keys): the menu and the add form light up
  // the integrations once there is one.
  agents: ApiToken[] | undefined;
  refreshAgents: () => void;
  // The phone's header and tab bar are slim while the page is read on (lib/slim-bars.ts).
  slim: boolean;
  // Cmd+K: go anywhere, find a vacancy, a note or a help answer, or do a thing by typing. A query
  // given fills its field.
  openPalette: (query?: string) => void;
  // The phone's menu, behind the button in its header; another page closes it.
  menuOpen: boolean;
  toggleMenu: () => void;
  closeMenu: () => void;
};

export type BurgerProps = {
  open: boolean;
  onClick: () => void;
};

export type MenuRowProps = {
  item: NavItem;
  active: boolean;
};

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  count?: number | undefined;
  // A green dot: the section is set up and working (an AI agent connected).
  highlight?: boolean;
};

export type AppHeaderProps = {
  eyebrow?: ReactNode;
  title: string;
  // A page with its own search (the board, the table) filters as you type; elsewhere Enter opens
  // the table with the query.
  search?: { value: string; onChange: (value: string) => void } | undefined;
  actions?: ReactNode;
  // Hides the add button (the vacancy page has its own actions).
  plain?: boolean;
};

// Its heading is in /locales (palette.groups).
export type PaletteGroup =
  'current' | 'recent' | 'vacancies' | 'inside' | 'help' | 'pages' | 'actions';

export type PaletteItem = {
  id: string;
  group: PaletteGroup;
  label: string;
  // A second line: where a note or a help answer says what was searched for.
  detail?: string | undefined;
  hint?: string | undefined;
  icon: IconName;
  // Extra words it is found by, such as the stack of a vacancy.
  words?: string | undefined;
  // Already matched elsewhere (the server): shown whenever there is a query.
  found?: boolean;
  // Shown only when something is typed.
  onlyFound?: boolean;
  run: () => void;
};

export type ScoredItem = PaletteItem & { score: number };

export type CommandPaletteProps = {
  open: boolean;
  // What the field starts with when it opens.
  initialQuery: string;
  onClose: () => void;
  onAdd: () => void;
};

export type PageWaitingProps = {
  waiting: boolean;
};

export type InstallStepKey =
  | 'appleShare'
  | 'appleHome'
  | 'appleAdd'
  | 'androidMenu'
  | 'androidInstall'
  | 'androidConfirm'
  | 'openSafari'
  | 'openChrome';

export type InstallStep = {
  icon: IconName;
  key: InstallStepKey;
};

export type InstallAppProps = {
  // The menu closes; the steps by hand are asked for where the browser cannot install by itself.
  onSteps: (way: HomeScreenWay | null) => void;
};

export type InstallStepsProps = {
  way: HomeScreenWay | null;
  onClose: () => void;
};

export type ScrollingListProps = {
  // What the list sits on, so the shades at its ends melt into it.
  tone: 'sidebar' | 'surface';
  className: string;
  // The chosen section is brought to the middle whenever this changes (the page's path).
  centreOn: string | undefined;
  children: ReactNode;
};

export type ScrollHintProps = {
  list: RefObject<HTMLElement | null>;
  direction: 'up' | 'down';
  tone: ScrollingListProps['tone'];
};
