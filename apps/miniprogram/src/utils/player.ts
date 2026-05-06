import type { PlaybackSubtitle } from '@miniapp/shared';

interface SubtitleCue {
  end: number;
  start: number;
  text: string;
}

interface TrackLike {
  label?: string;
  lang?: string;
  language?: string;
  name?: string;
}

interface ScriptLoadState extends Window {
  __miniappHlsPromise?: Promise<void>;
}

const LANG_DISPLAY: Record<string, string> = {
  th: 'ไทย',
  zh: '中文',
  cn: '中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
  vi: 'Tiếng Việt',
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
};

export function parseVtt(content: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = content.split(/\r?\n/);
  let index = 0;

  while (index < lines.length) {
    const line = (lines[index] || '').trim();
    const arrowIndex = line.indexOf('-->');

    if (arrowIndex > 0) {
      const start = parseTimestamp(line.slice(0, arrowIndex).trim());
      const endRaw = line.slice(arrowIndex + 3).trim();
      const end = parseTimestamp(endRaw.split(/\s+/)[0] || '');

      if (start !== null && end !== null) {
        const textLines: string[] = [];
        index += 1;
        while (index < lines.length && (lines[index] || '').trim() !== '') {
          textLines.push(lines[index] || '');
          index += 1;
        }

        cues.push({
          start,
          end,
          text: textLines.join('\n'),
        });
      }
    }

    index += 1;
  }

  return cues;
}

export function findActiveCue(cues: SubtitleCue[], currentTimeSeconds: number) {
  const currentMilliseconds = currentTimeSeconds * 1000;
  return cues.find((cue) => currentMilliseconds >= cue.start && currentMilliseconds <= cue.end) ?? null;
}

export function formatTrackLabel(track: TrackLike, index = 0) {
  const language = track.lang || track.language;
  if (language) {
    const display = languageToDisplay(language);
    if (display) {
      return display;
    }
  }

  return track.name || track.label || `Track ${index + 1}`;
}

export function formatSubtitleOptionLabel(subtitle: PlaybackSubtitle, index: number) {
  return formatTrackLabel(subtitle, index);
}

export async function ensureHlsScript() {
  if (typeof window === 'undefined') {
    return;
  }

  const scopedWindow = window as ScriptLoadState & { Hls?: unknown };
  if (scopedWindow.Hls) {
    return;
  }

  if (!scopedWindow.__miniappHlsPromise) {
    scopedWindow.__miniappHlsPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('hls.min.js', document.baseURI).toString();
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Unable to load hls.min.js'));
      document.head.append(script);
    });
  }

  return scopedWindow.__miniappHlsPromise;
}

function parseTimestamp(value: string) {
  const parts = value.split(':');

  try {
    if (parts.length === 3) {
      const hours = Number.parseInt(parts[0] || '0', 10);
      const minutes = Number.parseInt(parts[1] || '0', 10);
      const [secondsText, millisecondsText = '0'] = (parts[2] || '0').split(/[.,]/);
      const seconds = Number.parseInt(secondsText || '0', 10);
      const milliseconds = Number.parseInt(millisecondsText.padEnd(3, '0').slice(0, 3), 10);
      return (hours * 3600 + minutes * 60 + seconds) * 1000 + milliseconds;
    }

    if (parts.length === 2) {
      const minutes = Number.parseInt(parts[0] || '0', 10);
      const [secondsText, millisecondsText = '0'] = (parts[1] || '0').split(/[.,]/);
      const seconds = Number.parseInt(secondsText || '0', 10);
      const milliseconds = Number.parseInt(millisecondsText.padEnd(3, '0').slice(0, 3), 10);
      return (minutes * 60 + seconds) * 1000 + milliseconds;
    }
  } catch {
    return null;
  }

  return null;
}

function languageToDisplay(code: string) {
  const lower = String(code).toLowerCase().split(/[-_]/)[0] || '';

  if (lower.startsWith('tha')) return LANG_DISPLAY.th;
  if (lower.startsWith('cmn') || lower.startsWith('zho') || lower.startsWith('chi')) return LANG_DISPLAY.zh;
  if (lower.startsWith('eng')) return LANG_DISPLAY.en;
  if (lower.startsWith('jpn') || lower.startsWith('jap')) return LANG_DISPLAY.ja;
  if (lower.startsWith('kor')) return LANG_DISPLAY.ko;
  if (lower.startsWith('vie')) return LANG_DISPLAY.vi;
  if (lower.startsWith('ind')) return LANG_DISPLAY.id;
  if (lower.startsWith('may') || lower.startsWith('msa')) return LANG_DISPLAY.ms;

  return LANG_DISPLAY[lower] || code.toUpperCase();
}
