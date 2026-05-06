import type { ProgramListResponse } from "@miniapp/shared";
import { For, Show } from "solid-js";

import ProgramCard from "./ProgramCard";

interface ProgramListProps {
  response: ProgramListResponse;
  error?: string;
  draftSearch: string;
  loading: boolean;
  onDraftChange: (value: string) => void;
  onSubmit: (event: SubmitEvent) => void;
  onClear: () => void;
}

export default function ProgramList(props: ProgramListProps) {
  const hasEmptyCatalog = () => !props.error && !props.loading && !props.response.query && props.response.total === 0;

  return (
    <section class="page-wrap">
      <div class="program-hero">
        <div>
          <span class="program-eyebrow">Responsive search experience</span>
          <h1 class="program-title">
            Our <em>Programs</em>
          </h1>
          <p class="program-copy">
            Explore a curated list of short-form titles with backend-powered search across names,
            descriptions, and tags, while preserving the same responsive grid behavior as the
            original experience.
          </p>
        </div>

        <form class="program-search" onSubmit={props.onSubmit}>
          <span class="program-search__icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M21 21L15.8 15.8M18 10.5C18 14.6421 14.6421 18 10.5 18C6.35786 18 3 14.6421 3 10.5C3 6.35786 6.35786 3 10.5 3C14.6421 3 18 6.35786 18 10.5Z"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>

          <input
            class="program-search__field"
            type="search"
            placeholder="Search name, tags, description..."
            value={props.draftSearch}
            onInput={(event) => props.onDraftChange(event.currentTarget.value)}
          />

          <Show when={props.draftSearch.trim().length > 0}>
            <button class="program-search__clear" type="button" onClick={props.onClear}>
              Clear
            </button>
          </Show>

          <button class="program-search__submit" type="submit" aria-label="Search programs">
            Go
          </button>
        </form>
      </div>

      <div class="program-status">
        <span>
          Showing {props.response.items.length} of {props.response.total} programs
        </span>
        <span class="program-status__query">
          {props.error
            ? "Backend unavailable"
            : props.loading
            ? "Refreshing results..."
            : props.response.query
              ? `Query: "${props.response.query}"`
              : "Browse the full catalog"}
        </span>
      </div>

      <div class="program-grid">
        <For
          each={props.response.items}
          fallback={
            <div class="empty-state">
              <h3>
                {props.error ? "Unable to load programs" : hasEmptyCatalog() ? "Catalog is empty" : "No programs found"}
              </h3>
              <p>
                {props.error
                  ? "The frontend could not reach the backend. Make sure localhost:3001 is running, Firestore emulator is available, and seed data has been loaded."
                  : hasEmptyCatalog()
                    ? "The backend responded successfully, but there are no seeded series in the current Firestore emulator project. Run pnpm dev:db and pnpm seed again."
                    : "Try another keyword, or clear the search to bring the full catalog back into view."}
              </p>
              <button
                class="landing-link"
                type="button"
                onClick={props.error || hasEmptyCatalog() ? () => window.location.reload() : props.onClear}
              >
                {props.error || hasEmptyCatalog() ? "Try again" : "Reset search"}
              </button>
            </div>
          }
        >
          {(program, index) => <ProgramCard program={program} index={index()} />}
        </For>
      </div>
    </section>
  );
}
