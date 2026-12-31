# Custom Fork Fixes & Features

All custom patches maintained on the `custom` branch (relative to upstream `origin/main` at `2a7b295`) for **AnkiMobile (iOS / iPadOS)** and **Anki Desktop (macOS)**.

> **Safe for other platforms:** AnkiMobile positioning and zoom guards are gated behind `isAnkiMobile` (`iphone` / `ipad` class on `<html>`), and toolbar toggling is gated behind `isAnkiDesktop`. AnkiDroid positioning and zoom behavior are unchanged.

---

## 1. AnkiMobile (iOS / iPadOS)

### Image Blur Background & NSFW Blur
Replaced Tailwind v4's Shadow-DOM-fragile composed `filter` variable chain with explicit `filter: blur(16px) brightness(0.5);` (`-webkit-filter` prefixed) and `transform: scale(1.1);` so blurred backgrounds and NSFW blurs render reliably in iOS `WKWebView`:
- `packages/note/src/styles/components.css`
- `packages/note/src/lazy/components/PictureModal.tsx`

### Platform Detection (`isAnkiMobile`) & Viewport Anchoring
Added `isAnkiMobile` detection (checks `iphone` / `ipad` classes on `<html>`) and propagated it through `KikuHost`, `GeneralContext`, and SSR template generation. Anchored `PictureModal` and floating `AudioButtons` to the visible viewport (clamped to `contentRef` height so AnkiMobile Preview never scrolls infinitely):
- `packages/note/src/index.tsx`
- `packages/note/src/contexts/GeneralContext.tsx`
- `packages/note/script/generate-ssr-template.tsx`
- `packages/note/src/lazy/components/PictureModal.tsx`
- `packages/note/src/lazy/components/AudioButtons.tsx`

### Pinch-Zoom Fixes (`isAnkiMobile` only)
- **`PictureModal`:** Uses unscaled layout-viewport dimensions (`document.documentElement.clientWidth` / `clientHeight`, `left: "0px"`, `window.scrollY` clamped to `[0, contentHeight - height]`) with a pure `offsetTop`/`offsetLeft` DOM walk (`getDocumentOffset`), and skips scroll/resize repositioning after initial open while `visualViewport.scale > 1.01`. Prevents infinite horizontal panning, wrong initial offsets, and "zoomed-out" modal boxes when opening while zoomed in.
- **`usePictureModalTransition`:** Skips `document.startViewTransition` on AnkiMobile when `visualViewport.scale > 1.01` to avoid stuck zoomed snapshots and blank bottom strips on close. Scopes `view-transition-name: modal-fade` to `:root[data-modal-transition="true"]`.
- **Floating `AudioButtons`:** Applies the same `hasInitialized` + `visualViewport.scale > 1.01` guard and unscaled layout-viewport fallback (`left: "16px"`) so flipping a card while zoomed or panning doesn't displace the play button.
- Files:
  - `packages/note/src/lazy/components/PictureModal.tsx`
  - `packages/note/src/lazy/components/AudioButtons.tsx`
  - `packages/note/src/hooks/transition.ts`
  - `packages/note/src/styles/base.css`

### Kanji Tooltip Arrow
Replaced the oversized `size-8 -translate-y-6` rotated square with a `size-3` (`12px × 12px`) diamond arrow positioned cleanly behind the tooltip content, and adjusted `offset.mainAxis` from `-5` to `6`:
- `packages/note/src/lazy/contexts/KanjiTooltipContext.tsx`

### `data-tip` Tooltips (Kiku Settings, Mod, Pitch)
Added an unlayered `.tooltip[data-tip]::before { content: attr(data-tip); }` rule so iOS/WebKit renders tooltip text directly instead of failing to resolve `attr()` through Tailwind v4's `--tw-content` custom property (which previously produced an empty pill):
- `packages/note/src/styles/main.css`

### Same Kanji `Search` Input
Added `tappable`, `on:touchend={(e) => e.stopPropagation()}`, and `on:click` (stopping propagation and calling `.focus()`) to the `<input placeholder="Search">` so AnkiMobile's tap-zone handler doesn't intercept taps on the search box:
- `packages/note/src/lazy/components/KanjiPage.tsx`

