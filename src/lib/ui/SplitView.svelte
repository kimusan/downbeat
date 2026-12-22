<script lang="ts">
  import { untrack } from 'svelte';
  import { renderMarkdown } from '../preview/pipeline';
  import { setEditorTheme, type EditorTheme } from '../editor/monacoSetup';
  import type { TabModel } from '../tabs/TabModel.svelte';
  import './preview-bridge.css';
  import { flipTaskLine } from '../preview/taskFlip';
  import { lineDiff } from '../editor/lineDiff';
  import type * as monaco from 'monaco-editor';
  import { topForLine, prepareStamps, spanAtOffset, spanForLine, type LineStamp } from '../sync/sync';
  import Lightbox from './Lightbox.svelte';
  import Toc from './Toc.svelte';
  import EditorToolbar from './EditorToolbar.svelte';
  import { foldRanges, isHiddenLine, type FoldHeading } from './fold';
  import { clampRatio } from './splitRatio';

  let {
    model,
    theme,
    contentZoom,
    customCss,
    onZoomBy,
    showToc,
    onTocSelect,
    onOpenTarget,
    resolveEmbed,
    onBold = () => {},
    onItalic = () => {},
    onHeading = () => {},
    onLink = () => {},
    onList = () => {},
    onCode = () => {},
    onTable = () => {},
    onRatio = () => {},
  } = $props<{
    model: TabModel;
    theme: EditorTheme;
    contentZoom: number;
    customCss: string;
    onZoomBy: (delta: number) => void;
    showToc: boolean;
    onTocSelect: (line: number) => void;
    onOpenTarget: (target: string) => void;
    resolveEmbed: (target: string) => Promise<string | null>;
    onBold?: () => void;
    onItalic?: () => void;
    onHeading?: () => void;
    onLink?: () => void;
    onList?: () => void;
    onCode?: () => void;
    onTable?: () => void;
    onRatio?: (ratio: number) => void;
  }>();

  let editorEl = $state<HTMLDivElement | null>(null);
  let previewEl = $state<HTMLElement | null>(null);
  let previewHtml = $state('');
  let lightboxSrc = $state<string | null>(null);
  let tocItems = $state<{ line: number; text: string; level: number }[]>([]);
  let activeLine = $state<number | null>(null);
  let foldedLines = $state<Set<number>>(new Set());
  // Lines currently hidden by folding. Plain (non-$state) let: it is a cache
  // for refreshStamps, recomputed by applyFolding, not observed by Svelte.
  let hiddenLines: Set<number> = new Set();
  let lastFoldedContent = '';
  // The previewHtml the TOC was last computed from. applyFolding() reads the
  // $state foldedLines, so this effect depends on it and re-runs on every
  // fold toggle; without a guard the re-run re-reads heading textContent
  // after the +/− marker is injected and pollutes every TOC entry.
  let lastTocHtml = '';

  const previewVisible = $derived(model.view === 'split' || model.view === 'preview');
  const editorVisible = $derived(model.view === 'split' || model.view === 'editor');

  let renderSeq = 0;
  let renderTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void model.content;
    void theme;
    void previewVisible;
    clearTimeout(renderTimer);
    const seq = ++renderSeq;
    renderTimer = setTimeout(async () => {
      if (!previewVisible) return;
      try {
        const html = await renderMarkdown(model.content, { theme, resolveEmbed });
        if (seq === renderSeq) previewHtml = html;
      } catch {
        // Leave the last successful render in place.
      }
    }, 100);
    return () => clearTimeout(renderTimer);
  });

  $effect(() => { void model.view; if (model.editor) model.editor.layout(); });

  // Adopt the model's editor into this element. The model creates the Monaco
  // instance once; switching tabs binds a different model to the same host,
  // disposing the previous model's editor in its cleanup. `m` is captured
  // because the cleanup runs AFTER the `model` prop has been updated to the
  // new tab; using the prop directly there would dispose the NEW model and
  // leak the old Monaco editor.
  //
  // The adoption itself runs untracked: the effect writes m.editorEl and
  // m.editor and (via ensureEditor) reads them back in the same run. Tracked,
  // that is a write-then-read of its own dependency — every run looks stale,
  // cleanup nulls the state, the body re-writes it, and the effect
  // ping-pongs until Svelte's update-depth limit kills it (then repeats on
  // the next external nudge). Untracked, the only real dependencies are
  // `model` and the host element, which is the intended trigger set.
  $effect(() => {
    const m = model;
    const el = editorEl;
    if (!el) return;
    let scrollSub: { dispose(): void } | undefined;
    untrack(() => {
      m.editorEl = el;
      m.ensureEditor();
      scrollSub = m.editor?.onDidScrollChange(onEditorScroll);
    });
    return () => {
      scrollSub?.dispose();
      untrack(() => {
        m.editorEl = null;
        m.detach();
      });
    };
  });

  $effect(() => {
    void previewEl;
    if (previewEl) previewEl.addEventListener('scroll', onPreviewScroll, { passive: true });
    if (previewEl) previewEl.addEventListener('click', onPreviewClick);
    if (previewEl) previewEl.addEventListener('wheel', onPreviewWheel, { passive: false });
    return () => {
      previewEl?.removeEventListener('scroll', onPreviewScroll);
      previewEl?.removeEventListener('click', onPreviewClick);
      previewEl?.removeEventListener('wheel', onPreviewWheel);
    };
  });

  let mermaidModule: Promise<typeof import('mermaid')> | null = null;
  $effect(() => {
    void previewHtml;
    void theme;
    if (!previewVisible) return;
    const nodes = previewEl?.querySelectorAll<HTMLElement>('.mermaid');
    if (!nodes || nodes.length === 0) return;
    if (!mermaidModule) mermaidModule = import('mermaid');
    void mermaidModule.then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, theme: theme === 'dark' ? 'dark' : 'default' });
      return mermaid.run({ nodes: Array.from(nodes) });
    }).catch(() => { /* leave the source text visible on error */ });
  });

  $effect(() => {
    void previewHtml;
    if (model.content !== lastFoldedContent) {
      foldedLines = new Set();
      hiddenLines = new Set();
      lastFoldedContent = model.content;
    }
    refreshStamps();
    if (!previewEl) return;
    if (previewHtml !== lastTocHtml) {
      lastTocHtml = previewHtml;
      tocItems = [];
      previewEl.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6').forEach((h) => {
        const line = Number(h.dataset.line);
        if (Number.isFinite(line)) tocItems.push({ line, text: h.textContent?.trim() ?? '', level: Number(h.tagName[1]) });
      });
    }
    applyFolding();
  });

  // Keep the monaco model value in sync with external content sets.
  $effect(() => {
    void model.content;
    const e = model.editor;
    if (e && e.getValue() !== model.content) e.setValue(model.content);
  });

  $effect(() => { void theme; setEditorTheme(theme); });

  // User CSS: a single element in the document head so the preview (and page)
  // pick up the custom rules. Created on first use, removed when the CSS is cleared.
  $effect(() => {
    void customCss;
    const el = document.getElementById('db-custom-css');
    if (!customCss) {
      el?.remove();
      return;
    }
    if (el) {
      el.textContent = customCss;
      return;
    }
    const style = document.createElement('style');
    style.id = 'db-custom-css';
    style.textContent = customCss;
    document.head.appendChild(style);
  });

  // --- scroll sync ---
  // A transient guard suppresses the scroll event our own programmatic scroll
  // produces on the other pane, so the panes do not chase each other. It is
  // deliberately NOT a sticky "last driver" latch: with a latch, the first
  // editor scroll would set driver='editor' and onPreviewScroll would early-
  // return forever, permanently disabling preview->editor sync. Clearing the
  // guard after a short window restores whichever pane the user scrolls next.
  let editorProgrammatic = false;
  let previewProgrammatic = false;
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  const SYNC_DEBOUNCE = 60;
  const GUARD_MS = 80;

  // Preview block stamps, kept in sync whenever the preview re-renders or the
  // document loads. Recomputed here (not cached across renders) because block
  // offsetTops change when content changes.
  let byTop: LineStamp[] = [];
  let byLine: LineStamp[] = [];

  function refreshStamps() {
    if (!previewEl) { byTop = []; byLine = []; return; }
    const raw: LineStamp[] = [];
    previewEl.querySelectorAll<HTMLElement>('[data-line]').forEach((el) => {
      const line = Number(el.dataset.line);
      if (!Number.isFinite(line)) return;
      if (hiddenLines.has(line)) return;   // folded: no valid offset
      raw.push({ line, top: el.offsetTop });
    });
    const { byTop: t, byLine: l } = prepareStamps(raw);
    byTop = t;
    byLine = l;
  }

  function applyFolding() {
    if (!previewEl) return;
    const heads: FoldHeading[] = [];
    previewEl.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6').forEach((h) => {
      const line = Number(h.dataset.line);
      if (Number.isFinite(line)) heads.push({ line, level: Number(h.tagName[1]) });
    });
    const ranges = foldRanges(heads, [...foldedLines]);
    hiddenLines = new Set();
    previewEl.querySelectorAll<HTMLElement>('[data-line]').forEach((el) => {
      const line = Number(el.dataset.line);
      if (!Number.isFinite(line)) return;
      const hidden = isHiddenLine(line, ranges);
      if (hidden) hiddenLines.add(line);
      el.style.display = hidden ? 'none' : '';
    });
    previewEl.querySelectorAll<HTMLElement>('.fold-marker').forEach((mk) => mk.remove());
    heads.forEach((h) => {
      const el = previewEl!.querySelector<HTMLElement>(`h[data-line="${h.line}"]`);
      if (!el) return;
      const folded = foldedLines.has(h.line);
      const mk = document.createElement('span');
      mk.className = 'fold-marker';
      mk.textContent = folded ? '+' : '−';
      mk.onclick = () => {
        const next = new Set(foldedLines);
        if (next.has(h.line)) next.delete(h.line); else next.add(h.line);
        foldedLines = next;
      };
      el.prepend(mk);
    });
    refreshStamps();
  }

  function editorLineAtTop(): number {
    if (!model.editor) return 1;
    const ranges = model.editor.getVisibleRanges();
    return ranges.length > 0 ? ranges[0].startLineNumber : 1;
  }

  function clampScrollTop(el: HTMLElement, top: number): number {
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    return Math.min(Math.max(0, top), max);
  }

  function headingAtOrBefore(line: number): number | null {
    const at = tocItems.reduce((acc, h) => (h.line <= line ? h.line : acc), 0);
    return at || null;
  }

  function scrollToTocLine(line: number) {
    if (!previewEl) return;
    refreshStamps();
    previewProgrammatic = true;
    previewEl.scrollTop = clampScrollTop(previewEl, topForLine(byLine, line));
    setTimeout(() => { previewProgrammatic = false; }, GUARD_MS);
  }

  function syncEditorToPreview() {
    if (!model.editor || !previewEl) return;
    refreshStamps();
    const ed = model.editor;
    const line = editorLineAtTop();
    const { line: blockLine, nextLine } = spanForLine(byLine, line);
    // How far the editor has scrolled through the block span, applied to
    // the preview's matching span so mid-paragraph stays mid-paragraph.
    let target = topForLine(byLine, blockLine);
    if (nextLine !== null) {
      const yStart = ed.getTopForLineNumber(blockLine);
      const yEnd = ed.getTopForLineNumber(nextLine);
      const top = ed.getScrollTop();
      const frac = yEnd > yStart
        ? Math.min(1, Math.max(0, (top - yStart) / (yEnd - yStart)))
        : 0;
      const nextTop = topForLine(byLine, nextLine);
      target += frac * (nextTop - target);
    }
    previewProgrammatic = true;
    previewEl.scrollTop = clampScrollTop(previewEl, target);
    activeLine = headingAtOrBefore(line);
    setTimeout(() => { previewProgrammatic = false; }, GUARD_MS);
  }

  function syncPreviewToEditor() {
    if (!model.editor || !previewEl) return;
    refreshStamps();
    const ed = model.editor;
    const { line, nextLine, frac } = spanAtOffset(byTop, previewEl.scrollTop);
    // Lerp the fraction across the same content span in editor coordinates
    // so a position mid-paragraph maps to mid-paragraph, not the block top.
    let y = ed.getTopForLineNumber(line);
    if (nextLine !== null) {
      y += frac * (ed.getTopForLineNumber(nextLine) - y);
    }
    const top = ed.getScrollTop();
    const bottom = top + ed.getLayoutInfo().height;
    editorProgrammatic = true;
    // Move only when the target is off screen. This deliberately departs
    // from the old revealRangeNearTopIfOutsideViewport semantics: the check
    // is point-based (not whole-line box) and an off-screen target lands
    // flush at the viewport top rather than ~20% down, because a gap here
    // would be re-mapped on the next editor-originated sync and reintroduce
    // the small reverse-sync jump this code exists to prevent. Instant
    // (setScrollTop), never animated: an animated programmatic scroll
    // outlives the GUARD_MS window and its trailing scroll events would
    // look like user scrolling and yank the pane the user is scrolling.
    if (y < top || y > bottom) ed.setScrollTop(y);
    activeLine = headingAtOrBefore(line);
    setTimeout(() => { editorProgrammatic = false; }, GUARD_MS);
  }

  function onEditorScroll() {
    if (editorProgrammatic) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncEditorToPreview, SYNC_DEBOUNCE);
  }

  function onPreviewScroll() {
    if (previewProgrammatic) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncPreviewToEditor, SYNC_DEBOUNCE);
  }

  function onPreviewClick(e: MouseEvent) {
    // Task checkbox: flip the marker on the exact source line. preventDefault
    // stops the native toggle so ours (with undo and dirty tracking) wins.
    const cb = e.target as HTMLElement | null;
    if (cb instanceof HTMLInputElement && cb.type === 'checkbox') {
      e.preventDefault();
      const li = cb.closest('li[data-task-line]');
      const lineNo = Number(li?.getAttribute('data-task-line'));
      if (li && Number.isFinite(lineNo) && lineNo > 0) flipTaskAt(lineNo);
      return;
    }
    const a = (e.target as HTMLElement | null)?.closest?.('a[data-wikilink]');
    if (a instanceof HTMLAnchorElement) {
      e.preventDefault();
      const target = a.dataset.wikilink;
      if (target) onOpenTarget(target);
      return;
    }
    const el = (e.target as HTMLElement | null)?.closest?.('img');
    if (el && el instanceof HTMLImageElement && el.src) lightboxSrc = el.src;
  }

  // Apply a task-marker flip to one 1-based source line. Through the Monaco
  // model when an editor exists (undo, dirty tracking, the content-change
  // pipeline re-render the preview); direct content mutation in preview-only
  // view, where no editor is mounted.
  function flipTaskAt(lineNo: number): void {
    const old = model.content.split('\n')[lineNo - 1] ?? '';
    const next = flipTaskLine(old);
    if (next === null) return;
    if (model.editor) {
      model.editor.executeEdits('db-task-flip', [{
        range: {
          startLineNumber: lineNo,
          startColumn: 1,
          endLineNumber: lineNo,
          endColumn: model.editor.getModel()?.getLineMaxColumn(lineNo) ?? old.length + 1,
        },
        text: next,
      }]);
      return;
    }
    const lines = model.content.split('\n');
    lines[lineNo - 1] = next;
    model.content = lines.join('\n');
  }

  function onPreviewWheel(e: WheelEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    onZoomBy(e.deltaY < 0 ? 0.1 : -0.1);
  }

  // --- change markers ---
  // Gutter bars for lines added/changed since the last explicit save. The
  // diff is debounced off the content-change path; the baseline moves only
  // on load/reload/checkpoint, which re-runs this effect and recomputes
  // (usually to nothing, i.e. bars cleared).
  let markerTimer: ReturnType<typeof setTimeout> | undefined;
  const MARKER_DEBOUNCE = 300;
  let markerDecorations: monaco.editor.IEditorDecorationsCollection | undefined;
  // The collection is bound to one editor instance: set() after that editor
  // is disposed (tab switch calls detach(), ensureEditor() makes a new one)
  // silently no-ops in Monaco 0.57 (changeDecorations returns early when
  // _modelData is gone), killing markers for every tab until unmount.
  // Track the owning editor and recreate the collection when it changes.
  let markerDecorationsEditor: monaco.editor.IStandaloneCodeEditor | null = null;
  $effect(() => {
    void model.content;
    void model.markerBaseline;
    clearTimeout(markerTimer);
    markerTimer = setTimeout(() => {
      if (!model.editor) return;
      const statuses = lineDiff(model.markerBaseline.split('\n'), model.content.split('\n'));
      const decorations: {
        range: monaco.IRange; options: { marginClassName: string; isWholeLine: true };
      }[] = [];
      statuses.forEach((s, i) => {
        if (!s) return;
        decorations.push({
          range: { startLineNumber: i + 1, startColumn: 1, endLineNumber: i + 1, endColumn: 1 },
          options: { marginClassName: s === 'added' ? 'db-line-added' : 'db-line-changed', isWholeLine: true },
        });
      });
      if (!markerDecorations || markerDecorationsEditor !== model.editor) {
        markerDecorations?.clear();
        markerDecorationsEditor = model.editor;
        markerDecorations = model.editor.createDecorationsCollection();
      }
      markerDecorations!.set(decorations);
    }, MARKER_DEBOUNCE);
  });
  $effect(() => {
    return () => {
      clearTimeout(markerTimer);
      markerDecorations?.clear();
      markerDecorations = undefined;
      markerDecorationsEditor = null;
    };
  });

  // --- split divider ---
  // The rendered share is clamped so a hand-edited session file can never
  // collapse a pane; the same clamp bounds every drag update.
  const splitRatio = $derived(clampRatio(model.ratio));
  let containerEl = $state<HTMLDivElement | null>(null);
  let dragging = $state(false);

  function onDividerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    // Capture keeps the move/up events flowing to the divider even when the
    // pointer wanders over Monaco or the preview.
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging = true;
  }

  function onDividerMove(e: PointerEvent) {
    if (!dragging || !containerEl) return;
    const rect = containerEl.getBoundingClientRect();
    onRatio(clampRatio((e.clientX - rect.left) / rect.width));
  }

  function onDividerUp() {
    dragging = false;
  }

