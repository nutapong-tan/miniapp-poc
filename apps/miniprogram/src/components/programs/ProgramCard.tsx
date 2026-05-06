import type { ProgramSummary } from "@miniapp/shared";
import { A } from "@solidjs/router";
import { For } from "solid-js";

interface ProgramCardProps {
  program: ProgramSummary;
  index: number;
}

export default function ProgramCard(props: ProgramCardProps) {
  return (
    <article class="program-card" style={{ "--card-index": String(props.index), "--accent-color": props.program.accent }}>
      <div class="program-card__media">
        <img src={props.program.images.small} alt={props.program.name} loading="lazy" />
      </div>

      <div class="program-card__body">
        <div class="program-card__meta">
          <h2 class="program-card__title">{props.program.name}</h2>
          <span class="program-card__count">{props.program.content_count} Episodes</span>
        </div>

        <p class="program-card__description">{props.program.short_description || "No description available."}</p>

        <div class="program-tags">
          <For each={props.program.tags.slice(0, 3)}>
            {(tag) => <span class="program-tag">{tag.name}</span>}
          </For>
        </div>

        <A href={`/program/${props.program.id}`} class="program-card__cta">
          <span>See episodes</span>
          <span class="program-card__cta-arrow" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12H19M19 12L12 5M19 12L12 19"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
        </A>
      </div>
    </article>
  );
}
