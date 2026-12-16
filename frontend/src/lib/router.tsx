import * as React from "react";
import { Link as RRLink, useLocation, useNavigate, useRevalidator, useSearchParams as useRRSearchParams } from "react-router";

/**
 * Navigation primitives with the same call signatures the UI already uses
 * (`<Link href>`, `useRouter().push/replace/refresh`, `usePathname`, `useSearchParams`),
 * implemented on React Router. Keeps every component's behaviour and markup unchanged.
 */
type LinkProps = Omit<React.ComponentProps<"a">, "href"> & {
  href: string;
  /** `false` keeps the scroll position (no scroll-to-top). */
  scroll?: boolean;
  replace?: boolean;
  prefetch?: boolean;
};

const EXTERNAL = /^(https?:)?\/\/|^mailto:|^tel:/i;

export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link({ href, scroll, replace, prefetch: _prefetch, ...rest }, ref) {
  if (EXTERNAL.test(href) || href.startsWith("#")) return <a ref={ref} href={href} {...rest} />;
  const hasHash = href.includes("#");
  return <RRLink ref={ref} to={href} replace={replace} preventScrollReset={hasHash || scroll === false} {...rest} />;
});

export function useRouter() {
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  return React.useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => void navigate(href, { preventScrollReset: opts?.scroll === false }),
      replace: (href: string, opts?: { scroll?: boolean }) => void navigate(href, { replace: true, preventScrollReset: opts?.scroll === false }),
      /** Re-runs the active route loaders (fresh data from the API) without a navigation. */
      refresh: () => void revalidator.revalidate(),
      back: () => void navigate(-1),
      prefetch: () => {},
    }),
    [navigate, revalidator],
  );
}

export function usePathname() {
  return useLocation().pathname;
}

/** Read-only search params (like the URL's), reactive to navigation. */
export function useSearchParams(): URLSearchParams {
  return useRRSearchParams()[0];
}
