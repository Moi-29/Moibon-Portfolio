import { isRouteErrorResponse, useRevalidator, useRouteError } from "react-router";
import NotFound from "./not-found";
import SiteError from "../site/site-error";
import GlobalError from "./global-error";
import { applyMeta } from "@/components/site/meta";
import * as React from "react";

function useNotFoundTitle(active: boolean) {
  React.useEffect(() => {
    if (active) applyMeta({ title: "Not found", robots: "noindex" });
  }, [active]);
}

/** Public routes: 404 → the standalone not-found page; anything else → "Signal lost". */
export function SiteBoundary() {
  const error = useRouteError();
  const revalidator = useRevalidator();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  useNotFoundTitle(notFound);
  if (notFound) return <NotFound />;
  return <SiteError error={error as Error} reset={() => void revalidator.revalidate()} />;
}

/** Unmatched URLs anywhere. */
export function NotFoundRoute() {
  useNotFoundTitle(true);
  return <NotFound />;
}

/** Last-resort boundary at the root. */
export function RootBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundRoute />;
  return <GlobalError error={error as Error} reset={() => window.location.reload()} />;
}
