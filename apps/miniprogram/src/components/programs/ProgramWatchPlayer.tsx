import type { PlaybackQuality, PlaybackSubtitle, ProgramEpisode } from '@miniapp/shared';
import { A } from '@solidjs/router';
import { For, Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js';

import {
  createEpisodeOrder,
  fetchEpisodePlayback,
  fetchSubtitleText,
  simulateEpisodePayment,
} from '~/services/playback.service';
import { ensureSessionToken } from '~/services/session.service';
import { ensureHlsScript, findActiveCue, formatSubtitleOptionLabel, formatTrackLabel, parseVtt } from '~/utils/player';

interface ProgramWatchPlayerProps {
  backHref: string;
  episode: ProgramEpisode;
  programName: string;
}

interface HlsAudioTrackLike {
  lang?: string;
  name?: string;
}

interface HlsEventMap {
  AUDIO_TRACK_SWITCHED: string;
  AUDIO_TRACKS_UPDATED: string;
  ERROR: string;
}

interface HlsInstanceLike {
  audioTrack: number;
  audioTracks: HlsAudioTrackLike[];
  attachMedia: (media: HTMLVideoElement) => void;
  destroy: () => void;
  loadSource: (url: string) => void;
  on: (event: string, handler: (event: string, data: any) => void) => void;
  startLoad: () => void;
}

interface HlsStaticLike {
  Events: HlsEventMap;
  isSupported: () => boolean;
  new (config: { enableWorker: boolean }): HlsInstanceLike;
}

interface WindowWithHls extends Window {
  Hls?: HlsStaticLike;
}

interface NativeAudioTrackLike {
  enabled: boolean;
  label: string;
  language: string;
}

interface VideoWithTracks extends HTMLVideoElement {
  audioTracks?: ArrayLike<NativeAudioTrackLike>;
}

interface AudioOption {
  label: string;
}

type PickerMode = 'audio' | 'quality' | 'subtitle' | null;

const CHROME_AUTO_HIDE_MS = 2200;

export default function ProgramWatchPlayer(props: ProgramWatchPlayerProps) {
  const [audioOptions, setAudioOptions] = createSignal<AudioOption[]>([]);
  const [busy, setBusy] = createSignal(false);
  const [chromeVisible, setChromeVisible] = createSignal(true);
  const [currentQualityIdx, setCurrentQualityIdx] = createSignal(0);
  const [currentSubtitleIdx, setCurrentSubtitleIdx] = createSignal(-1);
  const [isPlaying, setIsPlaying] = createSignal(false);
  const [pickerMode, setPickerMode] = createSignal<PickerMode>(null);
  const [playbackReady, setPlaybackReady] = createSignal(false);
  const [playerStatus, setPlayerStatus] = createSignal(
    props.episode.is_free ? 'Preparing the full-screen player...' : 'Checking access to this episode...',
  );
  const [qualities, setQualities] = createSignal<PlaybackQuality[]>([]);
  const [selectedAudioIdx, setSelectedAudioIdx] = createSignal(0);
  const [subtitleText, setSubtitleText] = createSignal('');
  const [subtitles, setSubtitles] = createSignal<PlaybackSubtitle[]>([]);
  const [unlocked, setUnlocked] = createSignal(Boolean(props.episode.is_free));
  let hls: HlsInstanceLike | null = null;
  let chromeHideTimeoutId: number | undefined;
  let pickerRootRef: HTMLDivElement | undefined;
  let subtitleCues = [] as ReturnType<typeof parseVtt>;
  let videoRef: VideoWithTracks | undefined;

  const qualityLabel = createMemo(() => qualities()[currentQualityIdx()]?.label ?? 'Auto');
  const audioLabel = createMemo(() => audioOptions()[selectedAudioIdx()]?.label ?? '—');
  const subtitleLabel = createMemo(() => {
    if (currentSubtitleIdx() < 0) {
      return 'Off';
    }

    const subtitle = subtitles()[currentSubtitleIdx()];
    return subtitle ? formatSubtitleOptionLabel(subtitle, currentSubtitleIdx()) : 'Off';
  });

  const overlayCopy = createMemo(() => {
    if (busy()) {
      return props.episode.is_free || unlocked()
        ? 'Opening the player and fetching streams...'
        : 'Creating a mock purchase and preparing playback...';
    }

    if (!unlocked() && !props.episode.is_free) {
      return `Unlock ${props.episode.price_beans} beans first, then we will jump straight into the full-screen player.`;
    }

    return playerStatus();
  });

  const pickerRows = createMemo(() => {
    switch (pickerMode()) {
      case 'quality':
        return qualities().map((quality, index) => ({
          active: index === currentQualityIdx(),
          label: quality.label,
          onSelect: () => {
            setCurrentQualityIdx(index);
            setPickerMode(null);
            void loadQuality(qualities(), index, true);
          },
        }));
      case 'audio':
        return audioOptions().map((option, index) => ({
          active: index === selectedAudioIdx(),
          label: option.label,
          onSelect: () => {
            setPickerMode(null);
            selectAudio(index);
          },
        }));
      case 'subtitle':
        return [
          {
            active: currentSubtitleIdx() === -1,
            label: 'Off',
            onSelect: () => {
              setPickerMode(null);
              void loadSubtitle(-1);
            },
          },
          ...subtitles().map((subtitle, index) => ({
            active: index === currentSubtitleIdx(),
            label: formatSubtitleOptionLabel(subtitle, index),
            onSelect: () => {
              setPickerMode(null);
              void loadSubtitle(index);
            },
          })),
        ];
      default:
        return [];
    }
  });

  onMount(() => {
    void initializePlayback();

    const handleClickOutside = (event: MouseEvent) => {
      if (!pickerRootRef) {
        return;
      }

      const target = event.target;
      if (target instanceof Node && !pickerRootRef.contains(target)) {
        setPickerMode(null);
        scheduleChromeAutoHide();
      }
    };

    document.addEventListener('click', handleClickOutside);
    onCleanup(() => {
      document.removeEventListener('click', handleClickOutside);
    });
  });

  onCleanup(() => {
    cancelChromeAutoHide();
    teardownPlayback();
  });

  async function initializePlayback() {
    setBusy(true);
    showChrome();
    setPickerMode(null);

    try {
      await ensureSessionToken();
      const playback = await fetchEpisodePlayback(props.episode.id);
      if (!playback.unlocked) {
        setUnlocked(false);
        setPlaybackReady(false);
        setPlayerStatus(`Unlock ${props.episode.price_beans} beans to watch this episode.`);
        teardownPlayback();
        return;
      }

      setUnlocked(true);
      await applyPlayback(playback);
    } catch (error) {
      setPlaybackReady(false);
      setPlayerStatus(error instanceof Error ? error.message : 'Unable to load playback.');
    } finally {
      setBusy(false);
    }
  }

  async function unlockAndPlay() {
    setBusy(true);
    showChrome();
    setPlayerStatus(`Unlocking ${props.episode.title}...`);

    try {
      const order = await createEpisodeOrder(props.episode.id);
      await simulateEpisodePayment(order.tradeOrderId);
      setUnlocked(true);
      await initializePlayback();
    } catch (error) {
      setPlayerStatus(error instanceof Error ? error.message : 'Unable to unlock this episode.');
      setBusy(false);
    }
  }

  async function applyPlayback(playback: Awaited<ReturnType<typeof fetchEpisodePlayback>>) {
    if (!videoRef) {
      return;
    }

    if (!playback.qualities.length) {
      setPlaybackReady(false);
      setPlayerStatus('This episode is unlocked, but no playable streams are available yet.');
      teardownPlayback();
      return;
    }

    setPlaybackReady(true);
    setPlayerStatus('');
    setQualities(playback.qualities);
    setSubtitles(playback.subtitles);
    setCurrentQualityIdx(0);
    setCurrentSubtitleIdx(-1);
    setSelectedAudioIdx(0);
    setAudioOptions([]);
    subtitleCues = [];
    setSubtitleText('');
    await loadQuality(playback.qualities, 0, true);

    if (playback.subtitles.length > 0) {
      await loadSubtitle(0, playback.subtitles);
    }

    scheduleChromeAutoHide();
  }

  async function loadQuality(nextQualities: PlaybackQuality[], index: number, autoplay: boolean) {
    if (!videoRef) {
      return;
    }

    const selectedQuality = nextQualities[index];
    if (!selectedQuality) {
      return;
    }

    const currentTime = videoRef.currentTime || 0;
    destroyHls();
    videoRef.pause();
    videoRef.removeAttribute('src');
    videoRef.load();

    const sourceUrl = selectedQuality.url;
    const isHlsSource = /\.m3u8(\?|$)/i.test(sourceUrl);

    if (isHlsSource) {
      await ensureHlsScript();
      const Hls = (window as WindowWithHls).Hls;
      if (Hls?.isSupported()) {
        hls = new Hls({ enableWorker: true });
        hls.loadSource(sourceUrl);
        hls.attachMedia(videoRef);
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
          const tracks = hls?.audioTracks ?? [];
          setAudioOptions(tracks.map((track, audioIndex) => ({ label: formatTrackLabel(track, audioIndex) })));
          setSelectedAudioIdx(hls && hls.audioTrack >= 0 ? hls.audioTrack : 0);
        });
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_event, data) => {
          setSelectedAudioIdx(typeof data?.id === 'number' ? data.id : 0);
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data?.fatal) {
            setPlayerStatus(`Playback error: ${data.type || 'unknown'} / ${data.details || 'unknown'}`);
          }
        });
      } else {
        videoRef.src = sourceUrl;
      }
    } else {
      videoRef.src = sourceUrl;
    }

    videoRef.addEventListener(
      'loadedmetadata',
      () => {
        if (currentTime > 0) {
          try {
            videoRef!.currentTime = currentTime;
          } catch {
            // Ignore browsers that reject early seeks.
          }
        }

        syncNativeAudioTracks();
        if (autoplay) {
          videoRef!.play().catch((error) => {
            setPlayerStatus(error instanceof Error ? error.message : 'Autoplay was blocked.');
            showChrome();
          });
        }
      },
      { once: true },
    );

    videoRef.addEventListener(
      'error',
      () => {
        const code = videoRef?.error?.code;
        setPlayerStatus(`Video error${code ? ` (${code})` : ''}`);
        showChrome();
      },
      { once: true },
    );
  }

  async function loadSubtitle(index: number, availableSubtitles = subtitles()) {
    if (index < 0) {
      subtitleCues = [];
      setCurrentSubtitleIdx(-1);
      setSubtitleText('');
      return;
    }

    const selectedSubtitle = availableSubtitles[index];
    if (!selectedSubtitle) {
      return;
    }

    const content = await fetchSubtitleText(selectedSubtitle.url);
    subtitleCues = parseVtt(content);
    setCurrentSubtitleIdx(index);
    updateSubtitleOverlay();
  }

  function teardownPlayback() {
    cancelChromeAutoHide();
    setIsPlaying(false);
    destroyHls();
    if (!videoRef) {
      return;
    }

    videoRef.pause();
    videoRef.removeAttribute('src');
    videoRef.load();
    subtitleCues = [];
    setSubtitleText('');
  }

  function destroyHls() {
    if (hls) {
      hls.destroy();
      hls = null;
    }
  }

  function syncNativeAudioTracks() {
    if (!videoRef?.audioTracks?.length) {
      setAudioOptions([]);
      setSelectedAudioIdx(0);
      return;
    }

    const nextAudioOptions: AudioOption[] = [];
    let activeIndex = 0;

    for (let index = 0; index < videoRef.audioTracks.length; index += 1) {
      const track = videoRef.audioTracks[index];
      nextAudioOptions.push({
        label: formatTrackLabel({ label: track.label, language: track.language }, index),
      });

      if (track.enabled) {
        activeIndex = index;
      }
    }

    setAudioOptions(nextAudioOptions);
    setSelectedAudioIdx(activeIndex);
  }

  function updateSubtitleOverlay() {
    if (!videoRef || !subtitleCues.length) {
      setSubtitleText('');
      return;
    }

    const cue = findActiveCue(subtitleCues, videoRef.currentTime);
    setSubtitleText(cue?.text ?? '');
  }

  function selectAudio(index: number) {
    if (!videoRef) {
      return;
    }

    if (hls) {
      hls.audioTrack = index;
      try {
        hls.startLoad();
        if (Number.isFinite(videoRef.currentTime) && videoRef.currentTime > 0.1) {
          videoRef.currentTime = videoRef.currentTime;
        }
      } catch {
        // Ignore audio buffer flush issues and keep the newly selected track.
      }
      setSelectedAudioIdx(index);
      return;
    }

    if (!videoRef.audioTracks?.length) {
      return;
    }

    for (let trackIndex = 0; trackIndex < videoRef.audioTracks.length; trackIndex += 1) {
      videoRef.audioTracks[trackIndex].enabled = trackIndex === index;
    }
    setSelectedAudioIdx(index);
  }

  function togglePicker(mode: Exclude<PickerMode, null>) {
    if (!playbackReady()) {
      return;
    }

    if (mode === 'audio' && audioOptions().length === 0) {
      return;
    }

    if (mode === 'quality' && qualities().length === 0) {
      return;
    }

    if (mode === 'subtitle' && subtitles().length === 0 && currentSubtitleIdx() === -1) {
      return;
    }

    showChrome();
    setPickerMode((current) => {
      const nextMode = current === mode ? null : mode;
      if (nextMode) {
        cancelChromeAutoHide();
      } else {
        scheduleChromeAutoHide();
      }
      return nextMode;
    });
  }

  function cancelChromeAutoHide() {
    if (chromeHideTimeoutId) {
      window.clearTimeout(chromeHideTimeoutId);
      chromeHideTimeoutId = undefined;
    }
  }

  function scheduleChromeAutoHide() {
    cancelChromeAutoHide();
    if (!playbackReady() || !isPlaying() || pickerMode()) {
      return;
    }

    chromeHideTimeoutId = window.setTimeout(() => {
      setChromeVisible(false);
      setPickerMode(null);
    }, CHROME_AUTO_HIDE_MS);
  }

  function showChrome() {
    setChromeVisible(true);
    scheduleChromeAutoHide();
  }

  function handleTapToRevealChrome() {
    if (!playbackReady()) {
      return;
    }

    showChrome();
  }

  function handleVideoPlay() {
    setIsPlaying(true);
    scheduleChromeAutoHide();
  }

  function handleVideoPause() {
    setIsPlaying(false);
    cancelChromeAutoHide();
    setChromeVisible(true);
  }

  function handlePrimaryAction() {
    if (busy()) {
      return;
    }

    if (!unlocked() && !props.episode.is_free) {
      void unlockAndPlay();
      return;
    }

    void initializePlayback();
  }

  return (
    <section class="watch-player">
      <div class="watch-player__viewport">
        <img class="watch-player__poster" src={props.episode.thumbnail_url} alt={props.episode.title} />

        <video
          class="watch-player__video"
          classList={{ 'watch-player__video--ready': playbackReady() }}
          controls={chromeVisible()}
          playsinline
          poster={props.episode.thumbnail_url}
          preload="metadata"
          ref={(element) => {
            videoRef = element;
          }}
          onPause={handleVideoPause}
          onPlay={handleVideoPlay}
          onPointerDown={showChrome}
          onTimeUpdate={updateSubtitleOverlay}
        />

        <Show when={playbackReady() && !chromeVisible()}>
          <button
            aria-label="Show player controls"
            class="watch-player__tap-zone"
            onClick={handleTapToRevealChrome}
            type="button"
          />
        </Show>

        <div
          class="watch-player__scrim watch-player__scrim--top"
          classList={{ 'watch-player__chrome-hidden': !chromeVisible() }}
        />
        <div
          class="watch-player__scrim watch-player__scrim--bottom"
          classList={{ 'watch-player__chrome-hidden': !chromeVisible() }}
        />

        <div class="watch-player__topbar" classList={{ 'watch-player__chrome-hidden': !chromeVisible() }}>
          <A class="watch-player__back" href={props.backHref}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M19 12H5M5 12L12 19M5 12L12 5"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            Back
          </A>

          <div class="watch-player__heading">
            <span class="watch-player__eyebrow">{props.programName}</span>
            <h1>{props.episode.title}</h1>
          </div>
        </div>

        <Show when={subtitleText()}>
          <div class="watch-player__subtitle-overlay">
            <span>{subtitleText()}</span>
          </div>
        </Show>

        <Show when={playbackReady()}>
          <div
            class="watch-player__controls"
            classList={{ 'watch-player__chrome-hidden': !chromeVisible() }}
            ref={pickerRootRef}
          >
            <button class="watch-player__control-button" onClick={() => togglePicker('quality')} type="button">
              <span>Quality</span>
              <strong>{qualityLabel()}</strong>
            </button>

            <button class="watch-player__control-button" onClick={() => togglePicker('audio')} type="button">
              <span>Audio</span>
              <strong>{audioLabel()}</strong>
            </button>

            <button class="watch-player__control-button" onClick={() => togglePicker('subtitle')} type="button">
              <span>CC</span>
              <strong>{subtitleLabel()}</strong>
            </button>

            <Show when={pickerMode() && pickerRows().length > 0}>
              <div class="watch-player__picker">
                <For each={pickerRows()}>
                  {(row) => (
                    <button
                      class="watch-player__picker-row"
                      classList={{ 'watch-player__picker-row--active': row.active }}
                      onClick={() => row.onSelect()}
                      type="button"
                    >
                      {row.label}
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </Show>

        <Show when={!playbackReady()}>
          <div class="watch-player__overlay">
            <div class="watch-player__overlay-card">
              <div class="watch-player__episode-meta">
                <span class="watch-player__episode-chip">EP {props.episode.index}</span>
                <span class="watch-player__episode-chip">{props.episode.duration_seconds}s</span>
              </div>

              <h2>{props.episode.title}</h2>
              <p>{overlayCopy()}</p>

              <button class="watch-player__cta" disabled={busy()} onClick={handlePrimaryAction} type="button">
                {busy()
                  ? 'Working...'
                  : !unlocked() && !props.episode.is_free
                    ? `Unlock ${props.episode.price_beans} beans`
                    : 'Retry playback'}
              </button>
            </div>
          </div>
        </Show>

        <Show when={playerStatus()}>
          <div class="watch-player__status-pill" classList={{ 'watch-player__chrome-hidden': !chromeVisible() }}>
            {playerStatus()}
          </div>
        </Show>
      </div>
    </section>
  );
}
