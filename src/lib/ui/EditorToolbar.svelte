<script lang="ts">
  import { icon } from './icons';

  let {
    onBold,
    onItalic,
    onHeading,
    onLink,
    onList,
    onCode,
    onTable,
  } = $props<{
    onBold: () => void;
    onItalic: () => void;
    onHeading: () => void;
    onLink: () => void;
    onList: () => void;
    onCode: () => void;
    onTable: () => void;
  }>();
</script>

<div class="editor-toolbar" role="group" aria-label="Formatting">
  <button class="iconbtn" onclick={onBold} title="Bold">{@html icon('bold')}</button>
  <button class="iconbtn" onclick={onItalic} title="Italic">{@html icon('italic')}</button>
  <button class="iconbtn" onclick={onHeading} title="Heading">{@html icon('heading')}</button>
  <button class="iconbtn" onclick={onLink} title="Link">{@html icon('link')}</button>
  <button class="iconbtn" onclick={onList} title="List">{@html icon('list')}</button>
  <button class="iconbtn" onclick={onCode} title="Code">{@html icon('code')}</button>
  <button class="iconbtn" onclick={onTable} title="Table">{@html icon('table')}</button>
</div>

<style>
  .editor-toolbar {
    display: flex; align-items: center; gap: 2px;
    min-height: 34px; padding: 3px 8px;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #FDFDFD);
    flex: 0 0 auto;
  }
  .iconbtn {
    display: flex; align-items: center; justify-content: center;
    width: 28px; height: 28px;
    padding: 0; border: none; border-radius: 4px;
    background: transparent; color: var(--muted, #656d76); cursor: pointer;
  }
  .iconbtn :global(svg) { width: 15px; height: 15px; }
  .iconbtn:hover { background: var(--hover-wash, rgba(51,54,56,0.05)); color: inherit; }
</style>
