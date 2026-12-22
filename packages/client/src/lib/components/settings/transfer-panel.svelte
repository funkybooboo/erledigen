<!--
    The transfer panel (ADR-008/009): export the canonical backup or a
    task view; import additively or restore destructively (with the
    confirm guard and the full refetch a restore requires). Extracted
    from the Settings modal (DEV-13).
-->

<script lang="ts">
    import {
        autoDetectCsvMapping,
        CsvImporter,
        CSV_IMPORT_FIELDS,
        HttpClientError,
        IMPORT_FORMAT_META,
        IMPORT_FORMATS,
        type CsvColumnMapping,
        type CsvImportField,
        type ExportFormat,
        type ImportFormat,
        type ImportResult,
    } from '@erledigen/shared';
    import { container } from '#lib/app/container.ts';
    import { refetchAllStores, uiStore } from '#lib/stores/index.ts';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';
    import type { TranslationKey } from '#lib/i18n/locales.ts';

// Display labels for the shared constant lists ride the locale file
// (ids stay the API values): import formats + the CSV mapping fields.
const IMPORT_FORMAT_KEYS: Record<ImportFormat, TranslationKey> = {
    json: 'settings.importFormats.json',
    csv: 'settings.importFormats.csv',
    ics: 'settings.importFormats.ics',
    'todoist-csv': 'settings.importFormats.todoist-csv',
    'things-json': 'settings.importFormats.things-json',
};
const CSV_FIELD_KEYS: Record<CsvImportField, TranslationKey> = {
    text: 'settings.csvFields.text',
    notes: 'settings.csvFields.notes',
    date: 'settings.csvFields.date',
    tags: 'settings.csvFields.tags',
    completed: 'settings.csvFields.completed',
    priority: 'settings.csvFields.priority',
    startTime: 'settings.csvFields.startTime',
    endTime: 'settings.csvFields.endTime',
};

    // -- Export (ADR-008) ---------------------------------------------------------

    const exportService = container.exportService;
    let exportError = $state<string | null>(null);
    let exporting = $state<ExportFormat | null>(null);

    /** Fetch the export document and hand it to the browser as a download.
     *  Works for both deployment shapes (split-origin dev, proxied prod):
     *  the body arrives as text and the Blob is same-origin either way. */
    async function downloadExport(format: ExportFormat): Promise<void> {
        exportError = null;
        exporting = format;
        try {
            const download = await exportService.export(format);
            const url = URL.createObjectURL(new Blob([download.text], { type: download.contentType }));
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = download.filename;
            anchor.click();
            URL.revokeObjectURL(url);
        } catch {
            exportError = i18nStore.t('settings.exportFailed');
        } finally {
            exporting = null;
        }
    }

    // -- Import (ADR-009) --------------------------------------------------------

    const importService = container.importService;
    const importFormats: readonly ImportFormat[] = [...IMPORT_FORMATS];
    let importFormat = $state<ImportFormat>('todoist-csv');
    let importFile = $state<File | null>(null);
    let importSource = $state<string | null>(null);
    let csvHeader = $state<string[] | null>(null);
    let csvMapping = $state<CsvColumnMapping>({});
    let importing = $state(false);
    let importError = $state<string | null>(null);
    let importResult = $state<ImportResult | null>(null);

    /** File-picker accept hint per format (extensions only). */
    const importAccept: Record<ImportFormat, string> = {
        json: '.json,application/json',
        csv: '.csv,text/csv',
        ics: '.ics,text/calendar',
        'todoist-csv': '.csv,text/csv',
        'things-json': '.json,application/json',
    };

    function resetImportState(): void {
        importSource = null;
        csvHeader = null;
        csvMapping = {};
        importResult = null;
        importError = null;
    }

    function handleImportFormatChange(e: Event): void {
        const value = (e.currentTarget as HTMLSelectElement).value as ImportFormat;
        importFormat = value;
        importFile = null;
        resetImportState();
    }

    async function handleImportFile(e: Event): Promise<void> {
        const input = e.currentTarget as HTMLInputElement;
        const file = input.files?.[0] ?? null;
        importFile = file;
        resetImportState();
        if (file === null) return;
        importSource = await file.text();
        if (importFormat === 'csv') {
            // Column mapping UI: header + auto-detected defaults.
            csvHeader = CsvImporter.readHeader(importSource);
            csvMapping = autoDetectCsvMapping(csvHeader);
        }
    }

    function setCsvMappingField(field: string, column: string): void {
        csvMapping = { ...csvMapping, [field]: column === '' ? null : column };
    }

    /** Human-readable import summary. */
    let importSummary = $derived.by(() => {
        const result = importResult;
        if (result === null) return null;
        if (result.mode === 'restore') {
            const restored = result.restored;
            return i18nStore.t('settings.importRestored', {
                tasks: restored?.tasks ?? 0,
                tabs: restored?.somedayTabs ?? 0,
                lists: restored?.somedayLists ?? 0,
                projects: restored?.projects ?? 0,
                recurring: restored?.recurringTasks ?? 0,
                holidays: restored?.holidays ?? 0,
            });
        }
        return i18nStore.t('settings.importedTasks', { count: result.created });
    });

    async function runImport(): Promise<void> {
        const source = importSource;
        if (source === null) return;
        importError = null;
        importResult = null;

        if (IMPORT_FORMAT_META[importFormat].restore) {
            const ok = await uiStore.confirm(
                i18nStore.t('settings.restoreConfirm'),
                i18nStore.t('settings.restore'),
            );
            if (!ok) return;
        }

        importing = true;
        try {
            const result = await importService.importDocument(
                importFormat,
                source,
                importFormat === 'csv' && csvHeader !== null
                    ? { mapping: csvMapping, header: csvHeader }
                    : undefined,
            );
            importResult = result;
            // This client's own restore broadcast is self-skipped;
            // refetch the world from the response path.
            await refetchAllStores();
        } catch (error) {
            importError =
                error instanceof HttpClientError
                    ? parseImportError(error)
                    : i18nStore.t('settings.importFailed');
        } finally {
            importing = false;
        }
    }

    function parseImportError(error: HttpClientError): string {
        try {
            const body = JSON.parse(String(error.body ?? '')) as { error?: string };
            if (body.error) return i18nStore.t('settings.importRejected', { error: body.error });
        } catch {
            // fall through to the generic message
        }
        return i18nStore.t('settings.importUnprocessable');
    }
