// Plain-English labels for the Erledigen restore model. States are what
// each device's Routines screen shows; steps are what the user does or
// what happens to them. No variable names.

export const title = "Erledigen restore: what each screen shows";

export const state = (v) => ({
    "Device A (you restore here)": aState(v),
    "Device B (open elsewhere)": bState(v),
});

function aState(v) {
    if (!v.restored) return "browsing, everything fresh";
    if (!v.originRefetched)
        return "restore accepted, refetching own world";
    return v.originRoutinesWired
        ? "screen fresh again"
        : "screen still shows deleted routines after its own refetch";
}

function bState(v) {
    if (!v.restored) return "browsing, everything fresh";
    if (v.inFlight) return "restore happening, notice on its way";
    if (!v.bystanderSignal) return "browsing";
    return v.bystanderRoutinesWired
        ? "heard the notice, refetched, fresh"
        : "screen still shows deleted routines, forever";
}

export const step = (action, from, to) => {
    if (action === "Restore")
        return "you restore a backup: every table swaps at once";
    if (action === "DeliverSignal")
        return to.bystanderRoutinesWired
            ? "device B gets the all-data-replaced notice and refetches"
            : "device B gets the notice, but its routines store never hears it";
    if (action === "OriginRefetch")
        return to.originRoutinesWired
            ? "device A's own refetch heals its screen"
            : "device A's refetch list forgets the routines store";
    return null; // hide browsing/Done no-ops
};
