interface ImportMetaEnv {
  /** Base URL of the HomeHelp API, e.g. http://localhost:8080 */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
