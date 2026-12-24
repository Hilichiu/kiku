import { createEffect, createMemo, createSignal, For, Match, onCleanup, Switch } from "solid-js";
import type { JSX } from "solid-js/jsx-runtime";
import { Portal } from "solid-js/web";
import { parseHtml } from "#/src/lib/dom";
import { useCollectGlossaryImgs } from "#/src/hooks/glossary";
import { usePictureModalTransition } from "#/src/hooks/transition";
import { useAnkiFieldContext } from "#/src/contexts/AnkiFieldsContext";
import { useGeneralContext } from "#/src/contexts/GeneralContext";
import { useCardContext } from "#/src/contexts/CardContext";

export function PictureModal() {
  const { $card, $setCard } = useCardContext();
  const { $general, isAnkiWeb, isAnkiMobile, isAnkiDesktop } = useGeneralContext();
  const { $ankiFields } = useAnkiFieldContext();
  const { $setPictureModal } = usePictureModalTransition();
  const [$showAll, $setShowAll] = createSignal(false);
  const [$mobileStyle, $setMobileStyle] = createSignal<JSX.CSSProperties | undefined>(undefined);
  const $isOpen = createMemo(() => Boolean($card.pictureModal));
  const collectGlossaryImgs = useCollectGlossaryImgs();

  createEffect(() => {
    if (!isAnkiDesktop || typeof pycmd === "undefined" || !$isOpen()) return;
    pycmd("kiku:modal:open");
    onCleanup(() => pycmd("kiku:modal:close"));
  });

  createEffect(() => {
    if (!isAnkiMobile || !$card.pictureModal) {
      $setMobileStyle(undefined);
      return;
    }

    const update = () => {
      const rect = $general.layoutRef?.getBoundingClientRect();
      const layoutTop = rect ? rect.top + window.scrollY : 0;
      const layoutLeft = rect ? rect.left + window.scrollX : 0;
      const contentRect = $general.contentRef?.getBoundingClientRect();
      const contentHeight = contentRect ? contentRect.height : 0;
      const vv = window.visualViewport;
      const width = vv ? vv.width : window.innerWidth;
      const height = vv ? vv.height : window.innerHeight;
      const rawTop = (vv ? vv.offsetTop + window.scrollY : window.scrollY) - layoutTop;
      const maxTop = Math.max(contentHeight - height, 0);
      const top = Math.min(Math.max(rawTop, 0), maxTop);
      const left = (vv ? vv.offsetLeft + window.scrollX : window.scrollX) - layoutLeft;
      $setMobileStyle({
        top: `${top}px`,
        left: `${left}px`,
        width: `${width}px`,
        height: `${height}px`,
      });
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    update();
    const vv = window.visualViewport;
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    vv?.addEventListener("scroll", update);
    vv?.addEventListener("resize", update);

    onCleanup(() => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      vv?.removeEventListener("resize", update);
    });
  });

  const $allPictures = createMemo(() => {
    const pics = new Map<string, string>(); // src -> html
    const addImages = (doc: Document) => {
      for (const img of doc.querySelectorAll("img")) {
        const src = img.getAttribute("src");
        if (src) {
          pics.set(src, img.outerHTML);
        }
      }
    };

    addImages(parseHtml($ankiFields.Picture));
    addImages(parseHtml($ankiFields.DefinitionPicture));
    for (const pic of collectGlossaryImgs($ankiFields.Glossary)) {
      pics.set(pic.src, pic.html);
    }

    return Array.from(pics.entries()).map(([src, html]) => ({ src, html }));
  });

  return (
    <Portal mount={$general.layoutRef}>
      <div
        part="picture-modal"
        class="z-40 inset-0 w-full h-full p-4 sm:p-8 bg-black/75 flex flex-col transition-opacity overflow-auto tappable"
        classList={{
          fixed: !isAnkiWeb && !isAnkiMobile,
          absolute: isAnkiWeb || isAnkiMobile,
          hidden: !$card.pictureModal,
        }}
        style={$mobileStyle()}
        on:click={() => $setPictureModal(undefined)}
        on:touchend={(e) => e.stopPropagation()}
      >
        <div
          class="z-10"
          classList={{
            hidden: $allPictures().length < 2,
            "absolute top-4 right-4 sm:top-8 sm:right-8": !$showAll(),
            "flex justify-end items-center mb-4 sticky top-0 rounded-lg": $showAll(),
          }}
        >
          <button
            type="button"
            class="btn btn-sm btn-neutral"
            on:click={(e) => {
              e.stopPropagation();
              $setShowAll((prev) => !prev);
            }}
            on:touchend={(e) => e.stopPropagation()}
          >
            {$showAll() ? "Back to image" : "All images"}
          </button>
        </div>

        <div class="flex-1 min-h-0 flex justify-center items-center">
          <Switch>
            <Match when={!$showAll()}>
              <div
                class="transition-all w-full h-full flex justify-center items-center [&_img]:max-w-full [&_img]:max-h-full [&_img]:object-contain [&_*:not(img)]:contents"
                innerHTML={$card.pictureModal ?? ""}
              ></div>
            </Match>
            <Match when={$showAll()}>
              <div class="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2 sm:gap-4 w-full max-w-7xl mx-auto justify-center">
                <For each={$allPictures()}>
                  {(pic) => (
                    <div
                      class="aspect-square relative rounded-lg overflow-hidden flex items-center justify-center cursor-pointer sm:hover:scale-105 transition-transform group tappable"
                      on:click={(e) => {
                        e.stopPropagation();
                        $setCard("pictureModal", pic.html);
                        $setShowAll(false);
                      }}
                      on:touchend={(e) => e.stopPropagation()}
                    >
                      <div
                        class="absolute inset-0 bg-cover bg-center"
                        style={{
                          "background-image": `url("${pic.src}")`,
                          transform: "scale(1.1)",
                          "-webkit-filter": "blur(16px) brightness(0.5)",
                          filter: "blur(16px) brightness(0.5)",
                        }}
                      />
                      <div
                        class="relative z-10 w-full h-full [&_img]:w-full [&_img]:h-full [&_img]:object-contain"
                        innerHTML={pic.html}
                      />
                    </div>
                  )}
                </For>
              </div>
            </Match>
          </Switch>
        </div>
      </div>
    </Portal>
  );
}
