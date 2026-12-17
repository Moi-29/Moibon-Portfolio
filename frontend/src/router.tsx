import { createBrowserRouter, Outlet, ScrollRestoration } from "react-router";
import { RootBoundary, SiteBoundary, NotFoundRoute } from "./routes/shared/boundaries";
import { SiteLayout, siteLayoutLoader } from "./routes/site/layout";
import { HomePage, homeLoader } from "./routes/site/home";
import { AboutPage, aboutLoader } from "./routes/site/about";
import { ProjectsPage, projectsLoader } from "./routes/site/projects";
import { ProjectPage, projectLoader } from "./routes/site/project";
import { ExperiencePage, experienceLoader } from "./routes/site/experience";
import { SkillsPage, skillsLoader } from "./routes/site/skills";
import { ContactPage, contactLoader } from "./routes/site/contact";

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
    HydrateFallback: () => null,
    children: [
      {
        id: "site",
        path: "/",
        loader: siteLayoutLoader,
        element: <SiteLayout />,
        errorElement: <SiteBoundary />,
        children: [
          { index: true, loader: homeLoader, element: <HomePage /> },
          { path: "about", loader: aboutLoader, element: <AboutPage /> },
          { path: "projects", loader: projectsLoader, element: <ProjectsPage /> },
          { path: "projects/:slug", loader: projectLoader, element: <ProjectPage /> },
          { path: "experience", loader: experienceLoader, element: <ExperiencePage /> },
          { path: "skills", loader: skillsLoader, element: <SkillsPage /> },
          { path: "contact", loader: contactLoader, element: <ContactPage /> },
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
