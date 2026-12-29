# Release Notes

## 27.0.1 — 2026-12-30

### Added

- Set `teamMailV1: true` in `events.read()` or `connectEvents()` to receive `reply.updated` events.

- Use `reply` for guarded JSON replies or `replyMultipart` for guarded replies with files.
- Both methods check server support before submission and report uncertain outcomes without automatic retries.

### Changed

- Define Phase 1 requirements for typed mail verification, inspection, reply previews, guarded replies, resolution, and optional events.
- Clarify that consumers must test the package archive before using the new API.

## 27.0.0 — 2026-12-27

### Changed

- Update `@eliware/common` and `@eliware/test` to 27.0.0.
