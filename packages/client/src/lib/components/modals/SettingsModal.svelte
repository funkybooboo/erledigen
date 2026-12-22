<script lang="ts">
    import Modal from '#lib/components/Modal.svelte';
    import HolidaysPanel from '#lib/components/settings/holidays-panel.svelte';
    import ShortcutsPanel from '#lib/components/settings/shortcuts-panel.svelte';
    import TagsPanel from '#lib/components/settings/tags-panel.svelte';
    import TransferPanel from '#lib/components/settings/transfer-panel.svelte';
    import { preferencesStore } from '#lib/stores/index.ts';
    import { container } from '#lib/app/container.ts';
    import {
        isValidTimeZone,
        type RolloverTriggerTime,
    } from '@erledigen/shared';
    import { onMount } from 'svelte';
    import { i18nStore } from '#lib/i18n/i18n-store.svelte.ts';

    let { onclose = () => {} }: { onclose?: () => void } = $props();

    let rolloverEnabled = $state(preferencesStore.rolloverEnabled);
    let rolloverTriggerTime = $state(preferencesStore.rolloverTriggerTime);
    let showEmptyDays = $state(preferencesStore.showEmptyDays);
    let persistActiveFilters = $state(preferencesStore.persistActiveFilters);
    let deleteConfirmation = $state(preferencesStore.deleteConfirmation);
    let timeFormat = $state(preferencesStore.timeFormat);
    let timezoneInput = $state((preferencesStore.timezone ?? '').toString());
    let tzInvalid = $state(false);

    // Full IANA timezone list from the runtime; a native <datalist> does the
    // substring search so ~400 options need no shipped data.
    const tzOptions: string[] = Intl.supportedValuesOf('timeZone');

    /** The language's own name, in its own script (what the list shows). */
    function languageName(locale: string): string {
        return new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;
    }

    function handleLanguageChange(e: Event) {
        const value = (e.target as HTMLSelectElement).value;
        preferencesStore.setLocale(value);
    }

    $effect(() => {
        rolloverEnabled = preferencesStore.rolloverEnabled;
        rolloverTriggerTime = preferencesStore.rolloverTriggerTime;
        showEmptyDays = preferencesStore.showEmptyDays;
        persistActiveFilters = preferencesStore.persistActiveFilters;
        deleteConfirmation = preferencesStore.deleteConfirmation;
        timeFormat = preferencesStore.timeFormat;
        timezoneInput = (preferencesStore.timezone ?? '').toString();
        tzInvalid = false;
    });

    // Live preview of the wall-clock in the chosen zone, refreshed on a timer
    // so the user sees the offset effect while the modal is open.
    let now = $state(new Date());
    onMount(() => {
        const t = setInterval(() => {
            now = new Date();
        }, 1000);
        return () => clearInterval(t);
    });
    let tzPreview = $derived(buildTzPreview());
    function buildTzPreview(): string {
        const tz =
            preferencesStore.timezone !== null && !tzInvalid ? preferencesStore.timezone : null;
        const time = now.toLocaleTimeString(container.i18n.locale, {
            hour: '2-digit',
            minute: '2-digit',
            hour12: preferencesStore.timeFormat !== '24h',
            ...(tz ? { timeZone: tz } : {}),
        });
        const zoneLabel = (tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone) || 'system';
        return i18nStore.t('settings.timezonePreview', { time, zone: zoneLabel });
    }

    function handleRolloverChange(e: Event) {
        const value = (e.target as HTMLInputElement).checked;
        preferencesStore.save({ rolloverEnabled: value });
    }

    function handleRolloverTriggerChange(e: Event) {
        const value = (e.target as HTMLSelectElement).value as RolloverTriggerTime;
        preferencesStore.save({ rolloverTriggerTime: value });
    }

    function handleShowEmptyDaysChange(e: Event) {
        const value = (e.target as HTMLInputElement).checked;
        preferencesStore.save({ showEmptyDays: value });
    }

    function handlePersistActiveFiltersChange(e: Event) {
        const value = (e.target as HTMLInputElement).checked;
        preferencesStore.setPersistActiveFilters(value);
    }

    function handleDeleteConfirmationChange(e: Event) {
        const value = (e.target as HTMLSelectElement).value as 'instant' | 'confirm';
        preferencesStore.setDeleteConfirmation(value);
    }

    function handleTimeFormatChange(e: Event) {
        const value = (e.target as HTMLSelectElement).value as '12h' | '24h';
        preferencesStore.setTimeFormat(value);
    }

    function handleTimezoneInput(e: Event) {
        const raw = (e.target as HTMLInputElement).value.trim();
        timezoneInput = raw;
        if (raw === '') {
            tzInvalid = false;
            preferencesStore.setTimezone(null);
            return;
        }
        if (isValidTimeZone(raw)) {
            tzInvalid = false;
            preferencesStore.setTimezone(raw);
        } else {
            // Keep the previous valid zone in place; flag the input as invalid.
            tzInvalid = true;
        }
    }

