import { createBrowserRouter, Outlet, ScrollRestoration } from "react-router";
import { RootBoundary, SiteBoundary, NotFoundRoute } from "./routes/shared/boundaries";
import { SiteLayout, siteLayoutLoader } from "./routes/site/layout";
import { HomePage, homeLoader } from "./routes/site/home";

function Root() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

/** Same URL structure as before: public site at /, console at /admin. */
export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RootBoundary />,
    HydrateFallback: () => <div role="status" aria-label="Loading" className="fixed inset-x-0 top-0 h-0.5 animate-pulse bg-amber" />,
    children: [
      {
        id: "site",
        path: "/",
        loader: siteLayoutLoader,
        element: <SiteLayout />,
        errorElement: <SiteBoundary />,
        children: [
          { index: true, loader: homeLoader, element: <HomePage /> },
          { path: "about", lazy: () => import("./routes/site/about").then((m) => ({ loader: m.aboutLoader, Component: m.AboutPage })) },
          { path: "projects", lazy: () => import("./routes/site/projects").then((m) => ({ loader: m.projectsLoader, Component: m.ProjectsPage })) },
          { path: "projects/:slug", lazy: () => import("./routes/site/project").then((m) => ({ loader: m.projectLoader, Component: m.ProjectPage })) },
          { path: "experience", lazy: () => import("./routes/site/experience").then((m) => ({ loader: m.experienceLoader, Component: m.ExperiencePage })) },
          { path: "skills", lazy: () => import("./routes/site/skills").then((m) => ({ loader: m.skillsLoader, Component: m.SkillsPage })) },
          { path: "contact", lazy: () => import("./routes/site/contact").then((m) => ({ loader: m.contactLoader, Component: m.ContactPage })) },
        ],
      },
      {
        path: "/admin",
        lazy: () => import("./routes/admin/auth-layout").then((m) => ({ Component: m.AuthLayout })),
        children: [
          {
            path: "login",
            lazy: () => import("./routes/admin/login").then((m) => ({ loader: m.loginLoader, Component: m.LoginPage })),
          },
          {
            path: "forgot-password",
            lazy: () => import("./routes/admin/forgot-password").then((m) => ({ Component: m.ForgotPasswordPage })),
          },
          {
            path: "reset-password",
            lazy: () => import("./routes/admin/reset-password").then((m) => ({ Component: m.ResetPasswordPage })),
          },
        ],
      },
      {
        id: "console",
        path: "/admin",
        lazy: () => import("./routes/admin/console-layout").then((m) => ({ loader: m.consoleLayoutLoader, Component: m.ConsoleLayout })),
        children: [
          {
            lazy: () => import("./routes/admin/boundary").then((m) => ({ errorElement: <m.ConsoleBoundary /> })),
            children: [
              { index: true, lazy: () => import("./routes/admin/overview").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.OverviewPage })) },
              { path: "projects", lazy: () => import("./routes/admin/projects").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.ProjectsPage })) },
              { path: "projects/new", lazy: () => import("./routes/admin/project-new").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.NewProjectPage })) },
              { path: "projects/:id", lazy: () => import("./routes/admin/project-edit").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.EditProjectPage })) },
              { path: "profile", lazy: () => import("./routes/admin/profile").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.ProfilePage })) },
              { path: "experience", lazy: () => import("./routes/admin/experience").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.ExperiencePage })) },
              { path: "education", lazy: () => import("./routes/admin/education").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.EducationPage })) },
              { path: "skills", lazy: () => import("./routes/admin/skills").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.SkillsAdminPage })) },
              { path: "credentials", lazy: () => import("./routes/admin/credentials").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.CredentialsPage })) },
              { path: "services", lazy: () => import("./routes/admin/services").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.ServicesPage })) },
              { path: "testimonials", lazy: () => import("./routes/admin/testimonials").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.TestimonialsPage })) },
              { path: "pages", lazy: () => import("./routes/admin/pages").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.PagesPage })) },
              { path: "media", lazy: () => import("./routes/admin/media").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.MediaPage })) },
              { path: "inbox", lazy: () => import("./routes/admin/inbox").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.InboxPage })) },
              { path: "analytics", lazy: () => import("./routes/admin/analytics").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.AnalyticsPage })) },
              { path: "seo", lazy: () => import("./routes/admin/seo").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.SeoPage })) },
              { path: "navigation", lazy: () => import("./routes/admin/navigation").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.NavigationPage })) },
              { path: "settings", lazy: () => import("./routes/admin/settings").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.SettingsPage })) },
              { path: "security", lazy: () => import("./routes/admin/security").then((m) => ({ loader: m.loader, handle: m.handle, Component: m.SecurityPage })) },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundRoute /> },
    ],
  },
]);
