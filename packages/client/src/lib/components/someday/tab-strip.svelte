<!--
    The Someday tab strip (USER-16): tab chips with selection, inline
    rename, add-form, and the per-tab delete trigger. Extracted from
    SomedayPanel (DEV-13) -- the panel owns the active tab id and the
    delete cascade (lists and tasks ride the confirm), the strip owns
    the strip-local forms.
-->

<script lang="ts">
    import { Icon } from 'svelte-icons-pack';
    import { LuCheck, LuPencil, LuTrash2 } from 'svelte-icons-pack/lu';
    import { DEFAULT_SOMEDAY_TAB_ID, type SomedayTab } from '@erledigen/shared';
    import { notificationStore, somedayTabStore } from '#lib/stores/index.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import { tooltip } from '#lib/ui/tooltip.ts';

    let {
        activeTab,
        onSelect,
        onTabCreated,
        onDeleteTab,
    }: {
        /** The tab the panel considers active (selection lives in the panel). */
        activeTab: SomedayTab | null;
        /** Switch the active tab. */
        onSelect: (id: string) => void;
        /** A tab was created; the panel makes it active. */
        onTabCreated: (tab: SomedayTab) => void;
        /** The delete affordance fired; the panel runs the confirm cascade. */
        onDeleteTab: (tab: SomedayTab) => void;
    } = $props();

    let tabs = $derived(somedayTabStore.sortedTabs);

    // With only the default tab, the strip shows no label: the area
    // carries no title (the story's "no title shown").
    let showTabLabels = $derived(tabs.length > 1 || tabs[0]?.id !== DEFAULT_SOMEDAY_TAB_ID);

    let showAddTabForm = $state(false);
    let newTabName = $state('');
    let newTabInput: HTMLInputElement | undefined = $state();
    let editingTabId = $state<string | null>(null);
    let editTabInput: HTMLInputElement | undefined = $state();

    $effect(() => {
        if (showAddTabForm && newTabInput) newTabInput.focus();
    });

    $effect(() => {
        if (editingTabId && editTabInput) editTabInput.focus();
    });

    // --- tabs CRUD --------------------------------------------------------

    async function submitNewTab() {
        const name = newTabName.trim();
        if (!name) return;
        const created = await somedayTabStore.create({ name, position: tabs.length });
        if (!created) {
            // The form stays open; say why (USER-12: errors are announced).
            notificationStore.push(i18nStore.t('someday.createTabFailed'), { kind: 'error' });
            return;
        }
        newTabName = '';
        showAddTabForm = false;
        onTabCreated(created);
    }

    function cancelNewTab() {
        newTabName = '';
        showAddTabForm = false;
    }

    function handleNewTabKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void submitNewTab();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelNewTab();
        }
    }

    async function commitRenameTab(tab: SomedayTab, name: string) {
        if (!name) return;
        const updated = await somedayTabStore.update(tab.id, { name });
        if (!updated) {
            notificationStore.push(i18nStore.t('someday.renameFailed'), { kind: 'error' });
            return; // keep the editor open with the text
        }
        editingTabId = null;
    }

    function cancelRenameTab() {
        editingTabId = null;
    }

    function handleRenameTabKeydown(e: KeyboardEvent, tab: SomedayTab) {
        if (e.key === 'Enter') {
            e.preventDefault();
            void commitRenameTab(tab, (e.currentTarget as HTMLInputElement).value.trim());
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelRenameTab();
        }
    }
</script>

