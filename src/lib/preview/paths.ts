// Resolve a wikilink/embed target against the current document's directory,
// adding a .md extension when the target has none.
export function resolveTargetPath(basePath: string | null, target: string): string {
  const t = target.trim();
  const withExt = /\.(md|markdown)$/i.test(t) ? t : `${t}.md`;
  if (!basePath) return withExt;
  const dir = basePath.replace(/[^\\/]+$/, ''); // strip the file name
  return `${dir}${withExt}`;
}
