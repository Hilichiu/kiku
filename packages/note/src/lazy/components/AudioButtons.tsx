import { createEffect, createSignal, onCleanup } from "solid-js";
import type { JSX } from "solid-js/jsx-runtime";
import { For, Match, Portal, Show, Switch } from "solid-js/web";
import { useCardContext } from "#/src/contexts/CardContext";
import { useAnkiFieldContext } from "#/src/contexts/AnkiFieldsContext";
import { useGeneralContext } from "#/src/contexts/GeneralContext";
import { PlayIcon } from "./Icons";

function NotePlayIcon(props: { "on:click"?: () => void; color: "primary" | "secondary" }) {
  return (
    <button on:click={props["on:click"]} on:touchend={(e) => e.stopPropagation()}>
      <PlayIcon
        class="bg-primary rounded-full text-primary-content p-1 w-8 h-8 cursor-pointer"
        classList={{
          "bg-primary text-primary-content": props.color === "primary",
          "bg-secondary text-secondary-content": props.color === "secondary",
        }}
      />
    </button>
  );
}

function NotePlayIcons() {
  const { $ankiFields } = useAnkiFieldContext();
  const { $card } = useCardContext();
  const { logger } = useGeneralContext();

  const stopAllAudios = () => {
    const exprAudio = $card.expressionAudioRef?.querySelector("audio");
    if (exprAudio instanceof HTMLAudioElement) {
      exprAudio.pause();
      exprAudio.currentTime = 0;
    }
    $card.sentenceAudios?.forEach((el) => {
      if (el instanceof HTMLAudioElement) {
        el.pause();
        el.currentTime = 0;
      }
    });
  };

  return (
    <>
      <Show when={$ankiFields.ExpressionAudio}>
        <NotePlayIcon
          color="primary"
          on:click={() => {
            logger.debug("[AudioButtons] click: expression");
            stopAllAudios();
            $card.expressionAudioRef?.querySelector("a")?.click();
            void $card.expressionAudioRef?.querySelector("audio")?.play();
          }}
        ></NotePlayIcon>
      </Show>
      <For each={$card.sentenceAudios}>
        {(el, i) => (
          <NotePlayIcon
            color="secondary"
            on:click={() => {
              logger.debug("[AudioButtons] click: sentence", i());
              stopAllAudios();
              el.click();
              if (el instanceof HTMLAudioElement) void el.play();
            }}
          ></NotePlayIcon>
        )}
      </For>
    </>
  );
}

export function AudioButtons(props: { position: 1 | 2 }) {
  const { $general, isAnkiWeb, isAnkiMobile } = useGeneralContext();
  const [$containerRef, $setContainerRef] = createSignal<HTMLDivElement>();
  const [$mobileStyle, $setMobileStyle] = createSignal<JSX.CSSProperties | undefined>(undefined);

  createEffect(() => {
    if (props.position !== 2 || !isAnkiMobile) {
      $setMobileStyle(undefined);
      return;
    }

    let hasInitialized = false;
    const update = () => {
      const vv = window.visualViewport;
      if (hasInitialized && vv && vv.scale > 1.01) return;

      const rect = $general.layoutRef?.getBoundingClientRect();
      const layoutTop = rect ? rect.top + window.scrollY : 0;
      const contentHeight = $general.contentRef?.offsetHeight ?? 0;
      const isZoomed = Boolean(vv && vv.scale > 1.01);
      const viewportHeight = isZoomed
        ? document.documentElement.clientHeight || window.innerHeight
        : vv
          ? vv.height
          : window.innerHeight;
      const viewportBottom = isZoomed
        ? window.scrollY + viewportHeight
        : vv
          ? vv.offsetTop + vv.height + window.scrollY
          : window.scrollY + window.innerHeight;
      const elHeight = $containerRef()?.offsetHeight ?? 32;
      const bottomOffset = 16;
      const leftOffset = 16;
      const rawTop = viewportBottom - layoutTop - elHeight - bottomOffset;
      const maxTop = Math.max(
        contentHeight - elHeight - bottomOffset,
        viewportHeight - layoutTop - elHeight - bottomOffset,
      );
      hasInitialized = true;
      $setMobileStyle({
        top: `${Math.min(Math.max(rawTop, 0), maxTop)}px`,
        left: `${leftOffset}px`,
        bottom: "auto",
      });
    };

    update();
    const vv = window.visualViewport;
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    vv?.addEventListener("scroll", update);
    vv?.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    if ($general.contentRef) ro.observe($general.contentRef);

    onCleanup(() => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      vv?.removeEventListener("resize", update);
      ro.disconnect();
    });
  });

  return (
    <Switch>
      <Match when={props.position === 1}>
        <NotePlayIcons />
      </Match>
      <Match when={props.position === 2}>
        <Portal mount={$general.layoutRef}>
          <div
            ref={$setContainerRef}
            class="bottom-4 left-4 flex sm:hidden flex-col gap-2 items-center animate-fade-in-sm"
            classList={{
              fixed: !isAnkiWeb && !isAnkiMobile,
              absolute: isAnkiWeb || isAnkiMobile,
            }}
            style={$mobileStyle()}
          >
            <NotePlayIcons />
          </div>
        </Portal>
      </Match>
    </Switch>
  );
}
