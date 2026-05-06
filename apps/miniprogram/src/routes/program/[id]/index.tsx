import { Meta, Title } from "@solidjs/meta";
import { A, useParams } from "@solidjs/router";
import { createEffect, createResource, For, Show } from "solid-js";

import ProgramShell from "~/components/layouts/ProgramShell";
import ProgramPlayer from "~/components/programs/ProgramPlayer";
import { fetchProgramById } from "~/services/program.service";

export default function ProgramDetailRoute() {
  const params = useParams();
  const [program] = createResource(() => params.id, fetchProgramById);

  console.info("[route:/program/:id] render", { id: params.id });

  createEffect(() => {
    const current = program();
    console.info("[route:/program/:id] state", {
      id: params.id,
      loading: program.loading,
      hasProgram: Boolean(current),
      episodeCount: current?.episodes.length ?? 0,
    });
  });

  return (
    <ProgramShell>
      <main class="page-wrap program-detail">
        <Title>{program()?.name ? `${program()!.name} | Programs` : "Program details"}</Title>
        <Meta
          name="description"
          content={program()?.short_description || "Program details from the backend-powered mini app catalog."}
        />

        <A href="/" class="program-detail__back">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M19 12H5M5 12L12 19M5 12L12 5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          Back to programs
        </A>

        <Show
          when={program()}
          fallback={
            <section class="page-state">
              <div>
                <h1 class="program-detail__title">{program.loading ? "Loading program" : "Program not found"}</h1>
                <p>
                  {program.loading
                    ? "Fetching the selected program from the local backend."
                    : "The selected program is unavailable or the backend is not responding yet."}
                </p>
              </div>
            </section>
          }
        >
          {(currentProgram) => (
            <>
              <section
                class="program-detail__hero"
                style={{
                  "--program-backdrop-image": `url("${currentProgram().images.large}")`,
                  "--accent-color": currentProgram().accent,
                }}
              >
                <div class="program-detail__hero-content">
                  <span class="program-eyebrow">Program overview</span>
                  <h1 class="program-detail__title">{currentProgram().name}</h1>

                  <div class="program-detail__stats">
                    <span class="program-detail__stat">{currentProgram().episodes.length} episodes</span>
                    <span class="program-detail__stat">
                      {currentProgram().episodes.some((episode) => episode.is_free)
                        ? "Free entry available"
                        : "Unlock required"}
                    </span>
                  </div>

                  <p class="program-detail__copy">
                    {currentProgram().short_description || currentProgram().overview}
                  </p>

                  <p class="program-detail__supporting">
                    Start from any episode below. Free episodes open immediately, while locked episodes run through
                    the lightweight mock unlock flow before jumping into the full-screen player.
                  </p>

                  <div class="program-tags">
                    <For each={currentProgram().tags.slice(0, 4)}>
                      {(tag) => (
                        <span class="program-tag" style={{ "--accent-color": currentProgram().accent }}>
                          {tag.name}
                        </span>
                      )}
                    </For>
                  </div>
                </div>
              </section>

              <ProgramPlayer program={currentProgram()} />
            </>
          )}
        </Show>
      </main>
    </ProgramShell>
  );
}
