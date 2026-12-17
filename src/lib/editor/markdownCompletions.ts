// Markdown snippets for the editor's autocomplete: short prefixes expand to
// the syntax the preview renders, with Monaco snippet placeholders so Tab
// jumps through the blanks. Downbeat-specific syntax (![[embeds]], mermaid
// fences, $$ math) is included alongside plain GFM.

export interface MdSnippet {
  label: string;
  detail: string;
  // Monaco InsertAsSnippet syntax: ${1:placeholder}, \n for new lines.
  insertText: string;
}

export const MD_SNIPPETS: MdSnippet[] = [
  { label: 'h1', detail: 'Heading 1', insertText: '# ${1:heading}' },
  { label: 'h2', detail: 'Heading 2', insertText: '## ${1:heading}' },
  { label: 'h3', detail: 'Heading 3', insertText: '### ${1:heading}' },
  { label: 'h4', detail: 'Heading 4', insertText: '#### ${1:heading}' },
  { label: 'h5', detail: 'Heading 5', insertText: '##### ${1:heading}' },
  { label: 'h6', detail: 'Heading 6', insertText: '###### ${1:heading}' },
  { label: 'bold', detail: '**bold**', insertText: '**${1:text}**' },
  { label: 'bullet', detail: 'Bullet list', insertText: '- ${1:item}' },
  { label: 'code', detail: 'Inline code', insertText: '`${1:code}`' },
  { label: 'codeblock', detail: 'Fenced code block', insertText: '```${1:language}\n${2:code}\n```' },
  { label: 'embed', detail: 'Embed another note', insertText: '![[${1:file}]]' },
  { label: 'footnote', detail: 'Footnote definition', insertText: '[^${1:id}]: ${2:note}' },
  { label: 'image', detail: '![image](url)', insertText: '![${1:alt}](${2:url})' },
  { label: 'italic', detail: '*italic*', insertText: '*${1:text}*' },
  { label: 'link', detail: '[link](url)', insertText: '[${1:text}](${2:url})' },
  { label: 'math', detail: 'Math block (KaTeX)', insertText: '$$\n${1:expression}\n$$' },
  { label: 'mermaid', detail: 'Mermaid diagram', insertText: '```mermaid\n${1:graph}\n```' },
  { label: 'numbered', detail: 'Numbered list', insertText: '1. ${1:item}' },
  { label: 'quote', detail: 'Blockquote', insertText: '> ${1:text}' },
  { label: 'rule', detail: 'Horizontal rule', insertText: '---\n${1:}' },
  { label: 'strikethrough', detail: '~~strikethrough~~', insertText: '~~${1:text}~~' },
  { label: 'table', detail: 'Table', insertText: '| ${1:column} | ${2:column} |\n| --- | --- |\n| ${3:cell} | ${4:cell} |' },
  { label: 'task', detail: 'Task list item', insertText: '- [ ] ${1:task}' },
  { label: 'taskdone', detail: 'Completed task', insertText: '- [x] ${1:task}' },
];

// Case-insensitive prefix match over the palette; the empty prefix (Ctrl+Space)
// returns everything so the widget doubles as a snippet browser.
export function snippetsForPrefix(prefix: string): MdSnippet[] {
  const p = prefix.toLowerCase();
  return MD_SNIPPETS.filter((s) => s.label.toLowerCase().startsWith(p)).sort((a, b) =>
    a.label.localeCompare(b.label),
  );
}
