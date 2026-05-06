import type { Firestore, Timestamp } from '@google-cloud/firestore';
import type { ProgramTag } from '@miniapp/shared';

export interface UserDoc {
  ttOpenId: string;
  reelikeUserId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SeriesDoc {
  title: string;
  description: string;
  shortDescription?: string;
  overview?: string;
  highlights?: string[];
  tags?: ProgramTag[];
  accent?: string;
  coverImageUrl: string;
  cardImageUrl?: string;
  publishedAt: Timestamp | null;
  episodeCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EpisodeDoc {
  seriesId: string;
  index: number;
  title: string;
  durationSeconds: number;
  vid: string;
  mockPlayback?: MockPlaybackDoc;
  thumbnailUrl: string;
  priceBeans: number;
  isFree: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MockPlaybackQualityDoc {
  label: string;
  definition: string;
  height?: number;
  width?: number;
  bitrate?: number;
  url: string;
}

export interface MockPlaybackSubtitleDoc {
  id: string;
  language: string;
  label: string;
  format: string;
  body: string;
}

export interface MockPlaybackDoc {
  qualities: MockPlaybackQualityDoc[];
  subtitles: MockPlaybackSubtitleDoc[];
}

export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface OrderDoc {
  tradeOrderId: string;
  ttOrderId: string | null;
  userId: string;
  episodeId: string;
  amountBeans: number;
  status: OrderStatus;
  isSandbox: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EpisodeUnlockDoc {
  userId: string;
  episodeId: string;
  orderId: string | null;
  createdAt: Timestamp;
}

export const COLLECTIONS = {
  users: 'users',
  series: 'series',
  episodes: 'episodes',
  orders: 'orders',
  episodeUnlocks: 'episodeUnlocks',
} as const;

export function unlockId(userId: string, episodeId: string): string {
  return `${userId}__${episodeId}`;
}

export function usersCol(db: Firestore) {
  return db.collection(COLLECTIONS.users);
}

export function seriesCol(db: Firestore) {
  return db.collection(COLLECTIONS.series);
}

export function episodesCol(db: Firestore) {
  return db.collection(COLLECTIONS.episodes);
}

export function ordersCol(db: Firestore) {
  return db.collection(COLLECTIONS.orders);
}

export function unlocksCol(db: Firestore) {
  return db.collection(COLLECTIONS.episodeUnlocks);
}
