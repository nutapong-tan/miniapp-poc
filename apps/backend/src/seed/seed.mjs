import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Firestore, FieldValue, Timestamp } from '@google-cloud/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../../.env');

loadRootEnvFile(rootEnvPath);

function loadRootEnvFile(envFilePath) {
  if (!fs.existsSync(envFilePath)) {
    return;
  }

  const content = fs.readFileSync(envFilePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const separatorIndex = line.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '');

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

const projectId = process.env.FIRESTORE_PROJECT_ID || 'miniapp-poc';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const byteplusAk = (process.env.BYTEPLUS_AK || '').trim();
const byteplusSk = (process.env.BYTEPLUS_SK || '').trim();
const byteplusRegion = (process.env.BYTEPLUS_REGION || 'ap-southeast-1').trim();
const byteplusHost = (process.env.BYTEPLUS_HOST || '').trim();

const demoVid = (process.env.DEMO_VID || '').trim();

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  process.env.FIRESTORE_EMULATOR_HOST = emulatorHost;
}

const firestore = new Firestore({
  projectId,
  ignoreUndefinedProperties: true,
});

console.log(
  `[seed] using envFile=${rootEnvPath} projectId=${projectId} emulatorHost=${emulatorHost} demoVid=${
    demoVid || '(empty)'
  }`,
);

const now = FieldValue.serverTimestamp();
const RESET_COLLECTIONS = ['series', 'episodes', 'users', 'orders', 'episodeUnlocks'];
const MOCK_HLS_URL = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
const MOCK_MP4_URL = 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
const MOCK_MP4_FALLBACK_URL = 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4';
const MOCK_SERIES_COVER_IMAGE_URL = 'https://placehold.co/720x1280/1a1a2e/ffffff?text=Demo+Series';

const SERIES = [
  {
    id: 'mad-for-her',
    title: 'Mad for Her',
    publishedAt: '2026-04-22T09:00:00.000Z',
    shortDescription: 'A ruthless campus rival discovers that every move he makes leads him back to the same girl.',
    description: 'When a prodigy law student is pushed into a public rivalry with the woman who sees through him, ambition turns into obsession and every debate becomes dangerously personal.',
    overview: 'When a prodigy law student is pushed into a public rivalry with the woman who sees through him, ambition turns into obsession and every debate becomes dangerously personal.',
    highlights: [
      'Slow-burn enemies-to-lovers setup with a glossy university backdrop.',
      'Playable Firestore-backed sample with BytePlus-backed episodes.',
      'Designed to preserve the thumbnail-first discovery feel of the original miniapp-poc UI.',
    ],
    coverImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    cardImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    accent: '#ff3147',
    tags: [
      { id: 'drama', name: 'drama', category: 'genre' },
      { id: 'popular', name: 'popular', category: 'curation' },
      { id: 'romance', name: 'romance', category: 'tone' },
    ],
  },
  {
    id: 'divine-vow',
    title: 'Divine Vow',
    publishedAt: '2026-04-15T09:00:00.000Z',
    shortDescription: 'Three sisters, one prophecy, and a romance that could tear a kingdom in half.',
    description: 'An ancient vow ties three unlikely heroines to the same throne. As alliances shift and secrets spill, love becomes both a weapon and a weakness.',
    overview: 'An ancient vow ties three unlikely heroines to the same throne. As alliances shift and secrets spill, love becomes both a weapon and a weakness.',
    highlights: [
      'Fantasy romance positioning with strong visual contrast.',
      'Every episode uses the same Firestore + BytePlus pipeline as reelike-byteplus-miniapp-poc.',
      'Search remains backend-driven so the Solid catalog still feels snappy.',
    ],
    coverImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    cardImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    accent: '#ff4b5c',
    tags: [
      { id: 'romantic', name: 'romantic', category: 'tone' },
      { id: 'popular', name: 'popular', category: 'curation' },
      { id: 'fantasy', name: 'fantasy', category: 'genre' },
    ],
  },
  {
    id: 'shadows-of-truth',
    title: 'Shadows of Truth',
    publishedAt: '2026-04-08T09:00:00.000Z',
    shortDescription: 'An undercover detective must become the lie that finally breaks a crime empire.',
    description: 'Thrown into a luxury art circle controlled by a hidden syndicate, Thanwa balances evidence, aliases, and a connection he can no longer fake.',
    overview: 'Thrown into a luxury art circle controlled by a hidden syndicate, Thanwa balances evidence, aliases, and a connection he can no longer fake.',
    highlights: [
      'Crime-drama search sample with descriptive text and multi-tag merchandising.',
      'Episodes are seeded with a free-first, paid-after pattern like the reelike flow.',
      'Real playback comes from DEMO_VID, so the player surface can be exercised end-to-end.',
    ],
    coverImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    cardImageUrl: MOCK_SERIES_COVER_IMAGE_URL,
    accent: '#e22a37',
    tags: [
      { id: 'drama', name: 'drama', category: 'genre' },
      { id: 'thriller', name: 'thriller', category: 'genre' },
      { id: 'undercover', name: 'undercover', category: 'tone' },
    ],
  },
];

