'use client';

import { MenuIcon, MoonIcon, SunIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger
} from '@/packages/ui/core-components/sheet';
import { cn } from '@/packages/ui/utils';

type ArtboardEntry = {
  id: string;
  label: string;
  title: string;
  href: string;
};

type ArtboardGroup = {
  tier: string;
  caption: string;
  items: ArtboardEntry[];
};

const GROUPS: ArtboardGroup[] = [
  {
    tier: 'Reference',
    caption: 'overview',
    items: [
      {
        id: 'a01',
        label: 'A01',
        title: 'Cover & Index',
        href: '/design-system#a01'
      }
    ]
  },
  {
    tier: 'Foundation',
    caption: 'tokens',
    items: [
      {
        id: 'a02',
        label: 'A02',
        title: 'Color & Surface',
        href: '/design-system#a02'
      },
      {
        id: 'a03',
        label: 'A03',
        title: 'Type · Spacing · Radius',
        href: '/design-system#a03'
      }
    ]
  },
  {
    tier: 'Atomic',
    caption: 'components',
    items: [
      {
        id: 'a04',
        label: 'A04',
        title: 'Buttons',
        href: '/design-system/buttons'
      },
      {
        id: 'a05',
        label: 'A05',
        title: 'Form Controls',
        href: '/design-system/form-controls'
      },
      {
        id: 'a06',
        label: 'A06',
        title: 'Badges & Status Pills',
        href: '/design-system/badges'
      },
      {
        id: 'a07',
        label: 'A07',
        title: 'Avatar',
        href: '/design-system/avatar'
      },
      {
        id: 'a08',
        label: 'A08',
        title: 'Tooltip',
        href: '/design-system/tooltip'
      },
      {
        id: 'a09',
        label: 'A09',
        title: 'Dropdown',
        href: '/design-system/dropdown'
      },
      {
        id: 'a10',
        label: 'A10',
        title: 'Tabs',
        href: '/design-system/tabs'
      },
      {
        id: 'a11',
        label: 'A11',
        title: 'Identity & Nav',
        href: '/design-system/identity-nav'
      },
      {
        id: 'a12',
        label: 'A12',
        title: 'Floating',
        href: '/design-system/floating'
      },
      {
        id: 'a13',
        label: 'A13',
        title: 'Cards',
        href: '/design-system/cards'
      },
      {
        id: 'a14',
        label: 'A14',
        title: 'Alerts',
        href: '/design-system/alerts'
      },
      {
        id: 'a15',
        label: 'A15',
        title: 'Accordion',
        href: '/design-system/accordion'
      },
      {
        id: 'a16',
        label: 'A16',
        title: 'Utilities',
        href: '/design-system/utilities'
      },
      {
        id: 'a17',
        label: 'A17',
        title: 'Dialog',
        href: '/design-system/dialog'
      },
      {
        id: 'a18',
        label: 'A18',
        title: 'Sheet',
        href: '/design-system/sheet'
      },
      {
        id: 'a19',
        label: 'A19',
        title: 'Alert Dialog',
        href: '/design-system/alert-dialog'
      },
      {
        id: 'a20',
        label: 'A20',
        title: 'Skeleton',
        href: '/design-system/skeleton'
      },
      {
        id: 'a21',
        label: 'A21',
        title: 'Toaster',
        href: '/design-system/toaster'
      },
      {
        id: 'a22',
        label: 'A22',
        title: 'Data Table',
        href: '/design-system/data-table'
      }
    ]
  }
];

const THEME_STORAGE_KEY = 'ds-theme';
const THEME_EVENT = 'ds-theme-change';

type Theme = 'light' | 'dark';

function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  const v = window.localStorage.getItem(THEME_STORAGE_KEY);
  return v === 'dark' ? 'dark' : 'light';
}

function useDesignSystemTheme() {
  const [theme, setThemeState] = useState<Theme>('light');

  useEffect(() => {
    setThemeState(readStoredTheme());
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const sync = () => setThemeState(readStoredTheme());
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(THEME_EVENT, sync);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(THEME_EVENT, sync);
    };
  }, []);

  const setTheme = (next: Theme) => {
    setThemeState(next);
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return [theme, setTheme] as const;
}

const ROUTE_TO_ID: Record<string, string> = {
  '/design-system/buttons': 'a04',
  '/design-system/form-controls': 'a05',
  '/design-system/badges': 'a06',
  '/design-system/avatar': 'a07',
  '/design-system/tooltip': 'a08',
  '/design-system/dropdown': 'a09',
  '/design-system/tabs': 'a10',
  '/design-system/identity-nav': 'a11',
  '/design-system/floating': 'a12',
  '/design-system/cards': 'a13',
  '/design-system/alerts': 'a14',
  '/design-system/accordion': 'a15',
  '/design-system/utilities': 'a16',
  '/design-system/dialog': 'a17',
  '/design-system/sheet': 'a18',
  '/design-system/alert-dialog': 'a19',
  '/design-system/skeleton': 'a20',
  '/design-system/toaster': 'a21',
  '/design-system/data-table': 'a22'
};

