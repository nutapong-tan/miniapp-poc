import {
  CREATE_ORDER_API_PATH,
  DEV_SIMULATE_PAYMENT_API_PATH,
  buildEpisodePlaybackApiPath,
  type CreateOrderRequest,
  type CreateOrderResponse,
  type EpisodePlaybackInfo,
} from '@miniapp/shared';

import { apiFetch, getApiUrl } from './http';
import { requestAuthorizedJson } from './session.service';

export async function fetchEpisodePlayback(episodeId: string) {
  return requestAuthorizedJson<EpisodePlaybackInfo>(buildEpisodePlaybackApiPath(episodeId));
}

export async function createEpisodeOrder(episodeId: string) {
  const payload: CreateOrderRequest = { episodeId };
  return requestAuthorizedJson<CreateOrderResponse>(CREATE_ORDER_API_PATH, {
    method: 'POST',
    body: payload,
  });
}

export async function simulateEpisodePayment(tradeOrderId: string) {
  return requestAuthorizedJson<{ ok: true; tradeOrderId: string; ttOrderId: string }>(
    DEV_SIMULATE_PAYMENT_API_PATH,
    {
      method: 'POST',
      body: { tradeOrderId },
    },
  );
}

export async function fetchSubtitleText(relativeUrl: string) {
  const response = await apiFetch(relativeUrl, {
    headers: {
      accept: 'text/vtt,text/plain;q=0.9,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    console.error('[playback] subtitle request failed', {
      url: getApiUrl(relativeUrl),
      status: response.status,
    });
    throw new Error(`Subtitle request failed with status ${response.status}`);
  }

  return response.text();
}
