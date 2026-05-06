import { Meta, Title } from "@solidjs/meta";
import { A, useParams } from "@solidjs/router";
import { createEffect, createMemo, createResource, Show } from "solid-js";

import ProgramShell from "~/components/layouts/ProgramShell";
import ProgramWatchPlayer from "~/components/programs/ProgramWatchPlayer";
import { fetchProgramById } from "~/services/program.service";

export default function ProgramWatchRoute() {
  const params = useParams();
  const [program] = createResource(() => params.id, fetchProgramById);
  const episode = createMemo(() => program()?.episodes.find((item) => item.id === params.episodeId));
  const backHref = createMemo(() => `/program/${params.id}`);

  console.info("[route:/program/:id/watch/:episodeId] render", {
    id: params.id,
    episodeId: params.episodeId,
  });

  createEffect(() => {
    const currentProgram = program();
    const currentEpisode = episode();
    console.info("[route:/program/:id/watch/:episodeId] state", {
      id: params.id,
      episodeId: params.episodeId,
      loading: program.loading,
      hasProgram: Boolean(currentProgram),
      hasEpisode: Boolean(currentEpisode),
    });
  });

  return (
    <ProgramShell>
      <main class="watch-page">
        <Title>{program() && episode() ? `${episode()!.title} | ${program()!.name}` : "Program player"}</Title>
        <Meta
          name="description"
          content={
            episode()
              ? `Full-screen player for ${episode()!.title} in ${program()?.name ?? "the mini app catalog"}.`
              : "Full-screen playback route for the mini app program catalog."
          }
        />

        <Show
          when={program() && episode()}
          fallback={
            <section class="page-state watch-page__state">
              <div>
                <h1 class="program-detail__title">{program.loading ? "Loading player" : "Episode not found"}</h1>
                <p>
                  {program.loading
                    ? "Fetching the program detail and preparing the full-screen player."
                    : "The selected episode is unavailable or the backend is not responding yet."}
                </p>
                <A class="landing-link" href={backHref()}>
                  Back to episodes
                </A>
              </div>
            </section>
          }
        >
          <ProgramWatchPlayer backHref={backHref()} episode={episode()!} programName={program()!.name} />
        </Show>
      </main>
    </ProgramShell>
  );
}