---

## 2. macOS Anki Desktop & Add-on (`Kiku Note Manager`)

### Hide Top Toolbar When Image Modal Opens
Sends `pycmd("kiku:modal:open")` / `pycmd("kiku:modal:close")` from `PictureModal.tsx` on Anki Desktop. The add-on collapses `mw.toolbar.web` while the modal is open and restores it on close, card change (`reviewer_did_show_question`), or leaving review (`reviewer_will_end`). Respects Anki's **auto-hide top bar** setting (`mw.pm.hide_top_bar()`) so the toolbar stays hidden after closing the modal during review:
- `packages/note/src/lazy/components/PictureModal.tsx`
- `packages/addon/src/hooks.py`

### Silent Change-Gated Notes Cache Auto-Export on Sync
Hooks `gui_hooks.sync_will_start` to check a lightweight SQLite fingerprint (`SELECT COUNT(*), COALESCE(MAX(mod), 0), COALESCE(SUM(mod), 0) FROM notes` plus `chunk_count`), stored as `"sourceFingerprint"` inside `_kiku_notes_manifest.json`:
- **Nothing changed:** Skips instantly (< 1 ms) — zero popups, zero disk writes, zero extra media uploads. Safe to use with periodic auto-sync add-ons.
- **Notes added, edited, or deleted:** Runs a silent export (`show_progress_override=False`, no popup or toast) before sync begins so mobile gets the refreshed cache in that same sync.
- **Manual menu export:** Unchanged (keeps progress dialog and confirmation popup).
- Controlled by `"export_notes_on_sync"` in add-on config (defaults to `true`).
- Files:
  - `packages/addon/src/export_notes.py`
  - `packages/addon/src/hooks.py`
  - `packages/addon/config.json`

---

## 3. Cross-Platform UI & Note Customizations

### Symmetrical Image Modal Centering
Floated the **"All images"** button in the top-right corner when viewing a single image and hid its wrapper when there are fewer than 2 images (removing the empty gap). Switched the single-image container to `flex-1 min-h-0` + `w-full h-full` with `max-w-full max-h-full object-contain` so top and bottom margins match cleanly inside `p-4 sm:p-8`:
- `packages/note/src/lazy/components/PictureModal.tsx`

### Removed Bottom-Right External Links
Removed the `<ExternalLinks />` footer row (JPDB, Jisho, Google) from the definition section:
- `packages/note/src/lazy/components/Definition.tsx`

### English IPA Pronunciation in `PitchPosition`
On English cards (Latin text with no hiragana, katakana, or kanji in `Expression`), parses IPA entries from `PitchPosition` (`<li>`, `<div>`, `<p>`, `<br>`, or plain-text lines):
- Strips Yomitan dictionary title headers (`<i>(...)</i>` and plain leading balanced `(...)` titles before `/`, e.g., `(seth-oald-ipa (term))`).
- Splits concatenated flag-prefixed IPAs on the same line (e.g., `🇺🇸 /ɡræsp/🇬🇧 /ɡrɑːsp/`).
- Keeps only US pronunciations when present (falling back to remaining entries if no US entry exists).
- Strips flag emojis and wrapping accent labels (e.g., `(🇺🇸) /dræb/` → `/dræb/`), deduplicates, and renders centered in `.pitch-field` with `flex-wrap`.
- Files:
  - `packages/note/src/hooks/pitch.ts`
  - `packages/note/src/lazy/components/Pitches.tsx`
  - `packages/note/src/styles/components.css`
  - `packages/note/src/hooks/pitch.test.ts`

---

## Summary of Modified Files

