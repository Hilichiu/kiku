import { createMemo, ErrorBoundary, For, Show } from "solid-js";
import type { DatasetProp } from "#/src/lib/config";
import type { PitchInfo } from "#/src/lib/hatsuon";
import type { PitchType } from "#/src/lib/types";
import { useCtxContext } from "#/src/contexts/CtxContext";
import { useGeneralContext } from "#/src/contexts/GeneralContext";
import { usePitch } from "#/src/hooks/pitch";

export function Pitches() {
  const { $pitchInfos, $ipaEntries } = usePitch();

  return (
    <Show
      when={$pitchInfos().length > 0}
      fallback={
        <For each={$ipaEntries()}>
          {(entry) => (
            <div class="text-base-content-calm font-normal animate-fade-in-sm whitespace-nowrap">
              {entry}
            </div>
          )}
        </For>
      }
    >
      <For each={$pitchInfos()}>
        {(pitchInfo, index) => {
          return <Pitch pitchInfo={pitchInfo} index={index()} />;
        }}
      </For>
    </Show>
  );
}

function Pitch(props: { pitchInfo: PitchInfo; index: number }) {
  const { $general } = useGeneralContext();
  const ctx = useCtxContext();

  return (
    <ErrorBoundary fallback={<DefaultPitch {...props} />}>
      <Show when={$general.plugin?.Pitch} fallback={<DefaultPitch {...props} />}>
        {(get) => {
          const Pitch = get();
          return (
            <Pitch
              ctx={ctx}
              index={props.index}
              pitchInfo={props.pitchInfo}
              DefaultPitch={(props) => <DefaultPitch {...props} />}
            />
          );
        }}
      </Show>
    </ErrorBoundary>
  );
}

export function DefaultPitch(props: {
  pitchInfo: PitchInfo;
  index: number;
  ref?: (ref: HTMLDivElement) => void;
}) {
  const $pitchDataset = createMemo<DatasetProp>(() => ({
    "data-pitch-type": props.pitchInfo.patternName as PitchType,
  }));

  const $pitchTypeJA = createMemo(() => {
    switch (props.pitchInfo.patternName) {
      case "heiban":
        return "平板";
      case "atamadaka":
        return "頭高";
      case "nakadaka":
        return "中高";
      case "odaka":
        return "尾高";
      case "kifuku":
        return "起伏";
    }
  });

  return (
    <div class="tooltip" data-tip={$pitchTypeJA()} ref={props.ref} {...$pitchDataset()}>
      <div class="flex items-start gap-1 animate-fade-in-sm">
        <div>
          <For each={props.pitchInfo.morae}>
            {(mora, i) => {
              return (
                <span
                  class="border-pitch text-pitch"
                  classList={{
                    "border-t-2": props.pitchInfo.pattern[i()] === 1,
                    "pitch-segment":
                      props.pitchInfo.pattern[i()] === 1 && props.pitchInfo.pattern[i() + 1] === 0,
                  }}
                >
                  {mora}
                </span>
              );
            }}
          </For>
        </div>
        <div class="text-sm px-0.5 rounded-sm leading-tight bg-pitch text-pitch-content">
          {props.pitchInfo.pitchNum}
        </div>
      </div>
    </div>
  );
}
