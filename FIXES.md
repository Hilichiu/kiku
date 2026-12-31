# AnkiMobile & macOS Fixes

Custom patches maintained on this fork for **AnkiMobile 26.10.3 (iOS 26)** and **Anki Desktop (macOS)**.

## What Changed

### 1. AnkiMobile (`fix/ankimobile-layout-and-rendering`)
- **Image blur background & NSFW blur:** Replaced Tailwind v4's Shadow-DOM-fragile composed `filter` variable chain with explicit `filter: blur(16px) brightness(0.5);` and `transform: scale(1.1);` in:
  - `packages/note/src/styles/components.css`
  - `packages/note/src/lazy/components/PictureModal.tsx`
- **Image modal centering & floating audio button:** Added `isAnkiMobile` detection (`iphone` / `ipad` class on `<html>`) and anchored `PictureModal` and floating `AudioButtons` to `window.visualViewport` (clamped to the card's `contentRef` height so AnkiMobile Preview never scrolls infinitely):
  - `packages/note/src/index.tsx`
  - `packages/note/src/contexts/GeneralContext.tsx`
  - `packages/note/script/generate-ssr-template.tsx`
  - `packages/note/src/lazy/components/PictureModal.tsx`
  - `packages/note/src/lazy/components/AudioButtons.tsx`
  - `packages/note/src/styles/base.css`
  - `packages/note/src/hooks/transition.ts`
- **Kanji tooltip arrow:** Replaced the oversized `size-8 -translate-y-6` rotated square with a properly sized `size-3` (`12px × 12px`) diamond arrow positioned cleanly behind the tooltip content in:
  - `packages/note/src/lazy/contexts/KanjiTooltipContext.tsx`

### 2. macOS Anki Desktop (`fix/macos-hide-toolbar-on-modal`)
- **Hide top toolbar when image modal opens:** Sends `pycmd("kiku:modal:open")` / `pycmd("kiku:modal:close")` from `PictureModal.tsx` on Anki Desktop, and handles them in the `Kiku Note Manager` add-on (`hooks.py`) by collapsing `mw.toolbar.web` (and restoring it on close, card change, or leaving review). Respects Anki's **auto-hide top bar** setting so the toolbar stays hidden after closing the modal during review:
  - `packages/note/src/lazy/components/PictureModal.tsx`
  - `packages/addon/src/hooks.py`

### 3. Additional Fixes & Customizations (on `fix/macos-hide-toolbar-on-modal`)
- **Symmetrical image modal centering:** Floated the **"All images"** button in the top-right corner when viewing a single image and hid its wrapper when there are fewer than 2 images (removing the empty `mb-4` gap). Switched the single image container to `flex-1 min-h-0` + `w-full h-full` with `max-w-full max-h-full object-contain` so top and bottom margins match cleanly inside `p-4 sm:p-8`:
  - `packages/note/src/lazy/components/PictureModal.tsx`
- **AnkiMobile pinch-zoom fixes (`isAnkiMobile` only):**
  - Switched `PictureModal` to unscaled layout-viewport dimensions (`document.documentElement.clientWidth` / `clientHeight`, `left: "0px"`, `window.scrollY` clamped to `[0, contentHeight - height]`) using a pure `offsetTop`/`offsetLeft` DOM walk (`getDocumentOffset`), and skipped scroll/resize repositioning while `visualViewport.scale > 1.01` after initial open. Fixes infinite horizontal panning, wrong initial offset, and the "zoomed-out" modal box when opening while zoomed in.
  - Skipped `document.startViewTransition` in `usePictureModalTransition` on AnkiMobile when `visualViewport.scale > 1.01` to avoid stuck zoomed snapshots and blank bottom strips on close.
  - Applied the same `hasInitialized` + `visualViewport.scale > 1.01` guard and unscaled layout-viewport fallback (`left: "16px"`) to floating `AudioButtons` so flipping a card while zoomed or panning around doesn't displace the play button.
  - Files: `packages/note/src/lazy/components/PictureModal.tsx`, `packages/note/src/lazy/components/AudioButtons.tsx`, `packages/note/src/hooks/transition.ts`
- **Removed bottom-right external link icons (JPDB, Jisho, Google):**
  - `packages/note/src/lazy/components/Definition.tsx`
- **English IPA pronunciation in `PitchPosition`:** On English cards (Latin text with no hiragana, katakana, or kanji in `Expression`), parses IPA entries from `PitchPosition` (`<li>`, `<div>`, `<p>`, `<br>`, or plain-text lines), strips Yomitan dictionary title headers (`<i>(...)</i>` and plain leading balanced `(...)` titles before `/`), splits concatenated flag-prefixed IPAs on the same line (e.g., `🇺🇸 /ɡræsp/🇬🇧 /ɡrɑːsp/`), keeps only the US pronunciation when present (falling back to remaining entries if no US entry exists), strips flag emojis and wrapping accent labels (e.g., `(🇺🇸) /dræb/` → `/dræb/`), deduplicates, and renders them centered in the existing `.pitch-field` slot below the word with `flex-wrap` support:
  - `packages/note/src/hooks/pitch.ts`
  - `packages/note/src/lazy/components/Pitches.tsx`
  - `packages/note/src/styles/components.css`
  - `packages/note/src/hooks/pitch.test.ts`
- **AnkiMobile `data-tip` tooltips (Kiku Settings, Mod, Pitch):** Added an unlayered `.tooltip[data-tip]::before { content: attr(data-tip); }` rule so WebKit/iOS `WKWebView` renders tooltip text directly instead of failing to resolve `attr()` through Tailwind v4's `--tw-content` custom property (which showed an empty tooltip pill):
  - `packages/note/src/styles/main.css`
- **Silent change-gated notes cache auto-export on sync (Anki Desktop add-on):** Hooked `gui_hooks.sync_will_start` to check a lightweight SQLite fingerprint (`SELECT COUNT(*), COALESCE(MAX(mod), 0), COALESCE(SUM(mod), 0) FROM notes` + chunk count) stored as `"sourceFingerprint"` in `_kiku_notes_manifest.json`. Skips instantly when nothing changed (safe with periodic auto-sync addons; zero popups, zero disk writes, zero extra media uploads). When notes are added, edited, or deleted, runs a silent export (`show_progress_override=False`, no popup or toast) before sync starts so mobile receives the updated cache in that same sync. Manual menu exports keep their existing progress dialog and popup. Controlled by `"export_notes_on_sync"` (defaults to `true`):
  - `packages/addon/src/export_notes.py`
  - `packages/addon/src/hooks.py`
  - `packages/addon/config.json`

> **Safe for other platforms:** All AnkiMobile JS positioning and zoom guards are gated behind `isAnkiMobile`, and the toolbar toggle is gated behind `isAnkiDesktop`. AnkiDroid positioning/zoom behavior is unchanged.

---

## How to Build

```bash
pnpm install
ANKI_COLLECTION_MEDIA_PATH=/tmp npm --prefix packages/note run build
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
1. **Back up** your existing 6 `_kiku*` files listed above from your Anki `collection.media` folder.
   - macOS path: `~/Library/Application Support/Anki2/<Profile>/collection.media/`
2. **Copy** the 6 newly built files from `packages/note/dist/` into `collection.media/`.
   - Your cards, fields, images, audio, `_kiku_config.json`, and `_kiku_notes_*.json.gz` are **not** modified.
3. In **Anki Desktop**, run **Tools → Check Media**, then click **Sync**.
4. In **AnkiMobile (iOS)**, tap **Sync**, then **force-quit and reopen** AnkiMobile once to clear any cached files.

### macOS Add-on Patches (Toolbar Hide & Sync Auto-Export)
1. Back up your existing `export_notes.py` and `hooks.py` from `Kiku Note Manager`:
   - macOS path: `~/Library/Application Support/Anki2/addons21/408592650/src/`
2. Copy `packages/addon/src/export_notes.py` and `packages/addon/src/hooks.py` to that location.
3. **Fully quit (`Cmd+Q`) and reopen Anki Desktop.**

---

## How to Verify
- **AnkiMobile:** Open **Kiku Settings** (gear icon), check the commit hash under the **菊** logo, and tap an `(i)` info icon (tooltip text renders instead of an empty pill). Tap an image (blur background + centered modal), pinch-zoom and pan inside the modal, zoom in before opening/closing the modal, zoom in before flipping a card (audio button stays pinned), switch to a long dictionary (no bottom-right external link icons), tap a kanji (small arrow), and check **Browse → Edit → Preview** (no infinite scroll).
- **macOS:** Click an image during review—the top toolbar hides while the modal is open and reappears (or stays hidden if auto-hide is enabled) when closed, and top/bottom modal margins are even.
- **Sync auto-export:** After restarting Anki Desktop, press **Sync** once (no popup appears) and confirm `_kiku_notes_manifest.json` contains `"sourceFingerprint"`. Pressing **Sync** again without editing notes leaves its modification timestamp unchanged; editing a note and syncing updates it silently.

## Notes
- **Generate notes cache** in `Kiku Note Manager` is safe to run and will **not** overwrite these fixes.
- **Delete Kiku files** will remove `_kiku*` files from `collection.media` (your cards stay safe; re-copy the 6 files and regenerate cache to restore).
- Updating the **Kiku** note type via its built-in updater or updating the **Kiku Note Manager** add-on from AnkiWeb will overwrite these local patches; updating Anki Desktop itself will not.

## Rollback
Copy your backed-up `_kiku*` files back into `collection.media/` (and `export_notes.py` / `hooks.py` back into `addons21/408592650/src/`), then run **Tools → Check Media**, **Sync**, and restart Anki Desktop.