| Area | Files |
| --- | --- |
| Note UI & Styling | `packages/note/src/index.tsx`, `packages/note/script/generate-ssr-template.tsx`, `packages/note/src/contexts/GeneralContext.tsx`, `packages/note/src/styles/base.css`, `packages/note/src/styles/components.css`, `packages/note/src/styles/main.css` |
| Note Components & Hooks | `packages/note/src/hooks/pitch.ts`, `packages/note/src/hooks/pitch.test.ts`, `packages/note/src/hooks/transition.ts`, `packages/note/src/lazy/components/AudioButtons.tsx`, `packages/note/src/lazy/components/Definition.tsx`, `packages/note/src/lazy/components/KanjiPage.tsx`, `packages/note/src/lazy/components/PictureModal.tsx`, `packages/note/src/lazy/components/Pitches.tsx`, `packages/note/src/lazy/contexts/KanjiTooltipContext.tsx` |
| Desktop Add-on | `packages/addon/config.json`, `packages/addon/src/export_notes.py`, `packages/addon/src/hooks.py` |

---

## How to Build

```bash
pnpm install
ANKI_COLLECTION_MEDIA_PATH=/tmp npm --prefix packages/note run build
```

Run tests:

```bash
npm --prefix packages/note test
```

Output files are written to `packages/note/dist/`:
- `_kiku.css`
- `_kiku.js`
- `_kiku_lazy.js`
- `_kiku_libs.js`
- `_kiku_shared.js`
- `_kiku_worker.js`

---

## How to Apply

### AnkiMobile (iOS) & Anki Desktop Note UI
1. **Back up** your existing 6 `_kiku*` files from your Anki `collection.media` folder:
   - macOS path: `~/Library/Application Support/Anki2/<Profile>/collection.media/`
2. **Copy** the 6 newly built files from `packages/note/dist/` into `collection.media/`.
   - Your cards, fields, images, audio, `_kiku_config.json`, and `_kiku_notes_*.json.gz` are **not** modified.
3. In **Anki Desktop**, run **Tools → Check Media**, then click **Sync**.
4. In **AnkiMobile (iOS)**, tap **Sync**, then **force-quit and reopen** AnkiMobile once to clear any cached files.

### macOS Add-on Patches (Toolbar Hide & Sync Auto-Export)
1. **Back up** your existing `export_notes.py` and `hooks.py` from `Kiku Note Manager`:
   - macOS path: `~/Library/Application Support/Anki2/addons21/408592650/src/`
2. **Copy** `packages/addon/src/export_notes.py` and `packages/addon/src/hooks.py` to that location.
3. **Fully quit (`Cmd+Q`) and reopen Anki Desktop.**

---

## How to Verify
- **AnkiMobile:** Open **Kiku Settings** (gear icon), check the commit hash under the **菊** logo, and tap an `(i)` info icon (tooltip text displays properly). Open the **Same Kanji** page and tap the **Search** box (keyboard opens and filters results). Tap an image (blur background + centered modal), pinch-zoom and pan inside the modal, zoom in before opening/closing the modal, zoom in before flipping a card (audio button stays pinned), check a long dictionary (no bottom-right external links), tap a kanji (small arrow), and check **Browse → Edit → Preview** (no infinite scroll).
- **English IPA cards:** Confirm US IPA renders cleanly without flags, accent labels, or Yomitan dictionary titles.
- **macOS toolbar:** Click an image during review—the top toolbar hides while the modal is open and reappears (or stays hidden if auto-hide is enabled) when closed, with even top/bottom modal margins.
- **Sync auto-export:** After restarting Anki Desktop, press **Sync** once (no popup appears) and confirm `_kiku_notes_manifest.json` contains `"sourceFingerprint"`. Syncing again without editing notes leaves its modification timestamp unchanged; editing a note and syncing updates it silently.

---

## Notes & Rollback
- **Generate notes cache** in `Kiku Note Manager` is safe to run and will **not** overwrite these patches.
- **Delete Kiku files** removes `_kiku*` files from `collection.media` (your cards stay safe; re-copy the 6 files and regenerate cache to restore).
- Updating the **Kiku** note type via its built-in updater or updating the **Kiku Note Manager** add-on from AnkiWeb will overwrite these local patches; updating Anki Desktop itself will not.
- **Rollback:** Copy your backed-up `_kiku*` files back into `collection.media/` (and `export_notes.py` / `hooks.py` back into `addons21/408592650/src/`), then run **Tools → Check Media**, **Sync**, and restart Anki Desktop.
