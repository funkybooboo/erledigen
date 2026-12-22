<!--
    The tags panel (USER-5): every tag with its count, inline rename,
    merge, color assignment, and delete. Extracted from the Settings
    modal (DEV-13) -- the modal owns the shell, this panel owns the
    tag domain.
-->

<script lang="ts">
    import { Icon } from 'svelte-icons-pack';
    import { LuGitMerge, LuPencil, LuTrash2 } from 'svelte-icons-pack/lu';
    import { TAG_COLORS, type TagColorId } from '@erledigen/shared';
    import { tagColorVar } from '#lib/tags/tag-colors.ts';
    import { preferencesStore, tagStore, uiStore } from '#lib/stores/index.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { onMount } from 'svelte';

    // -- Tags management (USER-5) -------------------------------------------------

    /** Fixed swatch colors: each picker dot shows its own palette entry
     *  (light-mode values, readable on both themes) -- same idea as the
     *  Theme modal's accent swatches. */
    const TAG_SWATCH_COLORS: Record<TagColorId, string> = {
        coral: 'oklch(56% 0.17 30)',
        amber: 'oklch(52% 0.11 70)',
        lime: 'oklch(50% 0.12 125)',
        sage: 'oklch(46% 0.08 150)',
        sky: 'oklch(52% 0.12 245)',
        violet: 'oklch(48% 0.16 295)',
        rose: 'oklch(55% 0.15 350)',
        slate: 'oklch(45% 0.03 250)',
    };

    /** Which row's inline editor is open (one at a time). */
    let tagEditor = $state<{ name: string; kind: 'rename' | 'merge' | 'color' } | null>(null);
    let renameValue = $state('');
    let mergeTarget = $state('');
    let tagError = $state<string | null>(null);

    /** All tags with counts, sorted by name (server order), plus the
     *  resolved color for each row's dot. */
    let tagRows = $derived(
        tagStore.tagInfo.map(info => ({ ...info, color: tagColorVar(info.name) })),
    );

    $effect(() => {
        // The list is live in the open modal: tag:* broadcasts (another
        // tab's changes) and the local store ops both land here.
        tagStore.tagInfo;
        tagStore.tags;
    });

    onMount(() => {
        void tagStore.fetchAll();
        void tagStore.fetchInfo();
    });

    function openTagEditor(name: string, kind: 'rename' | 'merge' | 'color') {
        tagError = null;
        if (tagEditor?.name === name && tagEditor.kind === kind) {
            tagEditor = null;
            return;
        }
        if (kind === 'rename') {
            renameValue = name;
            mergeTarget = '';
        } else if (kind === 'merge') {
            mergeTarget = tagStore.tags.find(other => other !== name) ?? '';
            renameValue = '';
        }
        tagEditor = { name, kind };
    }

    /** Commit a rename (Enter or blur). Empty or unchanged cancels. */
    async function commitTagRename(from: string) {
        const to = renameValue.trim().toLowerCase();
        tagEditor = null;
        if (to === '' || to === from) return;
        const ok = await tagStore.rename(from, to);
        if (!ok) tagError = i18nStore.t('settings.tagRenameFailed', { name: from });
    }

    function handleRenameKeydown(from: string, e: KeyboardEvent) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void commitTagRename(from);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            tagEditor = null;
        }
    }

    /** Merge this tag into the chosen target (confirm: the source tag
     *  disappears from every task that had it). */
    async function commitTagMerge(source: string) {
        const target = mergeTarget;
        if (target === '' || target === source) {
            tagEditor = null;
            return;
        }
        const sourceCount = tagStore.tagInfo.find(info => info.name === source)?.count ?? 0;
        tagEditor = null;
        const ok = await uiStore.confirm(
            i18nStore.t('settings.tagMergeConfirm', {
                source, target, count: sourceCount,
            }),
            i18nStore.t('settings.mergeTag'),
        );
        if (!ok) return;
        const merged = await tagStore.merge([source], target);
        if (!merged) tagError = i18nStore.t('settings.tagMergeFailed', { source, target });
    }

    /** Delete: strip the tag from every task (confirm first). */
    async function deleteTag(name: string) {
        const count = tagStore.tagInfo.find(info => info.name === name)?.count ?? 0;
        const ok = await uiStore.confirm(
            i18nStore.t('settings.tagDeleteConfirm', { name, count }),
            i18nStore.t('settings.remove'),
        );
        if (!ok) return;
        const deleted = await tagStore.delete(name);
        if (!deleted) tagError = i18nStore.t('settings.tagRemoveFailed', { name });
    }

    /** Set (or clear) a tag's color. 'none' returns the tag to its
     *  semantic priority color, or the neutral chip. */
    function setTagColor(name: string, color: TagColorId | 'none') {
        tagEditor = null;
        const next = { ...preferencesStore.tagColors };
        if (color === 'none') {
            delete next[name];
        } else {
            next[name] = color;
        }
        preferencesStore.setTagColors(next);
    }
