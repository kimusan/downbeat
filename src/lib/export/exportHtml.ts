import appCss from '../../app.css?inline';
import previewCss from '../preview/preview.css?inline';
import katexCss from 'katex/dist/katex.min.css?inline';
import { renderMarkdown } from '../preview/pipeline';

const BASE_CSS = `
html { background: var(--preview-bg, #ffffff); }
.export {
  max-width: 900px;
  margin: 0 auto;
}
`;

export async function toStandaloneHtml(
  text: string,
  theme: 'light' | 'dark',
  customCss?: string,
): Promise<string> {
  const body = await renderMarkdown(text, { theme });
  return `<!doctype html>
<html lang="en" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Export</title>
<style>
${appCss}
${previewCss}
${katexCss}
${BASE_CSS}
${customCss ?? ''}
</style>
</head>
<body class="preview export">
${body}
</body>
</html>
`;
}