const EPISODE_BLUEPRINTS = [
  {
    index: 1,
    title: 'Episode 1: Opening Move',
    durationSeconds: 90,
    priceBeans: 0,
    isFree: true,
  },
  {
    index: 2,
    title: 'Episode 2: Hidden Signal',
    durationSeconds: 92,
    priceBeans: 50,
    isFree: false,
  },
  {
    index: 3,
    title: 'Episode 3: The Reveal',
    durationSeconds: 96,
    priceBeans: 50,
    isFree: false,
  },
];

async function main() {
  if (!demoVid) {
    console.warn('DEMO_VID is empty; seeding mock playback data for local frontend development.');
  }

  const sharedArtworkUrl = await resolveSeedArtworkFromVideo();
  await resetCollections();

  for (const [seriesIndex, series] of SERIES.entries()) {
    const artworkUrl = sharedArtworkUrl || series.coverImageUrl;
    const seriesRef = firestore.collection('series').doc(series.id);
    await seriesRef.set({
      title: series.title,
      description: series.description,
      shortDescription: series.shortDescription,
      overview: series.overview,
      highlights: series.highlights,
      tags: series.tags,
      accent: series.accent,
      coverImageUrl: artworkUrl,
      cardImageUrl: artworkUrl,
      publishedAt: Timestamp.fromDate(new Date(series.publishedAt)),
      episodeCount: EPISODE_BLUEPRINTS.length,
      createdAt: now,
      updatedAt: now,
    });

    for (const episode of EPISODE_BLUEPRINTS) {
      const episodeId = `${series.id}-ep-${episode.index}`;
      await firestore.collection('episodes').doc(episodeId).set({
        seriesId: series.id,
        index: episode.index,
        title: episode.title,
        durationSeconds: episode.durationSeconds,
        vid: demoVid,
        mockPlayback: buildMockPlayback(series, episode, episodeId),
        thumbnailUrl: artworkUrl,
        priceBeans: episode.priceBeans,
        isFree: episode.isFree,
        createdAt: now,
        updatedAt: now,
      });
    }

    console.log(`Seeded ${series.id} (${seriesIndex + 1}/${SERIES.length})`);
  }
}

