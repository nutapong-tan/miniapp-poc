import { Meta, Title } from "@solidjs/meta";
import { DEFAULT_PROGRAMS_LIMIT, createEmptyProgramListResponse } from "@miniapp/shared";
import { createEffect, createResource, createSignal } from "solid-js";

import ProgramShell from "~/components/layouts/ProgramShell";
import ProgramList from "~/components/programs/ProgramList";
import { fetchPrograms } from "~/services/program.service";

const EMPTY_PROGRAMS_RESPONSE = createEmptyProgramListResponse();

export default function HomePage() {
  const [search, setSearch] = createSignal("");
  const [draftSearch, setDraftSearch] = createSignal("");
  const [response] = createResource(search, (query) => fetchPrograms({ q: query, limit: DEFAULT_PROGRAMS_LIMIT }));

  console.info("[route:/] render");

  createEffect(() => {
    const current = response();
    console.info("[route:/] state", {
      loading: response.loading,
      query: search(),
      totalPrograms: current?.items.length ?? 0,
      total: current?.total ?? 0,
    });
  });

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    setSearch(draftSearch().trim());
  };

  const handleClear = () => {
    setDraftSearch("");
    setSearch("");
  };

  return (
    <ProgramShell>
      <Title>Programs Directory</Title>
      <Meta
        name="description"
        content="Responsive mini app programs directory powered by SolidStart and a local Nest backend."
      />

      <ProgramList
        response={response() ?? EMPTY_PROGRAMS_RESPONSE}
        error={response.error instanceof Error ? response.error.message : ""}
        draftSearch={draftSearch()}
        loading={response.loading}
        onDraftChange={setDraftSearch}
        onSubmit={handleSubmit}
        onClear={handleClear}
      />
    </ProgramShell>
  );
}
