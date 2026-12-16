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
import { AuthLayout } from "./routes/admin/auth-layout";
import { LoginPage, loginLoader } from "./routes/admin/login";
import { ForgotPasswordPage } from "./routes/admin/forgot-password";
import { ResetPasswordPage } from "./routes/admin/reset-password";
import { ConsoleLayout, consoleLayoutLoader } from "./routes/admin/console-layout";
import { ConsoleBoundary } from "./routes/admin/boundary";
import * as overview from "./routes/admin/overview";
import * as projects from "./routes/admin/projects";
import * as projectNew from "./routes/admin/project-new";
import * as projectEdit from "./routes/admin/project-edit";
import * as profile from "./routes/admin/profile";
import * as experience from "./routes/admin/experience";
import * as education from "./routes/admin/education";
import * as skills from "./routes/admin/skills";
import * as credentials from "./routes/admin/credentials";
import * as services from "./routes/admin/services";
import * as testimonials from "./routes/admin/testimonials";
import * as pages from "./routes/admin/pages";
import * as media from "./routes/admin/media";
import * as inbox from "./routes/admin/inbox";
import * as analytics from "./routes/admin/analytics";
import * as seo from "./routes/admin/seo";
import * as navigation from "./routes/admin/navigation";
import * as settings from "./routes/admin/settings";
import * as security from "./routes/admin/security";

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
        element: <AuthLayout />,
        children: [
          { path: "login", loader: loginLoader, element: <LoginPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          { path: "reset-password", element: <ResetPasswordPage /> },
        ],
      },
      {
        id: "console",
        path: "/admin",
        loader: consoleLayoutLoader,
        element: <ConsoleLayout />,
        // Pages share one boundary rendered inside the console shell.
        children: [
          {
            errorElement: <ConsoleBoundary />,
            children: [
              { index: true, loader: overview.loader, handle: overview.handle, element: <overview.OverviewPage /> },
              { path: "projects", loader: projects.loader, handle: projects.handle, element: <projects.ProjectsPage /> },
              { path: "projects/new", loader: projectNew.loader, handle: projectNew.handle, element: <projectNew.NewProjectPage /> },
              { path: "projects/:id", loader: projectEdit.loader, handle: projectEdit.handle, element: <projectEdit.EditProjectPage /> },
              { path: "profile", loader: profile.loader, handle: profile.handle, element: <profile.ProfilePage /> },
              { path: "experience", loader: experience.loader, handle: experience.handle, element: <experience.ExperiencePage /> },
              { path: "education", loader: education.loader, handle: education.handle, element: <education.EducationPage /> },
              { path: "skills", loader: skills.loader, handle: skills.handle, element: <skills.SkillsAdminPage /> },
              { path: "credentials", loader: credentials.loader, handle: credentials.handle, element: <credentials.CredentialsPage /> },
              { path: "services", loader: services.loader, handle: services.handle, element: <services.ServicesPage /> },
              { path: "testimonials", loader: testimonials.loader, handle: testimonials.handle, element: <testimonials.TestimonialsPage /> },
              { path: "pages", loader: pages.loader, handle: pages.handle, element: <pages.PagesPage /> },
              { path: "media", loader: media.loader, handle: media.handle, element: <media.MediaPage /> },
              { path: "inbox", loader: inbox.loader, handle: inbox.handle, element: <inbox.InboxPage /> },
              { path: "analytics", loader: analytics.loader, handle: analytics.handle, element: <analytics.AnalyticsPage /> },
              { path: "seo", loader: seo.loader, handle: seo.handle, element: <seo.SeoPage /> },
              { path: "navigation", loader: navigation.loader, handle: navigation.handle, element: <navigation.NavigationPage /> },
              { path: "settings", loader: settings.loader, handle: settings.handle, element: <settings.SettingsPage /> },
              { path: "security", loader: security.loader, handle: security.handle, element: <security.SecurityPage /> },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundRoute /> },
    ],
  },
]);