</script>

<!-- Both panes stay mounted; view mode toggles visibility with CSS so the
     editor keeps its model, cursor, and scroll position across mode
     switches. Unmounting the editor pane would dispose Monaco and lose
     all of that state. -->
<div class="container" class:dragging bind:this={containerEl}>
  <div
    class="editor-col"
    class:hidden={!editorVisible}
    style={previewVisible && editorVisible ? `flex: 0 0 ${splitRatio * 100}%` : undefined}
  >
    {#if editorVisible}
      <EditorToolbar {onBold} {onItalic} {onHeading} {onLink} {onList} {onCode} {onTable} />
    {/if}
    <div bind:this={editorEl} class="pane editor-pane"></div>
  </div>
  {#if editorVisible && previewVisible}
    <div
      class="divider"
      class:active={dragging}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize editor and preview"
      onpointerdown={onDividerDown}
      onpointermove={onDividerMove}
      onpointerup={onDividerUp}
      onpointercancel={onDividerUp}
      ondblclick={() => onRatio(0.5)}
    ></div>
  {/if}
  <div
    bind:this={previewEl}
    class="pane preview"
    class:hidden={!previewVisible}
    role="document"
    style={`--content-zoom: ${contentZoom}`}
  >{@html previewHtml}</div>
  {#if lightboxSrc}
    <Lightbox src={lightboxSrc} onClose={() => (lightboxSrc = null)} />
  {/if}
  {#if showToc && previewVisible}
    <Toc items={tocItems} {activeLine} onSelect={scrollToTocLine} />
  {/if}
</div>

<style>
  .container {
    display: flex;
    flex: 1;
    min-height: 0;
    position: relative;
  }
  .pane { min-width: 0; min-height: 0; }
  .hidden { display: none; }
  .editor-col { display: flex; flex-direction: column; min-width: 0; min-height: 0; flex: 1; }
  /* .editor-col sets display:flex after .hidden with equal specificity, so
     the hidden state needs the higher-specificity pair to actually hide the
     editor column in preview mode. */
  .editor-col.hidden { display: none; }
  .editor-pane { flex: 1; }
  /* Drag hit area between the panes; the visible 1px line is centered inside
     it so the grab target is comfortable without looking heavy. */
  .divider {
    flex: 0 0 7px;
    margin: 0 -3px;
    z-index: 5;
    cursor: col-resize;
    background: transparent;
    position: relative;
    touch-action: none;
  }
  .divider::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 3px;
    width: 1px;
    background: var(--border, #d0d7de);
  }
  .divider:hover::after,
  .divider.active::after {
    width: 3px;
    left: 2px;
    background: var(--accent, #0969da);
  }
  /* While dragging, the pointer travels over selectable content; keep the
     drag from highlighting text in either pane. */
  .container.dragging { user-select: none; }
  .container.dragging .divider { cursor: col-resize; }
  /* position: relative makes this pane the offsetParent of the stamped
     blocks, so their offsetTop is measured against the scroll pane and lines
     up with previewEl.scrollTop (required by the scroll sync). */
  .preview { flex: 1; overflow-y: auto; position: relative; }
</style>