</script>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.export')}</legend>
            <p class="hint">{i18nStore.t('settings.exportHint')}</p>
            <div class="export-buttons">
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={() => downloadExport('json')}
                    disabled={exporting !== null}
                    aria-label={i18nStore.t('settings.downloadJson')}
                >
                    {exporting === 'json' ? i18nStore.t('settings.exporting') : i18nStore.t('settings.jsonBackup')}
                </button>
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={() => downloadExport('csv')}
                    disabled={exporting !== null}
                    aria-label={i18nStore.t('settings.csv')}
                >
                    {i18nStore.t('settings.csv')}
                </button>
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={() => downloadExport('md')}
                    disabled={exporting !== null}
                    aria-label={i18nStore.t('settings.markdown')}
                >
                    {i18nStore.t('settings.markdown')}
                </button>
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={() => downloadExport('ics')}
                    disabled={exporting !== null}
                    aria-label={i18nStore.t('settings.ical')}
                >
                    {i18nStore.t('settings.ical')}
                </button>
            </div>
            {#if exportError}
                <span class="hint invalid" role="alert">{exportError}</span>
            {/if}
        </fieldset>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.import')}</legend>
            <p class="hint">{i18nStore.t('settings.importHint')}</p>
            <label class="field">
                <span class="label" id="import-format-label">{i18nStore.t('settings.source')}</span>
                <select
                    class="select"
                    id="import-format-select"
                    value={importFormat}
                    onchange={handleImportFormatChange}
                    aria-labelledby="import-format-label"
                >
                    {#each importFormats as format (format)}
                        <option value={format}>{i18nStore.t(IMPORT_FORMAT_KEYS[format])}</option>
                    {/each}
                </select>
            </label>
            <input
                id="import-file-input"
                type="file"
                accept={importAccept[importFormat]}
                onchange={handleImportFile}
                aria-label={i18nStore.t('settings.fileToImport')}
                disabled={importing}
            />
            {#if importFormat === 'csv' && csvHeader !== null}
                <div class="csv-mapping" aria-label={i18nStore.t('settings.columnMapping')}>
                    {#each CSV_IMPORT_FIELDS as field (field)}
                        <label class="field">
                            <span class="label">{i18nStore.t(CSV_FIELD_KEYS[field])}</span>
                            <select
                                class="select"
                                aria-label={i18nStore.t('settings.csvColumnFor', { field: i18nStore.t(CSV_FIELD_KEYS[field]) })}
                                value={csvMapping[field] ?? ''}
                                onchange={event =>
                                    setCsvMappingField(field, (event.currentTarget as HTMLSelectElement).value)}
                            >
                                <option value="">{i18nStore.t('settings.notMapped')}</option>
                                {#each csvHeader as column (column)}
                                    <option value={column}>{column}</option>
                                {/each}
                            </select>
                        </label>
                    {/each}
                </div>
            {/if}
            <div>
                <button
                    type="button"
                    class="btn btn-secondary"
                    onclick={runImport}
                    disabled={importing || importSource === null}
                >
                    {#if IMPORT_FORMAT_META[importFormat].restore}
                        {importing ? i18nStore.t('settings.restoring') : i18nStore.t('settings.restore')}
                    {:else}
                        {importing ? i18nStore.t('settings.importing') : i18nStore.t('settings.import')}
                    {/if}
                </button>
            </div>
            {#if importSummary}
                <span class="hint" role="status">{importSummary}</span>
                {#if importResult && importResult.warnings.length > 0}
                    <ul class="import-warnings">
                        {#each importResult.warnings.slice(0, 5) as warning}
                            <li>{warning.source ? i18nStore.t('settings.importRowWarning', { source: warning.source }) : ''}{warning.message}</li>
                        {/each}
                        {#if importResult.warnings.length > 5}
                            <li>{i18nStore.t('settings.andMore', { count: importResult.warnings.length - 5 })}</li>
                        {/if}
                    </ul>
                {/if}
            {/if}
            {#if importError}
                <span class="hint invalid" role="alert">{importError}</span>
            {/if}
        </fieldset>

<style>
.export-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

.csv-mapping {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 8px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
    }
</style>
