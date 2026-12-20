import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { RankIconId } from '../components/RankIcon';
import { LobbyPlayer, sanitizeOptionalClanTag } from './lobbyService';

export type StreamPlatform = 'twitch' | 'youtube' | 'kick';

export interface LiveStreamRecord {
  uid: string;
  displayName: string;
  clanTag: string;
  iconId: RankIconId;
  platform: StreamPlatform;
  channelHandle: string;
  streamUrl: string;
  title: string;
  isLive: boolean;
  updatedAt: Timestamp | null;
}

export interface ParsedStreamInput {
  platform: StreamPlatform;
  channelHandle: string;
  streamUrl: string;
}

export const STREAM_PLATFORM_META: Record<
  StreamPlatform,
  { label: string; badgeClass: string; placeholder: string }
> = {
  twitch: {
    label: 'Twitch',
    badgeClass: 'border-purple-400/60 bg-purple-950/60 text-purple-200',
    placeholder: 'https://twitch.tv/yourchannel or channel name',
  },
  youtube: {
    label: 'YouTube',
    badgeClass: 'border-rose-400/60 bg-rose-950/60 text-rose-200',
    placeholder: 'https://youtube.com/live/VIDEO_ID or watch?v=...',
  },
  kick: {
    label: 'Kick',
    badgeClass: 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200',
    placeholder: 'https://kick.com/yourchannel or channel name',
  },
};

function cleanHandle(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-@]/g, '').slice(0, 64);
}

/**
 * Parses a Twitch, YouTube Live, or Kick URL (or bare channel name) into a safe
 * canonical stream URL + channel/video identifier.
 */
export function parseStreamInput(
  rawInput: string,
  fallbackPlatform: StreamPlatform = 'twitch',
): ParsedStreamInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Enter your Twitch, YouTube Live, or Kick URL or channel name.');
  }

  // Handle full URLs or domain-prefixed inputs
  const looksLikeUrl =
    /^https?:\/\//i.test(trimmed) ||
    /^(?:www\.)?(?:twitch\.tv|youtube\.com|youtu\.be|kick\.com)\//i.test(
      trimmed,
    );

  if (looksLikeUrl) {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(withProto);
    } catch {
      throw new Error('Please enter a valid Twitch, YouTube, or Kick URL.');
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (host === 'twitch.tv' || host === 'm.twitch.tv') {
      const channel = cleanHandle(segments[0] ?? '');
      if (!channel) {
        throw new Error('Could not find a Twitch channel name in that URL.');
      }
      return {
        platform: 'twitch',
        channelHandle: channel,
        streamUrl: `https://www.twitch.tv/${channel}`,
      };
    }

    if (host === 'kick.com') {
      const channel = cleanHandle(segments[0] ?? '');
      if (!channel) {
        throw new Error('Could not find a Kick channel name in that URL.');
      }
      return {
        platform: 'kick',
        channelHandle: channel,
        streamUrl: `https://kick.com/${channel}`,
      };
    }

    if (host === 'youtu.be') {
      const videoId = cleanHandle(segments[0] ?? '');
      if (!videoId) {
        throw new Error('Could not find a YouTube video ID in that URL.');
      }
      return {
        platform: 'youtube',
        channelHandle: videoId,
        streamUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
    }

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam) {
        const videoId = cleanHandle(vParam);
        if (videoId) {
          return {
            platform: 'youtube',
            channelHandle: videoId,
            streamUrl: `https://www.youtube.com/watch?v=${videoId}`,
          };
        }
      }
      if (
        (segments[0] === 'live' || segments[0] === 'embed') &&
        segments[1]
      ) {
        const videoId = cleanHandle(segments[1]);
        if (videoId) {
          return {
            platform: 'youtube',
            channelHandle: videoId,
            streamUrl: `https://www.youtube.com/watch?v=${videoId}`,
          };
        }
      }
      if (segments[0]?.startsWith('@')) {
        const handle = cleanHandle(segments[0]);
        return {
          platform: 'youtube',
          channelHandle: handle,
          streamUrl: `https://www.youtube.com/${handle}/live`,
        };
      }
      throw new Error(
        'For YouTube, paste a youtube.com/watch?v=..., youtube.com/live/..., or youtu.be/... link.',
      );
    }

    throw new Error(
      'Supported streaming platforms are Twitch, YouTube Live, and Kick.',
    );
  }

  // Bare channel name or YouTube video ID
  const handle = cleanHandle(trimmed.replace(/^@/, ''));
  if (!handle) {
    throw new Error('Please enter a valid channel name or stream URL.');
  }
  if (fallbackPlatform === 'twitch') {
    return {
      platform: 'twitch',
      channelHandle: handle,
      streamUrl: `https://www.twitch.tv/${handle}`,
    };
  }
  if (fallbackPlatform === 'kick') {
    return {
      platform: 'kick',
      channelHandle: handle,
      streamUrl: `https://kick.com/${handle}`,
    };
  }
  return {
    platform: 'youtube',
    channelHandle: handle,
    streamUrl: `https://www.youtube.com/watch?v=${handle}`,
  };
}

