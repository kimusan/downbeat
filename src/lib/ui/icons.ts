export type IconName = 'file-plus' | 'folder' | 'save' | 'save-all' | 'export' | 'print'
  | 'zoom-in' | 'zoom-out' | 'search' | 'moon' | 'sun' | 'list-tree' | 'panel'
  | 'close' | 'chevron-down' | 'bold' | 'italic' | 'heading' | 'link' | 'table'
  | 'code' | 'list' | 'check' | 'info'
  | 'kebab' | 'plus' | 'minimize' | 'maximize' | 'restore' | 'logo'
  | 'pencil' | 'split' | 'eye' | 'home';

const PATHS: Record<IconName, string> = {
  'file-plus': '<path d="M4 2h5l4 4v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M9 2v4h4"/><path d="M8 8v4M6 10h4"/>',
  'folder': '<path d="M2 6a1 1 0 0 1 1-1h3.2l1.8-2H13a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/>',
  'save': '<path d="M2 4a1 1 0 0 1 1-1h9.2l2.8 2.8V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z"/><path d="M9 14v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v4"/><path d="M5 3v3a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V3"/>',
  'save-all': '<path d="M3 2h5l2.5 2.5V7"/><path d="M4 6a1 1 0 0 1 1-1h6.2l2.8 2.8V13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M10 14v-3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3"/>',
  'export': '<path d="M8 9V2.5"/><path d="M5.5 5 8 2.5 10.5 5"/><path d="M3 8v4a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8"/>',
  'print': '<path d="M5 7V2.5h6V7"/><path d="M2 8a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v4H2z"/><path d="M5 12v2.5h6V12"/>',
  'zoom-in': '<circle cx="7" cy="7" r="4.5"/><path d="M10.3 10.3 14 14"/><path d="M7 5v4M5 7h4"/>',
  'zoom-out': '<circle cx="7" cy="7" r="4.5"/><path d="M10.3 10.3 14 14"/><path d="M5 7h4"/>',
  'search': '<circle cx="7" cy="7" r="4.5"/><path d="M10.3 10.3 14 14"/>',
  'moon': '<path d="M8 2a4 4 0 0 0 6 6 6 6 0 1 1-6-6z"/>',
  'sun': '<circle cx="8" cy="8" r="3.5"/><path d="M8 1.5v2M8 12.5v2M14.5 8h-2M3.5 8h-2M12.6 3.4 11.2 4.8M4.8 11.2 3.4 12.6M12.6 12.6 11.2 11.2M4.8 4.8 3.4 3.4"/>',
  'list-tree': '<path d="M3 3h9M3 3v10M3 8h2M6 8h6M3 13h2M6 13h6"/>',
  'panel': '<path d="M3 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M6 2v12"/>',
  'close': '<path d="M4 4l8 8M12 4l-8 8"/>',
  'chevron-down': '<path d="M4 6l4 4 4-4"/>',
  'bold': '<path d="M5 2.5v11"/><path d="M5 2.5h3a2.45 2.45 0 0 1 0 4.9H5"/><path d="M5 7.4h3.4a2.8 2.8 0 0 1 0 5.6H5"/>',
  'italic': '<path d="M12.5 2.5h-6"/><path d="M3.5 13.5h6"/><path d="M10 2.5l-4 11"/>',
  'heading': '<path d="M4 2.5v11M12 2.5v11M4 8h8"/>',
  'link': '<path d="M6.7 8.7a3.3 3.3 0 0 0 5 .4l2-2a3.3 3.3 0 1 0-4.7-4.7L7.3 3.4"/><path d="M9.3 7.3a3.3 3.3 0 0 0-5-.4l-2 2a3.3 3.3 0 1 0 4.7 4.7l1-1"/>',
  'table': '<path d="M2.5 3h11v10h-11z"/><path d="M8 3v10M2.5 8h11"/>',
  'code': '<path d="M5.5 4.5 2.5 8l3 3.5"/><path d="M10.5 4.5 13.5 8l-3 3.5"/><path d="M9.7 3.5 6.3 12.5"/>',
  'list': '<path d="M6.5 4h7M6.5 8h7M6.5 12h7"/><path d="M3 4h.01M3 8h.01M3 12h.01"/>',
  'check': '<path d="M3 8.5 6.5 12 13 4.5"/>',
  'info': '<circle cx="8" cy="8" r="6"/><path d="M8 7.5v4"/><path d="M8 5h.01"/>',
  'kebab': '<circle cx="3" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="13" cy="8" r="1" fill="currentColor" stroke="none"/>',
  'plus': '<path d="M8 3v10M3 8h10"/>',
  'minimize': '<path d="M3 8h10"/>',
  'maximize': '<path d="M4.5 3.5h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z"/>',
  'restore': '<path d="M5.5 5.5h6a1 1 0 0 1 1 1v6"/><rect x="3.5" y="3.5" width="8" height="8" rx="1"/>',
  'logo': '<rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="M4 11V5l2.5 3.5L9 5v6"/><path d="M11 5v6"/>',
  'pencil': '<path d="M11.3 2.7a1.6 1.6 0 0 1 2 2L6 12l-3 .7.7-3z"/>',
  'split': '<path d="M2.5 3.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z"/><path d="M8 3.5v9"/>',
  'eye': '<path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="1.6"/>',
  'home': '<path d="M2.5 7 8 3l5.5 4"/><path d="M4 6.8V12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V6.8"/>'
};

export function icon(name: IconName): string {
  return `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}
