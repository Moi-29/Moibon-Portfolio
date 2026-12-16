import {
  Activity,
  BarChart3,
  Briefcase,
  FileText,
  FolderKanban,
  GraduationCap,
  Images,
  Inbox,
  LayoutDashboard,
  Link2,
  MessageSquareQuote,
  Award,
  Search,
  Settings,
  Sparkles,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type ConsoleNavItem = { href: string; label: string; icon: LucideIcon; badge?: "inbox"; adminOnly?: boolean };
export type ConsoleNavGroup = { label: string; items: ConsoleNavItem[] };

export const CONSOLE_NAV: ConsoleNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/inbox", label: "Contact messages", icon: Inbox, badge: "inbox" },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/profile", label: "Profile", icon: UserRound },
      { href: "/admin/projects", label: "Projects", icon: FolderKanban },
      { href: "/admin/experience", label: "Experience", icon: Briefcase },
      { href: "/admin/education", label: "Education", icon: GraduationCap },
      { href: "/admin/skills", label: "Skills", icon: Sparkles },
      { href: "/admin/credentials", label: "Certifications & awards", icon: Award },
      { href: "/admin/services", label: "Services", icon: Wrench },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
      { href: "/admin/pages", label: "Pages & content", icon: FileText },
    ],
  },
  { label: "Assets", items: [{ href: "/admin/media", label: "Media library", icon: Images }] },
  {
    label: "Site",
    items: [
      { href: "/admin/navigation", label: "Navigation", icon: Link2, adminOnly: true },
      { href: "/admin/seo", label: "SEO", icon: Search, adminOnly: true },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
  { label: "Security", items: [{ href: "/admin/security", label: "Activity & sessions", icon: Activity }] },
];

export const CONSOLE_LABELS: Record<string, string> = Object.fromEntries(CONSOLE_NAV.flatMap((g) => g.items.map((i) => [i.href, i.label])));