export function buildStreamEmbedUrl(stream: LiveStreamRecord): string | null {
  if (stream.platform === 'twitch') {
    const parent =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'localhost';
    return `https://player.twitch.tv/?channel=${encodeURIComponent(stream.channelHandle)}&parent=${encodeURIComponent(parent)}&muted=true`;
  }
  if (stream.platform === 'kick') {
    return `https://player.kick.com/${encodeURIComponent(stream.channelHandle)}`;
  }
  if (stream.platform === 'youtube') {
    if (stream.channelHandle.startsWith('@')) {
      return null;
    }
    return `https://www.youtube.com/embed/${encodeURIComponent(stream.channelHandle)}?autoplay=1&mute=1`;
  }
  return null;
}

const ALLOWED_STREAM_HOSTS = new Set([
  'twitch.tv',
  'www.twitch.tv',
  'm.twitch.tv',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'kick.com',
  'www.kick.com',
]);

export function sanitizeSafeStreamUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 200) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (!ALLOWED_STREAM_HOSTS.has(parsed.hostname.toLowerCase())) return '';
    return parsed.toString().slice(0, 200);
  } catch {
    return '';
  }
}

function normalizeLiveStream(
  uid: string,
  raw: Partial<LiveStreamRecord>,
): LiveStreamRecord {
  const platform: StreamPlatform =
    raw.platform === 'youtube' || raw.platform === 'kick'
      ? raw.platform
      : 'twitch';
  return {
    uid,
    displayName:
      typeof raw.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName.trim().slice(0, 32)
        : 'Streamer',
    clanTag: sanitizeOptionalClanTag(raw.clanTag),
    iconId: raw.iconId ?? 'initiate',
    platform,
    channelHandle:
      typeof raw.channelHandle === 'string'
        ? raw.channelHandle.slice(0, 64)
        : '',
    streamUrl: sanitizeSafeStreamUrl(raw.streamUrl),
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 80)
        : 'Playing Populous: Reincarnated The Ending',
    isLive: Boolean(raw.isLive),
    updatedAt: raw.updatedAt ?? null,
  };
}

export async function goLiveStream(params: {
  profile: LobbyPlayer;
  rawUrl: string;
  title: string;
  fallbackPlatform: StreamPlatform;
}): Promise<LiveStreamRecord> {
  const parsed = parseStreamInput(params.rawUrl, params.fallbackPlatform);
  const cleanTitle = (
    params.title.trim() || 'Live in MatchMaker — Pressured Point'
  ).slice(0, 80);
  const path = `liveStreams/${params.profile.uid}`;

  const payload = {
    uid: params.profile.uid,
    displayName: (params.profile.displayName || 'Shaman').slice(0, 32),
    clanTag: sanitizeOptionalClanTag(params.profile.clanTag),
    iconId: params.profile.iconId,
    platform: parsed.platform,
    channelHandle: parsed.channelHandle,
    streamUrl: parsed.streamUrl,
    title: cleanTitle,
    isLive: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'liveStreams', params.profile.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    ...payload,
    updatedAt: null,
  };
}

export async function stopLiveStream(uid: string): Promise<void> {
  const path = `liveStreams/${uid}`;
  try {
    await deleteDoc(doc(db, 'liveStreams', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeLiveStreams(
  onData: (streams: LiveStreamRecord[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'liveStreams'),
    where('isLive', '==', true),
    limit(24),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeLiveStream(d.id, d.data() as Partial<LiveStreamRecord>),
      );
      list.sort((a, b) => {
        const ta = a.updatedAt?.toMillis() ?? 0;
        const tb = b.updatedAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(list);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    },
  );
}
