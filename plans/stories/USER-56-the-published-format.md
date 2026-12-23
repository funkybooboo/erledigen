# USER-56: The published format

As an app user, I want the export format documented field by
field, so that my data is legible to anyone I hand it to --
including tools that are not this one.

**Status**: planned
**Version**: v0.23.0

## Acceptance criteria

- [ ] Given the versioned snapshot format, when a stranger reads
      the export docs, then every field is documented per version,
      with the stability promise (ADR-008) stated publicly.

## Notes

Idea 74's publishing clause. The format is already versioned,
lossless, and forward-mapping; publishing is the promise
completing itself -- documentation work over an existing format,
not new machinery.

Cross-cutting: docs only -- no runtime surface changes.