</script>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.tags')}</legend>
            <p class="hint">{i18nStore.t('settings.tagsHint')}</p>
            {#if tagRows.length === 0}
                <p class="hint">{i18nStore.t('settings.tagsEmpty')}</p>
            {:else}
                <ul class="tag-manage-list">
                    {#each tagRows as row (row.name)}
                        {@const editing = tagEditor?.name === row.name ? tagEditor : null}
                        <li class="tag-manage-row">
                            {#if editing?.kind === 'color'}
                                <div class="tag-color-picker" role="radiogroup" aria-label={i18nStore.t('settings.colorForTag', { name: row.name })}>
                                    {#each TAG_COLORS as color (color)}
                                        <button
                                            type="button"
                                            class="color-dot"
                                            class:selected={preferencesStore.tagColors[row.name] === color}
                                            style="background: {TAG_SWATCH_COLORS[color]}"
                                            onclick={() => setTagColor(row.name, color)}
                                            aria-label={i18nStore.t('settings.tagInColor', { name: row.name, color })}
                                        ></button>
                                    {/each}
                                    {#if preferencesStore.tagColors[row.name] !== undefined}
                                        <button
                                            type="button"
                                            class="color-dot color-none"
                                            onclick={() => setTagColor(row.name, 'none')}
                                            aria-label={i18nStore.t('settings.tagDefaultColor', { name: row.name })}
                                        >
                                            <Icon src={LuTrash2} />
                                        </button>
                                    {/if}
                                </div>
                            {:else}
                                <button
                                    type="button"
                                    class="color-dot current"
                                    style="{row.color ? `background: ${row.color};` : ''}"
                                    onclick={() => openTagEditor(row.name, 'color')}
                                    aria-label={i18nStore.t('settings.recolorTag', { name: row.name })}
                                ></button>
                            {/if}

                            {#if editing?.kind === 'rename'}
                                <input
                                    class="select tag-rename-input"
                                    bind:value={renameValue}
                                    onkeydown={e => handleRenameKeydown(row.name, e)}
                                    onblur={() => void commitTagRename(row.name)}
                                    aria-label={i18nStore.t('settings.renameTag', { name: row.name })}
                                    maxlength={60}
                                />
                            {:else}
                                <span class="tag-manage-name">#{row.name}</span>
                                <span class="tag-count">{i18nStore.t('settings.tagCount', { count: row.count })}</span>
                            {/if}

                            {#if editing?.kind === 'merge'}
                                <select
                                    class="select tag-merge-select"
                                    bind:value={mergeTarget}
                                    aria-label={i18nStore.t('settings.mergeTagInto', { name: row.name })}
                                >
                                    {#each tagRows as other (other.name)}
                                        {#if other.name !== row.name}
                                            <option value={other.name}>#{other.name}</option>
                                        {/if}
                                    {/each}
                                </select>
                                <button type="button" class="btn btn-secondary" onclick={() => void commitTagMerge(row.name)}>
                                    {i18nStore.t('settings.mergeTag')}
                                </button>
                                <button type="button" class="btn btn-secondary" onclick={() => (tagEditor = null)}>
                                    {i18nStore.t('common.cancel')}
                                </button>
                            {/if}

                            <div class="tag-actions">
                                <button
                                    type="button"
                                    class="icon-btn small"
                                    onclick={() => openTagEditor(row.name, 'rename')}
                                    aria-label={i18nStore.t('settings.renameTag', { name: row.name })}
                                >
                                    <Icon src={LuPencil} />
                                </button>
                                <button
                                    type="button"
                                    class="icon-btn small"
                                    disabled={tagRows.length < 2}
                                    onclick={() => openTagEditor(row.name, 'merge')}
                                    aria-label={i18nStore.t('settings.mergeTagIntoAnother', { name: row.name })}
                                >
                                    <Icon src={LuGitMerge} />
                                </button>
                                <button
                                    type="button"
                                    class="icon-btn small danger"
                                    onclick={() => void deleteTag(row.name)}
                                    aria-label={i18nStore.t('settings.removeTag', { name: row.name })}
                                >
                                    <Icon src={LuTrash2} />
                                </button>
                            </div>
                        </li>
                    {/each}
                </ul>
            {/if}
            {#if tagError}
                <span class="hint invalid" role="alert">{tagError}</span>
            {/if}
        </fieldset>

<style>
/* -- Tags management (USER-5) ------------------------------------------- */
.tag-manage-list {
        list-style: none;
        margin: 0;
        padding: 0;
        max-height: 240px;
        overflow-y: auto;
    }

.tag-manage-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;
        border-bottom: 1px solid var(--color-border);
        font-size: 13px;
    }

.tag-manage-row:last-child {
        border-bottom: none;
    }

.tag-manage-name {
        color: var(--color-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

.tag-count {
        font-size: 11px;
        color: var(--color-text-secondary);
        white-space: nowrap;
    }

.tag-actions {
        display: flex;
        gap: 2px;
        margin-inline-start: auto;
        flex-shrink: 0;
    }

.tag-actions .icon-btn :global(svg) {
        width: 14px;
        height: 14px;
    }

.tag-rename-input {
        flex: 1;
        min-width: 120px;
    }

.tag-merge-select {
        flex: 1;
        min-width: 120px;
    }

.color-dot {
        width: 16px;
        height: 16px;
        padding: 0;
        border: 1px solid var(--color-border);
        border-radius: 999px;
        cursor: pointer;
        flex-shrink: 0;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }

.color-dot.current {
        /* Uncolored tags show the neutral chip tone. */
        background: var(--color-surface-hover);
    }

.color-dot:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

.tag-color-picker {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1;
        flex-wrap: wrap;
    }

.tag-color-picker .color-dot.selected {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

.color-dot.color-none :global(svg) {
        width: 10px;
        height: 10px;
        color: var(--color-text-muted);
    }
</style>
