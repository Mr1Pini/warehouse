import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { cx } from "../../shared/lib/cx";
import { IconButton, Logo, StateMessage } from "../../shared/ui";
import { NotificationBell } from "./NotificationBell";
import { SearchTrigger } from "./SearchTrigger";
import { SidebarNav } from "./SidebarNav";
import { UserPanel } from "./UserPanel";
import { useCommandShortcut } from "./useCommandShortcut";

const CommandPalette = lazy(() => import("./CommandPalette").then((module) => ({ default: module.CommandPalette })));

export interface AppLayoutProps {
  onIdle?: () => void;
}

const PREFETCH_DELAY_MS = 2_000;

export function AppLayout({ onIdle }: AppLayoutProps) {
  const location = useLocation();
  const [menuOpenedOn, setMenuOpenedOn] = useState<string | null>(null);
  const isMenuOpen = menuOpenedOn === location.pathname;
  const setIsMenuOpen = (open: boolean) => setMenuOpenedOn(open ? location.pathname : null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const openPalette = useCallback(() => setIsPaletteOpen(true), []);
  const closePalette = useCallback(() => setIsPaletteOpen(false), []);
  useCommandShortcut(openPalette);

  useEffect(() => {
    if (!onIdle) {
      return;
    }
    const timer = window.setTimeout(onIdle, PREFETCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [onIdle]);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    const toggle = menuToggleRef.current;
    menuCloseRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpenedOn(null);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      toggle?.focus();
    };
  }, [isMenuOpen]);

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-overlay focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Перейти до вмісту
      </a>

      {isMenuOpen && (
        <button
          type="button"
          aria-label="Закрити меню"
          className="fixed inset-0 z-overlay bg-ink-900/40 lg:hidden"
          onClick={() => setIsMenuOpen(false)}
        />
      )}

      <aside
        id="app-sidebar"
        className={cx(
          "fixed inset-y-0 left-0 z-drawer flex w-64 flex-col bg-sidebar lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          isMenuOpen ? "translate-x-0 transition-transform" : "-translate-x-full transition-[transform,visibility] max-lg:invisible",
        )}
      >
        <div className="flex items-center justify-between px-5 py-6">
          <Logo tone="light" />
          <IconButton ref={menuCloseRef} icon="close" label="Закрити меню" tone="sidebar" className="lg:hidden" onClick={() => setIsMenuOpen(false)} />
        </div>
        <div className="flex-1 overflow-y-auto pb-4">
          <SidebarNav />
        </div>
        <UserPanel />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-bar sticky top-0 z-sticky flex h-16 items-center gap-3 border-b border-ink-200/70 px-4 sm:px-6">
          <IconButton
            ref={menuToggleRef}
            icon="menuToggle"
            label="Відкрити меню"
            className="lg:hidden"
            aria-expanded={isMenuOpen}
            aria-controls="app-sidebar"
            onClick={() => setIsMenuOpen(true)}
          />
          <Logo className="hidden sm:flex lg:hidden" />
          <div className="flex min-w-0 flex-1 justify-center lg:justify-start">
            <SearchTrigger onOpen={openPalette} />
          </div>
          <NotificationBell />
        </header>
        <main id="main" className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
          <Suspense fallback={<StateMessage kind="loading" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {isPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette onClose={closePalette} />
        </Suspense>
      )}
    </div>
  );
}