async function resolveSeedArtworkFromVideo() {
  if (!demoVid) {
    return null;
  }

  if (!byteplusAk || !byteplusSk) {
    console.warn('BYTEPLUS_AK/SK missing; seed will keep fallback artwork instead of using DEMO_VID poster.');
    return null;
  }

  try {
    const service = await getVodService();
    const snapshotsResponse = await service.ListSnapshots({ Vid: demoVid });
    const snapshots = snapshotsResponse?.Result;
    const fromSamplePoster = snapshots?.VSamplePosterSnapshots?.find((item) => Array.isArray(item?.Urls) && item.Urls.length > 0)?.Urls?.[0];
    if (fromSamplePoster) {
      console.log(`Using first video sample poster for seeded artwork: ${fromSamplePoster}`);
      return fromSamplePoster;
    }

    const fromPosterSnapshots = snapshots?.PosterSnapshots?.find((item) => typeof item?.Url === 'string' && item.Url.length > 0)?.Url;
    if (fromPosterSnapshots) {
      console.log(`Using first poster snapshot for seeded artwork: ${fromPosterSnapshots}`);
      return fromPosterSnapshots;
    }

    const playInfoResponse = await service.GetPlayInfo({
      Vid: demoVid,
      Ssl: '1',
    });
    const playInfo = playInfoResponse?.Result;
    if (playInfo?.PosterUrl) {
      console.log(`Using BytePlus PosterUrl for seeded artwork: ${playInfo.PosterUrl}`);
      return playInfo.PosterUrl;
    }

    console.warn(`BytePlus returned no usable poster URL for DEMO_VID=${demoVid}; seed will keep fallback artwork.`);
    return null;
  } catch (error) {
    console.warn(
      `Unable to resolve poster from DEMO_VID=${demoVid}; seed will keep fallback artwork. ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return null;
  }
}

let vodServicePromise = null;

async function getVodService() {
  if (!vodServicePromise) {
    vodServicePromise = initVodService().catch((error) => {
      vodServicePromise = null;
      throw error;
    });
  }

  return vodServicePromise;
}

async function initVodService() {
  const module = await import('@byteplus/vcloud-sdk-nodejs');
  const service = module.vodOpenapi.defaultService;
  service.setAccessKeyId(byteplusAk);
  service.setSecretKey(byteplusSk);
  service.setRegion?.(byteplusRegion);
  if (byteplusHost) {
    service.setHost?.(byteplusHost);
  }

  return service;
}

async function resetCollections() {
  for (const collectionName of RESET_COLLECTIONS) {
    await clearCollection(collectionName);
  }
}

async function clearCollection(collectionName) {
  const snapshot = await firestore.collection(collectionName).get();
  if (snapshot.empty) {
    return;
  }

  const batch = firestore.batch();
  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
  }

  await batch.commit();
  console.log(`Cleared ${collectionName} (${snapshot.size} docs)`);
}

function buildMockPlayback(series, episode, episodeId) {
  return {
    qualities: [
      {
        label: 'Auto HLS',
        definition: 'auto',
        width: 1280,
        height: 720,
        bitrate: 2500000,
        url: MOCK_HLS_URL,
      },
      {
        label: 'HD MP4',
        definition: '1080p',
        width: 1920,
        height: 1080,
        bitrate: 4000000,
        url: MOCK_MP4_URL,
      },
      {
        label: 'Mobile MP4',
        definition: '720p',
        width: 1280,
        height: 720,
        bitrate: 1800000,
        url: MOCK_MP4_FALLBACK_URL,
      },
    ],
    subtitles: [
      {
        id: 'en-dev',
        language: 'en',
        label: 'English (Mock)',
        format: 'vtt',
        body: buildMockSubtitleBody(series, episode, episodeId, 'en'),
      },
      {
        id: 'th-dev',
        language: 'th',
        label: 'Thai (Mock)',
        format: 'vtt',
        body: buildMockSubtitleBody(series, episode, episodeId, 'th'),
      },
    ],
  };
}

function buildMockSubtitleBody(series, episode, episodeId, language) {
  const linesByLanguage = {
    en: [
      `${series.title}`,
      `${episode.title}`,
      `Episode id: ${episodeId}`,
      'Mock subtitle track for local emulator playback.',
    ],
    th: [
      `เรื่อง ${series.title}`,
      `ตอน ${episode.title}`,
      `รหัสตอน ${episodeId}`,
      'ซับตัวอย่างสำหรับทดสอบ local emulator playback',
    ],
  };

  const lines = linesByLanguage[language] || linesByLanguage.en;
  return [
    'WEBVTT',
    '',
    '00:00:00.000 --> 00:00:04.000',
    lines[0],
    '',
    '00:00:04.500 --> 00:00:08.500',
    lines[1],
    '',
    '00:00:09.000 --> 00:00:13.000',
    lines[2],
    '',
    '00:00:13.500 --> 00:00:18.500',
    lines[3],
    '',
  ].join('\n');
}

main()
  .then(() => {
    console.log(`Seeded ${SERIES.length} series with ${EPISODE_BLUEPRINTS.length} episodes each`);
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
