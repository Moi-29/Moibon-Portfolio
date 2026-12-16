
import * as React from "react";
import { Link } from "@/lib/router";
import { usePathname, useRouter } from "@/lib/router";
import { Dialog as D } from "radix-ui";
import { Bell, ChevronRight, ExternalLink, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { CONSOLE_NAV, CONSOLE_LABELS } from "./nav";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/primitives";
import { ToastProvider } from "@/components/ui/feedback";
import { CommandSearch } from "./command-search";
import { listNotifications, markNotificationsRead } from "@/api/console";
import { logoutAction } from "@/api/auth";
import { cn, formatRelative } from "@/lib/utils";

type ShellProps = {
  user: { name: string; email: string; role: "ADMIN" | "EDITOR" };
  counts: { inbox: number; notifications: number };
  initialCollapsed: boolean;
  children: React.ReactNode;
};

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({ pathname, collapsed, counts, role, onNavigate }: { pathname: string; collapsed: boolean; counts: ShellProps["counts"]; role: ShellProps["user"]["role"]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Console" className="flex flex-col gap-6 px-3 py-4">
      {CONSOLE_NAV.map((group) => {
        const items = group.items.filter((i) => !i.adminOnly || role === "ADMIN");
        if (!items.length) return null;
        return (
          <div key={group.label}>
            <p className={cn("mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted", collapsed && "sr-only")}>{group.label}</p>
            <ul className="flex flex-col gap-0.5">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                const badge = item.badge === "inbox" && counts.inbox > 0 ? counts.inbox : null;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex h-8 items-center gap-2.5 rounded-sm px-2.5 text-[13px] transition-colors",
                        active ? "bg-ivory/[0.07] text-ivory" : "text-silver hover:bg-ivory/[0.04] hover:text-ivory",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      {active && <span aria-hidden className="absolute -left-3 top-1.5 h-5 w-0.5 rounded-full bg-amber" />}
                      <item.icon className={cn("size-4 shrink-0", active ? "text-amber" : "text-muted group-hover:text-silver")} aria-hidden />
                      <span className={cn("truncate", collapsed && "sr-only")}>{item.label}</span>
                      {badge && (
                        <span className={cn("ml-auto rounded-full bg-amber px-1.5 font-mono text-[10px] leading-4 text-obsidian", collapsed && "absolute right-1 top-0.5 ml-0")}>
                          {badge > 99 ? "99+" : badge}
                          <span className="sr-only"> new</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = parts.map((_, i) => {
    const href = `/${parts.slice(0, i + 1).join("/")}`;
    return { href, label: CONSOLE_LABELS[href] ?? (i === 0 ? "Console" : parts[i] === "new" ? "New" : "Edit") };
  });
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
      <ol className="flex items-center gap-1.5 text-[13px]">
        {crumbs.map((c, i) => (
          <li key={c.href} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden />}
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="truncate text-ivory">{c.label}</span>
            ) : (
              <Link href={c.href} className="truncate text-muted hover:text-ivory">{c.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

type NotificationItem = { id: string; title: string; body: string | null; href: string | null; read: boolean; createdAt: string };

function Notifications({ initialUnread }: { initialUnread: number }) {
  const router = useRouter();
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unread, setUnread] = React.useState(initialUnread);
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => setUnread(initialUnread), [initialUnread]);
  return (
    <Menu
      onOpenChange={async (open) => {
        if (!open) return;
        const res = await listNotifications({});
        if (res.ok) setItems(res.data);
        setLoaded(true);
      }}
    >
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`} className="relative">
          <Bell />
          {unread > 0 && <span aria-hidden className="absolute right-2 top-2 size-1.5 rounded-full bg-amber" />}
        </Button>
      </MenuTrigger>
      <MenuContent className="w-80">
        <div className="flex items-center justify-between px-2.5 py-1.5">
          <MenuLabel className="p-0">Notifications</MenuLabel>
          {unread > 0 && (
            <button
              type="button"
              className="text-xs text-amber underline underline-offset-2"
              onClick={async () => {
                const res = await markNotificationsRead({});
                if (res.ok) {
                  setUnread(0);
                  setItems((p) => p.map((n) => ({ ...n, read: true })));
                  router.refresh();
                }
              }}
            >
              Mark all read
            </button>
          )}
        </div>
        <MenuSeparator />
        {!loaded ? (
          <p className="px-2.5 py-4 text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="px-2.5 py-6 text-center text-sm text-muted">You are all caught up. New contact messages and delivery problems appear here.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {items.map((n) => (
              <MenuItem key={n.id} className="flex-col items-start gap-0.5 py-2" onSelect={() => n.href && router.push(n.href)}>
                <span className="flex w-full items-center gap-2">
                  {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-amber" aria-label="Unread" />}
                  <span className="truncate text-ivory">{n.title}</span>
                </span>
                {n.body && <span className="line-clamp-1 text-xs text-muted">{n.body}</span>}
                <span className="font-mono text-[10px] text-muted">{formatRelative(n.createdAt)}</span>
              </MenuItem>
            ))}
          </div>
        )}
      </MenuContent>
    </Menu>
  );
}

export function ConsoleShell({ user, counts, initialCollapsed, children }: ShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      document.cookie = `console_sidebar=${c ? "open" : "collapsed"}; Path=/admin; Max-Age=31536000; SameSite=Lax`;
      return !c;
    });
  };

  return (
    <ToastProvider>
      <div className="flex min-h-[100dvh] bg-obsidian text-ivory">
        <a href="#console-main" className="sr-only z-50 rounded-sm bg-amber px-3 py-2 text-obsidian focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip to content
        </a>
        {/* Desktop sidebar */}
        <aside className={cn("sticky top-0 hidden h-[100dvh] shrink-0 flex-col border-r border-line bg-graphite/60 transition-[width] duration-200 lg:flex", collapsed ? "w-16" : "w-60")}>
          <div className={cn("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "justify-between px-4")}>
            {!collapsed && (
              <Link href="/admin" className="flex items-center gap-2">
                <span className="display text-lg leading-none text-ivory">Atelier</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted">Console</span>
              </Link>
            )}
            <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <SidebarNav pathname={pathname} collapsed={collapsed} counts={counts} role={user.role} />
          </div>
        </aside>

        {/* Mobile sidebar */}
        <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-obsidian/70 lg:hidden" />
            <D.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line-strong bg-graphite lg:hidden" aria-describedby={undefined}>
              <div className="flex h-14 items-center justify-between border-b border-line px-4">
                <D.Title className="display text-lg">Atelier Console</D.Title>
                <D.Close asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Close menu">
                    <X />
                  </Button>
                </D.Close>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarNav pathname={pathname} collapsed={false} counts={counts} role={user.role} onNavigate={() => setMobileOpen(false)} />
              </div>
            </D.Content>
          </D.Portal>
        </D.Root>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-obsidian/85 px-4 backdrop-blur-md sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <MenuIcon />
            </Button>
            <Breadcrumbs pathname={pathname} />
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex h-8 items-center gap-2 rounded-sm border border-line-strong bg-graphite/60 px-2.5 text-[13px] text-muted hover:border-ivory/25 hover:text-ivory sm:w-56"
              >
                <Search className="size-3.5" aria-hidden />
                <span className="sr-only sm:not-sr-only">Search…</span>
                <kbd className="ml-auto hidden rounded-xs border border-line-strong px-1 font-mono text-[10px] sm:inline">Ctrl K</kbd>
              </button>
              <Notifications initialUnread={counts.notifications} />
              <Button variant="ghost" size="icon" asChild>
                <a href="/" target="_blank" rel="noopener" aria-label="View public site">
                  <ExternalLink />
                </a>
              </Button>
              <Menu>
                <MenuTrigger asChild>
                  <button type="button" className="ml-1 grid size-8 place-items-center rounded-full border border-line-strong bg-surface text-xs font-medium text-ivory hover:border-amber/60" aria-label={`${initials} — account menu`}>
                    {initials}
                  </button>
                </MenuTrigger>
                <MenuContent>
                  <div className="px-2.5 py-2">
                    <p className="text-sm text-ivory">{user.name}</p>
                    <p className="text-xs text-muted">{user.email}</p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-amber">{user.role}</p>
                  </div>
                  <MenuSeparator />
                  <MenuItem asChild>
                    <Link href="/admin/settings#security">Change password</Link>
                  </MenuItem>
                  <MenuItem asChild>
                    <Link href="/admin/security">Sessions & activity</Link>
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem onSelect={() => void logoutAction()}>
                    <LogOut /> Sign out
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          </header>
          <main id="console-main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
        <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </ToastProvider>
  );
}
