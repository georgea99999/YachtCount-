# Project rules
- Encode stable store and locker IDs in printed QR links on the published origin. Signed-out scans use only the public_locker_inventory read-only projection for an exact matching locker/store on an active vessel; authenticated editing resolves against the signed-in vessel hierarchy, so labels survive renames without granting editing access.
- Batch locker labels reuse lockerLink, select only the chosen store and paginate four unbroken labels per A4 sheet; open the print window before asynchronous QR generation to preserve Safari user activation.
- Keep the public locker screen outside the sign-in gate, retain QR parameters through crew sign-in, and refresh its narrow read-only projection periodically; never grant anonymous access to inventory tables or mutations.
- Keep mobile stock-row swipe actions in a dedicated wrapper using scroll-safe pointer gestures and existing edit/history/delete callbacks; open history and minimum-stock settings in the shared bottom sheet so desktop controls and server-enforced permissions remain intact.
- Reuse the crew and vessel dialogs with menu-style triggers in the mobile profile popover; desktop icon triggers stay separate so permissions and management actions remain consistent.
- Parse inventory CSV files with Papa Parse and validate all rows before saving through the existing inventory hook; this handles quoted fields without partial invalid imports.
- Keep inventory sorting in a shared pure utility used by the inventory view; explicit name/quantity sorts render a flat scoped list with box labels so grouping cannot override the chosen order; Default retains alphabetical products within location groups. There is no manual drag-reorder mode (removed Nov 2026 — Sort menu owns ordering).
- Authenticate each crew username as a separate account and derive vessel access and actor attribution on the server; client-selected identities must never grant access or overwrite audit authors.
- Store inventory, To Do and Deck Order in vessel-scoped cloud tables, with subscriptions cleaned up on unmount; this keeps crew devices consistent without cross-vessel browser-cache leakage.
- Create crew accounts through the authenticated crew-access function with owner checks; synthetic login emails avoid requiring crew personal email addresses.
- Route crew rename, password reset and deactivation through server-validated vessel ownership; retain inactive memberships and enforce active access in RLS so existing tokens cannot bypass deactivation or erase audit history.
- Share name normalization and synthetic-email mapping between sign-in and the crew-access function; this keeps full-name logins consistent while preserving legacy crew accounts.
- Retain deleted tasks using deleted_at in the existing vessel-scoped tasks table; permanent deletion is restricted to archived rows so clearing the folder cannot remove active tasks.
- Enforce vessel-admin (owner and junior roles) stock deletion with a restrictive DELETE policy alongside crew access policies; hiding controls is not an authorization boundary.
- Delete empty inventory boxes through an authenticated owner-validated database function that checks live stock under a write lock; this protects stock during concurrent crew changes.- Vessels may have multiple owner-role admins; admin grants and permanent removal of inactive crew go through the owner-validated crew-access function, and removal nulls user links while keeping actor name text so history survives account deletion.
- Only platform owners (public.platform_admins) may create new vessels, via the crew-access 'provision' action; there is no public vessel sign-up.
- Tasks carry a status column (todo / in_progress / completed) synced to the legacy completed flag by the sync_task_completed trigger, which also stamps completer and time; the To Do list reads status so the two never disagree.
- Desktop stock-row actions share one centered edit/history/minimum dialog; mobile retains its existing swipe callbacks and history sheet so desktop refinements do not change phone workflows.

- Keep optional inventory brand/size separate from the product name and share product display/search helpers across stock views; metadata stays searchable and survives cloud reloads and restores.
- Derive locker audit status from server-validated fully counted boxes in saved stock takes, matching stable item IDs; partial and legacy records cannot falsely mark a locker checked.
- Existing-entry editors use the shared serialized autosave hook, flush before closing, and retain drafts on failure; creation remains explicit to prevent accidental entries.
- Pin active stock editors to their original list parent and retain them through filters until successful close; autosaved location moves must not unmount drafts.
- Guided stock takes retain a session-wide expected snapshot, drafts and counted IDs across location filters; save all counted source items so prior locations remain in audit history.

- Location hierarchy uses vessel-scoped inventory_stores, inventory_lockers.store_id and custom_boxes.locker_id/store_id; boxes retain vessel-unique names so existing history/count references remain compatible. Database triggers validate locker/store/vessel agreement and guard non-empty deletion under write locks; legacy rows on other vessels remain untouched.
- Plan and validate the full CSV hierarchy with planImportLocations/resolveImportLocations before any writes; create only explicitly named missing locations in dependency-ordered batches under existing server permissions, so conflicts cannot partially import invalid rows.
- Page inventory reads in stable ID order and use searchable box pickers for large hierarchies so lists are not truncated at the Data API row limit.
- Stock Take is always scoped to one real store (no All stores/Unassigned views), except product search, which spans all stores and labels each result with store · box; the last store is remembered per device, defaulting to the first store.

- Use inventoryStores ordering helpers and atomic owner-checked RPC for location order; keep product sorts independent.
