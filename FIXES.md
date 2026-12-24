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
- **Hide top toolbar when image modal opens:** Sends `pycmd("kiku:modal:open")` / `pycmd("kiku:modal:close")` from `PictureModal.tsx` on Anki Desktop, and handles them in the `Kiku Note Manager` add-on (`hooks.py`) by collapsing `mw.toolbar.web` (and restoring it on close, card change, or leaving review):
  - `packages/note/src/lazy/components/PictureModal.tsx`
  - `packages/addon/src/hooks.py`

> **Safe for other platforms:** All AnkiMobile JS positioning is gated behind `isAnkiMobile`, and the toolbar toggle is gated behind `isAnkiDesktop`. AnkiDroid behavior is unchanged.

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

### macOS Top Toolbar Hide (Optional)
1. Back up your existing `hooks.py` from `Kiku Note Manager`:
   - macOS path: `~/Library/Application Support/Anki2/addons21/408592650/src/hooks.py`
2. Copy `packages/addon/src/hooks.py` to that location.
3. **Fully quit (`Cmd+Q`) and reopen Anki Desktop.**

---

## How to Verify
- **AnkiMobile:** Open **Kiku Settings** (gear icon) and check the commit hash under the **菊** logo. Tap an image (blur background + centered modal), switch to a long dictionary (audio button stays pinned), tap a kanji (small arrow), and check **Browse → Edit → Preview** (no infinite scroll).
- **macOS:** Click an image during review—the top toolbar hides while the modal is open and reappears when closed.

## Notes
- **Generate notes cache** in `Kiku Note Manager` is safe to run and will **not** overwrite these fixes.
- **Delete Kiku files** will remove `_kiku*` files from `collection.media` (your cards stay safe; re-copy the 6 files and regenerate cache to restore).
- Updating the **Kiku** note type via its built-in updater or updating the **Kiku Note Manager** add-on from AnkiWeb will overwrite these local patches; updating Anki Desktop itself will not.

## Rollback
Copy your backed-up `_kiku*` files back into `collection.media/` (and `hooks.py` back into `addons21/408592650/src/`), then run **Tools → Check Media**, **Sync**, and restart Anki Desktop.
