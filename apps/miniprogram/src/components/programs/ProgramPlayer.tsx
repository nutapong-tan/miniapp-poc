import type { ProgramDetail, ProgramEpisode } from '@miniapp/shared';
import { useNavigate } from '@solidjs/router';
import { For, Show, createSignal, onMount } from 'solid-js';

import { createEpisodeOrder, fetchEpisodePlayback, simulateEpisodePayment } from '~/services/playback.service';
import { ensureSessionToken } from '~/services/session.service';

interface ProgramPlayerProps {
  program: ProgramDetail;
}

export default function ProgramPlayer(props: ProgramPlayerProps) {
  const navigate = useNavigate();
  const [busyEpisodeId, setBusyEpisodeId] = createSignal<string | null>(null);
  const [actionStatus, setActionStatus] = createSignal('');
  const [unlockedEpisodes, setUnlockedEpisodes] = createSignal<Record<string, boolean>>({});

  onMount(() => {
    void hydrateEpisodeAccess();
  });

  async function hydrateEpisodeAccess() {
    const paidEpisodes = props.program.episodes.filter((episode) => !episode.is_free);
    if (paidEpisodes.length === 0) {
      return;
    }

    try {
      await ensureSessionToken();
      const entries = await Promise.all(
        paidEpisodes.map(async (episode) => {
          try {
            const playback = await fetchEpisodePlayback(episode.id);
            return [episode.id, playback.unlocked] as const;
          } catch {
            return [episode.id, false] as const;
          }
        }),
      );

      setUnlockedEpisodes(
        Object.fromEntries(entries.filter(([, unlocked]) => unlocked).map(([episodeId]) => [episodeId, true])),
      );
    } catch {
      // Ignore silent login / network issues here; the action button will still retry when tapped.
    }
  }

  function buildWatchHref(episode: ProgramEpisode) {
    return `/program/${props.program.id}/watch/${episode.id}`;
  }

  function goToWatchPage(episode: ProgramEpisode) {
    navigate(buildWatchHref(episode));
  }

  async function handleEpisodeAction(episode: ProgramEpisode) {
    setBusyEpisodeId(episode.id);
    setActionStatus(episode.is_free ? 'Preparing full-screen player...' : `Checking access for ${episode.title}...`);

    try {
      if (episode.is_free || unlockedEpisodes()[episode.id]) {
        setActionStatus('');
        goToWatchPage(episode);
        return;
      }

      const playback = await fetchEpisodePlayback(episode.id);
      if (playback.unlocked) {
        setUnlockedEpisodes((current) => ({
          ...current,
          [episode.id]: true,
        }));
        setActionStatus('');
        goToWatchPage(episode);
        return;
      }

      setActionStatus(`Unlocking ${episode.title}...`);
      const order = await createEpisodeOrder(episode.id);
      await simulateEpisodePayment(order.tradeOrderId);
      setUnlockedEpisodes((current) => ({
        ...current,
        [episode.id]: true,
      }));
      setActionStatus('');
      goToWatchPage(episode);
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : 'Unable to continue to the player.');
    } finally {
      setBusyEpisodeId(null);
    }
  }

  function currentButtonLabel(episode: ProgramEpisode) {
    if (busyEpisodeId() === episode.id) {
      return 'Working...';
    }

    if (episode.is_free) {
      return 'Watch now';
    }

    if (unlockedEpisodes()[episode.id]) {
      return 'Continue watching';
    }

    return `Unlock ${episode.price_beans} beans`;
  }

  function isEpisodeActionDisabled(episode: ProgramEpisode) {
    return Boolean(busyEpisodeId() && busyEpisodeId() !== episode.id);
  }

  function episodeDescription(episode: ProgramEpisode) {
    if (episode.is_free) {
      return 'Starts immediately in the full-screen player.';
    }

    if (unlockedEpisodes()[episode.id]) {
      return 'Already unlocked. Jump back in anytime.';
    }

    return `Unlock this episode with ${episode.price_beans} beans before watching.`;
  }

  return (
    <section class="program-detail__section program-episodes">
      <div class="program-section__header">
        <div>
          <h2>Episodes</h2>
          <p>
            {actionStatus() ||
              'Choose an episode to start right away. Locked episodes unlock first, then open in the full-screen player.'}
          </p>
        </div>
        <span class="program-detail__stat">{props.program.episodes.length} episodes</span>
      </div>

      <Show when={actionStatus()}>
        <div class="program-episodes__status">{actionStatus()}</div>
      </Show>

      <div class="program-episodes__list">
        <For each={props.program.episodes}>
          {(episode) => (
            <article
              class="program-episode-card"
              classList={{ 'program-episode-card--unlocked': unlockedEpisodes()[episode.id] }}
            >
              <div class="program-episode-card__thumb">
                <img src={episode.thumbnail_url} alt={episode.title} loading="lazy" />
              </div>

              <div class="program-episode-card__body">
                <div class="program-episode-card__meta">
                  <span class="program-episode-card__index">EP {episode.index}</span>
                  <span class="program-episode-card__length">{episode.duration_seconds}s</span>
                </div>
                <h3>{episode.title}</h3>
                <p>{episodeDescription(episode)}</p>
              </div>

              <button
                class="program-episode-card__action"
                disabled={isEpisodeActionDisabled(episode)}
                onClick={() => void handleEpisodeAction(episode)}
                type="button"
              >
                {currentButtonLabel(episode)}
              </button>
            </article>
          )}
        </For>
      </div>
    </section>
  );
}