</script>

<Modal title={i18nStore.t('modal.settings')} onclose={onclose}>
    <div class="settings">
        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.language')}</legend>
            <label class="field">
                <span class="label" id="language-label">{i18nStore.t('settings.language')}</span>
                <select
                    class="select"
                    id="language-select"
                    value={preferencesStore.locale}
                    onchange={handleLanguageChange}
                    aria-labelledby="language-label"
                >
                    {#each i18nStore.availableLocales as locale (locale)}
                        <option value={locale}>{languageName(locale)}</option>
                    {/each}
                </select>
            </label>
            <p class="hint">{i18nStore.t('settings.languageHint')}</p>
        </fieldset>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.time')}</legend>
            <label class="field">
                <span class="label" id="time-format-label">{i18nStore.t('settings.timeFormat')}</span>
                <select class="select" value={timeFormat} onchange={handleTimeFormatChange} aria-labelledby="time-format-label" id="time-format-select">
                    <option value="12h">{i18nStore.t('settings.time12h')}</option>
                    <option value="24h">{i18nStore.t('settings.time24h')}</option>
                </select>
            </label>
            <label class="field">
                <span class="label" id="tz-label">{i18nStore.t('settings.timezone')}</span>
                <input
                    class="select tz-input"
                    list="tz-options"
                    id="tz-input"
                    value={timezoneInput}
                    oninput={handleTimezoneInput}
                    placeholder={i18nStore.t('settings.timezonePlaceholder')}
                    aria-labelledby="tz-label"
                    aria-invalid={tzInvalid}
                />
                <datalist id="tz-options">
                    {#each tzOptions as tz}
                        <option value={tz}></option>
                    {/each}
                </datalist>
            </label>
            {#if tzInvalid}
                <!-- A dedicated role="alert" span that MOUNTS with the error:
                     screen readers announce it the moment it appears. The
                     preview span below is NOT live, so its every-keystroke
                     updates stay unannounced (USER-12). -->
                <span class="hint invalid" role="alert">{i18nStore.t('settings.timezoneInvalid')}</span>
            {:else}
                <span class="hint">{tzPreview}</span>
            {/if}
            <details class="tz-help">
                <summary>{i18nStore.t('settings.timezoneExamples')}</summary>
                <p class="tz-help-text">
                    {i18nStore.t('settings.tzHelp1')}
                    <code>{i18nStore.t('settings.tzHelp1Code')}</code>
                    {i18nStore.t('settings.tzHelp2')}
                    <code>America/Denver</code>,
                    <code>America/Boise</code>, <code>Europe/London</code>,
                    <code>Asia/Tokyo</code>, <code>Asia/Kolkata</code>,
                    <code>Australia/Sydney</code>, <code>UTC</code>.
                </p>
                <p class="tz-help-text">
                    {i18nStore.t('settings.tzHelp3')}
                </p>
                <p class="tz-help-text">
                    {i18nStore.t('settings.tzHelp4')}
                    <a href="https://en.wikipedia.org/wiki/List_of_tz_database_time_zones" target="_blank" rel="noopener noreferrer">{i18nStore.t('settings.wikipediaLink')} &rarr;</a>
                </p>
            </details>
        </fieldset>

        <fieldset class="section">
            <legend class="section-heading">{i18nStore.t('settings.behavior')}</legend>
            <label class="checkbox-field">
                <input type="checkbox" checked={rolloverEnabled} onchange={handleRolloverChange} id="rollover-enabled" />
                <span>{i18nStore.t('settings.autoRollover')}</span>
            </label>
            <label class="checkbox-field">
                <input
                    type="checkbox"
                    checked={showEmptyDays}
                    onchange={handleShowEmptyDaysChange}
                    id="show-empty-days"
                />
                <span>{i18nStore.t('settings.showEmptyDays')}</span>
            </label>
            <label class="checkbox-field">
                <input
                    type="checkbox"
                    checked={persistActiveFilters}
                    onchange={handlePersistActiveFiltersChange}
                    id="persist-active-filters"
                />
                <span>{i18nStore.t('settings.persistFilters')}</span>
            </label>
            {#if rolloverEnabled}
                <label class="field">
                    <span class="label" id="rollover-trigger-label">{i18nStore.t('settings.rolloverTime')}</span>
                    <select class="select" value={rolloverTriggerTime} onchange={handleRolloverTriggerChange} aria-labelledby="rollover-trigger-label" id="rollover-trigger-select">
                        <option value="midnight">{i18nStore.t('settings.rolloverMidnight')}</option>
                        <option value="9am">{i18nStore.t('settings.rollover9am')}</option>
                        <option value="manual">{i18nStore.t('settings.rolloverManual')}</option>
                    </select>
                </label>
            {/if}
            <label class="field">
                <span class="label" id="delete-confirm-label">{i18nStore.t('settings.deleteConfirmation')}</span>
                <select class="select" value={deleteConfirmation} onchange={handleDeleteConfirmationChange} aria-labelledby="delete-confirm-label" id="delete-confirm-select">
                    <option value="instant">{i18nStore.t('settings.deleteInstant')}</option>
                    <option value="confirm">{i18nStore.t('settings.deleteAsk')}</option>
                </select>
            </label>
        </fieldset>

        <TagsPanel />
        <HolidaysPanel />
        <TransferPanel />

                <section class="section" aria-label={i18nStore.t('settings.panelSettings')}>
            <h3 class="section-heading">{i18nStore.t('settings.panel')}</h3>
            <p class="hint">{i18nStore.t('settings.panelHint')} <kbd>Ctrl</kbd>+<kbd>\</kbd></p>
        </section>

        <ShortcutsPanel />
    </div>
</Modal>


<style>
    .settings {
        display: flex;
        flex-direction: column;
        gap: 20px;
    }

    .tz-input {
        width: 180px;
        font-family: inherit;
        box-sizing: border-box;
    }

    .tz-input[aria-invalid="true"] {
        border-color: var(--color-danger);
    }

    .tz-help {
        margin-top: 4px;
        font-size: 12px;
        color: var(--color-text-secondary);
    }

    .tz-help summary {
        cursor: pointer;
        user-select: none;
        color: var(--color-text-secondary);
        padding: 2px 0;
    }

    .tz-help summary:hover {
        color: var(--color-text);
    }

    .tz-help-text {
        margin: 6px 0 8px;
        line-height: 1.5;
    }

    .tz-help code {
        background: var(--color-surface-dim);
        border: 1px solid var(--color-border);
        border-radius: 4px;
        padding: 1px 5px;
        font-family: monospace;
        font-size: 11px;
    }

    .tz-help a {
        color: var(--color-accent);
        text-decoration: none;
    }

    .tz-help a:hover {
        text-decoration: underline;
    }
</style>