export function DesignSystemSidebar() {
  const pathname = usePathname();
  const routeId = pathname ? ROUTE_TO_ID[pathname] : undefined;
  const [active, setActive] = useState(routeId ?? 'a01');
  const [theme, setTheme] = useDesignSystemTheme();

  useEffect(() => {
    if (routeId) {
      setActive(routeId);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        }
      },
      { rootMargin: '-25% 0px -70% 0px' }
    );

    const ids = GROUPS.flatMap((g) => g.items.map((i) => i.id));
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [routeId]);

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 hidden lg:flex',
        'w-68 flex-col bg-background border-r border-border'
      )}
    >
      {/* Brand */}
      <div className="px-6 pt-8 pb-6 border-b border-border">
        <div className="flex items-baseline gap-2">
          <span className="font-heading text-2xl tracking-tight leading-none">
            Create My Next Idea
          </span>
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            ds
          </span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
          Live reference of every Paper artboard rendered with real Create My
          Next Idea components.
        </p>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        <ul className="space-y-6">
          {GROUPS.map((group) => (
            <li key={group.tier}>
              <div className="px-3 mb-2 flex items-baseline justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/80">
                  {group.tier}
                </span>
                <span className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/70">
                  {group.caption}
                </span>
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = active === item.id;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className={cn(
                          'group relative flex items-center gap-3 px-3 py-1.5 rounded-md transition-colors',
                          isActive
                            ? 'bg-muted text-foreground font-medium'
                            : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                        )}
                      >
                        {isActive && (
                          <span
                            aria-hidden
                            className="absolute left-1 top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-cmni-gold"
                          />
                        )}
                        <span
                          className={cn(
                            'font-mono text-[10px] tracking-wider w-7',
                            isActive
                              ? 'text-foreground/70'
                              : 'text-muted-foreground/70'
                          )}
                        >
                          {item.label}
                        </span>
                        <span className="text-[13px] truncate">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer · theme toggle */}
      <div className="px-4 py-4 border-t border-border">
        <button
          type="button"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          className="w-full inline-flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 h-9 text-xs cursor-pointer hover:bg-muted/40 transition-colors"
        >
          <span className="flex items-center gap-2 text-muted-foreground">
            {theme === 'light' ? (
              <SunIcon className="size-3.5" />
            ) : (
              <MoonIcon className="size-3.5" />
            )}
            <span className="font-mono text-[10px] uppercase tracking-widest">
              theme
            </span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-foreground">
            {theme}
          </span>
        </button>
      </div>
    </aside>
  );
}

export function DesignSystemMobileBar() {
  const pathname = usePathname();
  const routeId = pathname ? ROUTE_TO_ID[pathname] : undefined;
  const [theme, setTheme] = useDesignSystemTheme();
  const [open, setOpen] = useState(false);

  return (
    <header className="lg:hidden sticky top-0 z-40 bg-background/85 backdrop-blur border-b border-border h-12 px-4 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open navigation"
              className="inline-flex items-center justify-center size-8 -ml-2 rounded-md text-foreground hover:bg-muted/50 cursor-pointer transition-colors"
            >
              <MenuIcon className="size-4" />
            </button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className={cn(
              'p-0 flex flex-col',
              'max-sm:!inset-y-0 max-sm:!left-0 max-sm:!right-auto max-sm:!h-full',
              'max-sm:!w-72 max-sm:!max-w-[85vw] max-sm:!border-r max-sm:!border-border',
              'max-sm:data-[state=open]:!animate-slide-fade-in-from-left',
              'max-sm:data-[state=closed]:!animate-slide-fade-out-to-left',
              'sm:w-72 sm:max-w-72'
            )}
          >
            <SheetTitle className="sr-only">
              Design system navigation
            </SheetTitle>
            <div className="px-6 pt-8 pb-6 border-b border-border shrink-0 relative">
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-2xl tracking-tight leading-none">
                  Create My Next Idea
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                  ds
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Live reference of every Paper artboard rendered with real Create
                My Next Idea components.
              </p>
              <SheetClose
                aria-label="Close navigation"
                className="absolute top-4 right-4 inline-flex items-center justify-center size-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <XIcon className="size-4" />
              </SheetClose>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-5">
              <ul className="space-y-6">
                {GROUPS.map((group) => (
                  <li key={group.tier}>
                    <div className="px-3 mb-2 flex items-baseline justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/80">
                        {group.tier}
                      </span>
                      <span className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/70">
                        {group.caption}
                      </span>
                    </div>
                    <ul className="space-y-0.5">
                      {group.items.map((item) => {
                        const isActive = routeId === item.id;
                        return (
                          <li key={item.id}>
                            <SheetClose asChild>
                              <Link
                                href={item.href}
                                className={cn(
                                  'group relative flex items-center gap-3 px-3 py-2 rounded-md transition-colors',
                                  isActive
                                    ? 'bg-muted text-foreground font-medium'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                                )}
                              >
                                {isActive && (
                                  <span
                                    aria-hidden
                                    className="absolute left-1 top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-cmni-gold"
                                  />
                                )}
                                <span
                                  className={cn(
                                    'font-mono text-[10px] tracking-wider w-7',
                                    isActive
                                      ? 'text-foreground/70'
                                      : 'text-muted-foreground/70'
                                  )}
                                >
                                  {item.label}
                                </span>
                                <span className="text-[13px] truncate">
                                  {item.title}
                                </span>
                              </Link>
                            </SheetClose>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </nav>
          </SheetContent>
        </Sheet>
        <span className="font-heading text-lg tracking-tight">
          Create My Next Idea{' '}
          <span className="text-muted-foreground">· DS</span>
        </span>
      </div>
      <button
        type="button"
        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground border border-border rounded-md h-8 px-3 cursor-pointer hover:bg-muted/40 transition-colors"
      >
        {theme}
      </button>
    </header>
  );
}