<div class="tab-strip" role="group" aria-label={i18nStore.t('someday.tabsRegion')}>
    {#each tabs as tab (tab.id)}
        {@const isActive = activeTab?.id === tab.id}
        {#if editingTabId === tab.id}
            <input
                bind:this={editTabInput}
                class="tab-rename-input"
                value={tab.name}
                aria-label={i18nStore.t('someday.renameTab')}
                onkeydown={(e) => handleRenameTabKeydown(e, tab)}
                onblur={() => cancelRenameTab()}
            />
        {:else}
            <div class="tab-chip" class:active={isActive}>
                <button
                    class="tab-btn"
                    class:hidden-label={!showTabLabels}
                    aria-current={isActive ? 'page' : undefined}
                    onclick={() => onSelect(tab.id)}
                >
                    {tab.name}
                </button>
                {#if isActive}
                    <div class="tab-actions">
                        <button class="icon-btn" onclick={() => (editingTabId = tab.id)} use:tooltip={{ label: i18nStore.t('someday.renameTab') }} aria-label={i18nStore.t('someday.renameTab')}>
                            <Icon src={LuPencil} size={11} />
                        </button>
                        {#if tab.id !== DEFAULT_SOMEDAY_TAB_ID}
                            <button class="icon-btn icon-btn-danger" onclick={() => onDeleteTab(tab)} use:tooltip={{ label: i18nStore.t('someday.deleteTab') }} aria-label={i18nStore.t('someday.deleteTab')}>
                                <Icon src={LuTrash2} size={11} />
                            </button>
                        {/if}
                    </div>
                {/if}
            </div>
        {/if}
    {/each}
    {#if showAddTabForm}
        <div class="new-tab-form">
            <input
                bind:this={newTabInput}
                bind:value={newTabName}
                class="new-tab-input"
                placeholder={i18nStore.t('someday.tabNamePlaceholder')}
                aria-label={i18nStore.t('someday.newTabName')}
                onkeydown={handleNewTabKeydown}
                onblur={() => { if (!newTabName.trim()) cancelNewTab(); }}
            />
            <button class="icon-btn" onclick={submitNewTab} use:tooltip={{ label: i18nStore.t('someday.createTab') }} aria-label={i18nStore.t('someday.createTab')}>
                <Icon src={LuCheck} size={12} />
            </button>
        </div>
    {:else}
        <button class="add-tab-btn" onclick={() => (showAddTabForm = true)} use:tooltip={{ label: i18nStore.t('someday.addTab') }} aria-label={i18nStore.t('someday.addTab')}>
            +
        </button>
    {/if}
</div>

<style>
/* Tabs: a quiet strip under the header row. */
    .tab-strip {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 12px 8px;
        border-bottom: 1px solid var(--color-border);
        flex-wrap: wrap;
    }

    .tab-chip {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .tab-btn {
        background: none;
        border: none;
        font-size: 12px;
        color: var(--color-text-secondary);
        cursor: pointer;
        padding: 3px 8px;
        border-radius: 4px;
        transition: color 0.15s, background-color 0.15s;
        white-space: nowrap;
    }

    .tab-btn:hover {
        color: var(--color-text);
        background: var(--color-surface-hover);
    }

    .tab-chip .tab-btn[aria-current='page'] {
        color: var(--color-text);
        background: color-mix(in oklab, var(--color-accent) 14%, transparent);
        font-weight: 600;
    }

    /* The lone default tab carries no visible label (the area has no
       title -- USER-16); the active state keeps it findable. */
    .tab-btn.hidden-label {
        font-size: 0;
        padding-inline: 8px;
    }

    .tab-btn.hidden-label::before {
        content: '\2022';
        font-size: 14px;
        line-height: 1;
    }

    .tab-actions {
        display: flex;
        align-items: center;
        gap: 1px;
        opacity: 0;
        transition: opacity 0.15s;
    }

    .tab-chip:hover .tab-actions,
    .tab-actions:focus-within {
        opacity: 1;
    }

    .tab-rename-input,
    .new-tab-input {
        font-size: 12px;
        padding: 2px 6px;
        border: 1px solid var(--color-accent);
        border-radius: 4px;
        outline: none;
        background: var(--color-surface);
        color: var(--color-text);
        width: 100px;
    }

    .new-tab-form {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .add-tab-btn {
        background: none;
        border: none;
        font-size: 14px;
        color: var(--color-text-muted);
        cursor: pointer;
        padding: 1px 8px;
        border-radius: 4px;
        transition: color 0.15s, background-color 0.15s;
    }

    .add-tab-btn:hover {
        color: var(--color-text);
        background: var(--color-surface-hover);
    }
</style>
