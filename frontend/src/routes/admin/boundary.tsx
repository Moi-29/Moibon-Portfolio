import { isRouteErrorResponse, useRevalidator, useRouteError } from "react-router";
import ConsoleError from "./console-error";
import ConsoleNotFound from "./console-not-found";

/** Console pages: 404 → "Not found" inside the shell; other errors → the console error panel. */
export function ConsoleBoundary() {
  const error = useRouteError();
  const revalidator = useRevalidator();
  if (isRouteErrorResponse(error) && error.status === 404) return <ConsoleNotFound />;
  const err = error instanceof Error ? error : new Error(isRouteErrorResponse(error) ? String(error.data) : "Unknown error");
  return <ConsoleError error={err} reset={() => void revalidator.revalidate()} />;
}
