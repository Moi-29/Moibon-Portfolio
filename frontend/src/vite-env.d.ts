/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the Express API, e.g. https://api.example.com. Empty = same origin (proxied). */
  readonly VITE_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
