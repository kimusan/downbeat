import { TabModel } from './TabModel.svelte';

export interface TabInfo {
  path: string | null;
  view: string;
  ratio: number;
  active: boolean;
  cursor: { line: number; col: number };
  isExternal: boolean;
}

export class TabsStore {
  tabs = $state<TabModel[]>([]);
  active = $state<TabModel | null>(null);
  dirty = $derived(this.tabs.some((t) => t.dirty));

  constructor(private deps: { readFile: (p: string) => Promise<string> }) {}

  async open(path: string): Promise<TabModel> {
    const existing = this.tabs.find((t) => t.path === path);
    if (existing) { this.active = existing; return existing; }
    const content = await this.deps.readFile(path);
    const tab = new TabModel({ path, content });
    this.tabs.push(tab);
    this.active = tab;
    return tab;
  }

  newUntitled(): TabModel {
    const tab = new TabModel({});
    this.tabs.push(tab);
    this.active = tab;
    return tab;
  }

  setActive(tab: TabModel): void {
    this.active = tab;
  }

  async close(tab: TabModel): Promise<boolean> {
    // The dirty guard (ask) is the caller's job; App checks tab.dirty and
    // asks before invoking close. Here we just remove and dispose.
    const idx = this.tabs.indexOf(tab);
    if (idx < 0) return false;
    tab.dispose();
    this.tabs = this.tabs.filter((t) => t !== tab);
    if (this.active === tab) {
      this.active = this.tabs[idx] ?? this.tabs[idx - 1] ?? null;
    }
    return true;
  }

  anyDirty(): boolean {
    return this.tabs.some((t) => t.dirty);
  }

  snapshot(): TabInfo[] {
    return this.tabs.map((t) => ({
      path: t.path,
      view: t.view,
      ratio: t.ratio,
      active: t === this.active,
      cursor: t.getCursor(),
      isExternal: t.isExternal,
    }));
  }

  async load(paths: string[], opts: { active?: string } = {}): Promise<void> {
    for (const p of paths) {
      if (!p) continue;
      try { await this.open(p); } catch { /* skip unreadable files */ }
    }
    if (opts.active) {
      const a = this.tabs.find((t) => t.path === opts.active);
      if (a) this.active = a;
    }
  }

  dispose(): void {
    for (const t of this.tabs) t.dispose();
    this.tabs = [];
    this.active = null;
  }
}
