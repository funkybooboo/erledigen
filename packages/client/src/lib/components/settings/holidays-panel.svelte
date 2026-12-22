<!--
    The holidays panel (v0.9.0): named calendar dates -- add by hand,
    import from .ics files or remote feeds. Extracted from the
    Settings modal (DEV-13).
-->

<script lang="ts">
    import { Icon } from 'svelte-icons-pack';
    import { LuTrash2 } from 'svelte-icons-pack/lu';
    import { HttpClientError } from '@erledigen/shared';
    import { type HolidayImportResult } from '#lib/api/holiday-service.ts';
    import { container } from '#lib/app/container.ts';
    import { holidayStore } from '#lib/stores/index.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    // -- Holidays (v0.9.0) --------------------------------------------------------

    const holidayService = container.holidayService;
    let newHolidayName = $state('');
    let newHolidayDate = $state('');
    let holidayError = $state<string | null>(null);
    let holidayImportUrlInput = $state('');
    let holidayImporting = $state(false);
    let holidayImportResult = $state<HolidayImportResult | null>(null);

    /** Summary line for a finished .ics import. */
    let holidayImportSummary = $derived.by(() => {
        const result = holidayImportResult;
        if (result === null) return null;
        const skipped =
            result.skipped > 0 ? i18nStore.t('settings.holidaySkippedSuffix', { count: result.skipped }) : '';
        return i18nStore.t('settings.holidayImported', { count: result.holidays.length }) + skipped + '.';
    });

    async function addHoliday(): Promise<void> {
        const name = newHolidayName.trim();
        if (name === '' || newHolidayDate === '') return;
        holidayError = null;
        const created = await holidayStore.create({ name, date: newHolidayDate });
        if (created) {
            newHolidayName = '';
            newHolidayDate = '';
        } else {
            // The store swallows the failure (logged); surface it here.
            holidayError = i18nStore.t('settings.holidayAddFailed');
        }
    }

    function handleHolidayKeydown(e: KeyboardEvent): void {
        if (e.key === 'Enter') void addHoliday();
    }

    async function importHolidayUrl(): Promise<void> {
        const url = holidayImportUrlInput.trim();
        if (url === '') return;
        await runHolidayImport(() => holidayService.importUrl(url));
    }

    async function importHolidayFile(e: Event): Promise<void> {
        const input = e.currentTarget as HTMLInputElement;
        const file = input.files?.[0] ?? null;
        if (file === null) return;
        const source = await file.text();
        await runHolidayImport(() => holidayService.importIcs(source));
        input.value = '';
    }

    async function runHolidayImport(fn: () => Promise<HolidayImportResult>): Promise<void> {
        holidayImporting = true;
        holidayError = null;
        holidayImportResult = null;
        try {
            holidayImportResult = await fn();
        } catch (error) {
            holidayError =
                error instanceof HttpClientError
                    ? parseHolidayImportError(error)
                    : i18nStore.t('settings.holidayImportFailed');
        } finally {
            holidayImporting = false;
        }
    }

    function parseHolidayImportError(error: HttpClientError): string {
        try {
            const body = JSON.parse(String(error.body ?? '')) as { error?: string };
            if (body.error) return i18nStore.t('settings.holidayImportRejected', { error: body.error });
        } catch {
            // fall through to the generic message
        }
        return i18nStore.t('settings.holidayImportUnprocessable');
    }
</script>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.holidays')}</legend>
            <p class="hint">{i18nStore.t('settings.holidaysHint')}</p>
            <div class="holiday-add">
                <input
                    class="holiday-name-input"
                    type="text"
                    placeholder={i18nStore.t('settings.holidayNamePlaceholder')}
                    bind:value={newHolidayName}
                    onkeydown={handleHolidayKeydown}
                    aria-label={i18nStore.t('settings.holidayName')}
                />
                <input
                    class="select"
                    type="date"
                    bind:value={newHolidayDate}
                    onkeydown={handleHolidayKeydown}
                    aria-label={i18nStore.t('settings.holidayDate')}
                />
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={addHoliday}
                    disabled={newHolidayName.trim() === '' || newHolidayDate === ''}
                >
                    {i18nStore.t('settings.add')}
                </button>
            </div>
            {#if holidayStore.holidays.length > 0}
                <ul class="holiday-list">
                    {#each holidayStore.holidays as holiday (holiday.id)}
                        <li class="holiday-row">
                            <span class="holiday-date">{holiday.date}</span>
                            <span class="holiday-row-name">{holiday.name}</span>
                            <button
                                class="icon-btn small danger"
                                onclick={() => holidayStore.remove(holiday.id)}
                                aria-label={i18nStore.t('settings.deleteHoliday', { name: holiday.name })}
                            >
                                <Icon src={LuTrash2} />
                            </button>
                        </li>
                    {/each}
                </ul>
            {/if}
            <div class="holiday-import">
                <input
                    class="holiday-url-input"
                    type="url"
                    placeholder={i18nStore.t('settings.holidayUrlPlaceholder')}
                    bind:value={holidayImportUrlInput}
                    aria-label={i18nStore.t('settings.holidayUrl')}
                    onkeydown={(e: KeyboardEvent) => {
                        if (e.key === 'Enter') void importHolidayUrl();
                    }}
                />
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={importHolidayUrl}
                    disabled={holidayImporting || holidayImportUrlInput.trim() === ''}
                >
                    {holidayImporting ? i18nStore.t('settings.importing') : i18nStore.t('settings.importUrl')}
                </button>
            </div>
            <div class="holiday-import">
                <input
                    type="file"
                    accept=".ics,text/calendar"
                    onchange={importHolidayFile}
                    aria-label={i18nStore.t('settings.holidayFile')}
                    disabled={holidayImporting}
                />
            </div>
            {#if holidayImportSummary}
                <span class="hint" role="status">{holidayImportSummary}</span>
                {#if holidayImportResult && holidayImportResult.warnings.length > 0}
                    <ul class="import-warnings">
                        {#each holidayImportResult.warnings.slice(0, 3) as warning}
                            <li>{warning.message}</li>
                        {/each}
                        {#if holidayImportResult.warnings.length > 3}
                            <li>{i18nStore.t('settings.andMore', { count: holidayImportResult.warnings.length - 3 })}</li>
                        {/if}
                    </ul>
                {/if}
            {/if}
            {#if holidayError}
                <span class="hint invalid" role="alert">{holidayError}</span>
            {/if}
        </fieldset>

<style>
.holiday-add,
    .holiday-import {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
    }

.holiday-name-input,
    .holiday-url-input {
        padding: 6px 12px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        background: var(--color-surface-dim);
        color: var(--color-text);
        font-size: 14px;
        flex: 1;
        min-width: 160px;
        box-sizing: border-box;
    }

.holiday-name-input:focus,
    .holiday-url-input:focus {
        outline: 2px solid var(--color-accent);
        outline-offset: 2px;
    }

.holiday-list {
        list-style: none;
        margin: 0;
        padding: 0;
        max-height: 200px;
        overflow-y: auto;
    }

.holiday-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;
        border-bottom: 1px solid var(--color-border);
        font-size: 13px;
    }

.holiday-row .holiday-row-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

.holiday-date {
        font-size: 11px;
        color: var(--color-text-secondary);
        font-variant-numeric: tabular-nums;
    }

.holiday-row .icon-btn :global(svg) {
        width: 14px;
        height: 14px;
    }
</style>
