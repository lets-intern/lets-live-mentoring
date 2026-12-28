import "server-only";

/**
 * 렛츠커리어 Instagram 비즈니스 계정 게시물의 성과를 Instagram Graph API 로 받는다.
 * 남의 계정(멘토 개인 계정) 게시물은 API 로 받을 수 없다. 협업 게시물은 렛츠커리어 계정 미디어에
 * 잡힐 때만 받는다.
 *
 * 필요한 환경변수
 * - INSTAGRAM_USER_ID: 렛츠커리어 Instagram 비즈니스 계정 id (페이지에 연결된 IG User id)
 * - INSTAGRAM_ACCESS_TOKEN: instagram_basic · instagram_manage_insights 권한이 있는 장기 토큰
 * - INSTAGRAM_GRAPH_BASE_URL(선택): 기본 https://graph.facebook.com/v23.0
 */

const DEFAULT_BASE = "https://graph.facebook.com/v23.0";
const TIMEOUT_MS = 15_000;
/** 계정 미디어를 훑을 때 최대 몇 쪽(쪽당 100개)까지 볼지 */
const MAX_MEDIA_PAGES = 20;

export const INSTAGRAM_NOT_CONFIGURED =
  "INSTAGRAM_USER_ID / INSTAGRAM_ACCESS_TOKEN 환경변수가 설정되지 않아 Instagram 성과를 불러올 수 없습니다.";

export function isInstagramConfigured() {
  return Boolean(process.env.INSTAGRAM_USER_ID && process.env.INSTAGRAM_ACCESS_TOKEN);
}

export type InstagramMetrics = {
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
};

/** instagram.com/p/{code}, /reel/{code}, /reels/{code}, /tv/{code} 에서 게시물 코드를 꺼낸다. */
export function instagramShortcode(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return null;
    const m = u.pathname.match(/\/(?:p|reels?|tv)\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

class GraphError extends Error {}

async function graph<T>(path: string, params: Record<string, string>): Promise<T> {
  const base = (process.env.INSTAGRAM_GRAPH_BASE_URL || DEFAULT_BASE).replace(/\/+$/, "");
  const token = process.env.INSTAGRAM_ACCESS_TOKEN ?? "";
  const qs = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${base}/${path}?${qs}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string; code?: number } }) | null;
  if (!res.ok || !body || body.error) {
    const code = body?.error?.code;
    if (code === 190) throw new GraphError("Instagram 액세스 토큰이 만료되었거나 올바르지 않습니다.");
    throw new GraphError(`Instagram API 오류 (${res.status}${body?.error?.message ? `: ${body.error.message}` : ""})`);
  }
  return body;
}

type MediaPage = { data: { id: string; shortcode?: string; permalink?: string }[]; paging?: { cursors?: { after?: string }; next?: string } };

/** 렛츠커리어 계정 게시물을 훑어 게시물 코드 → 미디어 id 지도를 만든다. 한 번 갱신에 한 번만 부른다. */
export async function loadMediaIndex(): Promise<Map<string, string>> {
  const userId = process.env.INSTAGRAM_USER_ID ?? "";
  const index = new Map<string, string>();
  let after: string | undefined;
  for (let page = 0; page < MAX_MEDIA_PAGES; page++) {
    const body = await graph<MediaPage>(`${encodeURIComponent(userId)}/media`, {
      fields: "id,shortcode,permalink",
      limit: "100",
      ...(after ? { after } : {}),
    });
    for (const m of body.data) {
      const code = m.shortcode ?? (m.permalink ? instagramShortcode(m.permalink) : null);
      if (code) index.set(code, m.id);
    }
    after = body.paging?.next ? body.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return index;
}

type InsightsBody = {
  data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[];
};

async function fetchInsights(mediaId: string, metrics: string[]): Promise<Record<string, number>> {
  const body = await graph<InsightsBody>(`${encodeURIComponent(mediaId)}/insights`, { metric: metrics.join(",") });
  const out: Record<string, number> = {};
  for (const d of body.data) {
    const v = d.total_value?.value ?? d.values?.[0]?.value;
    if (typeof v === "number") out[d.name] = v;
  }
  return out;
}

export async function fetchMediaMetrics(mediaId: string): Promise<InstagramMetrics> {
  const basic = await graph<{ like_count?: number; comments_count?: number }>(encodeURIComponent(mediaId), {
    fields: "like_count,comments_count",
  });
  // 게시물 종류마다 지원하는 지표가 달라, 안 되면 공통 지표만 다시 묻는다.
  let insights: Record<string, number>;
  try {
    insights = await fetchInsights(mediaId, ["views", "reach", "saved", "shares"]);
  } catch {
    insights = await fetchInsights(mediaId, ["views", "reach"]);
  }
  return {
    views: insights.views ?? null,
    reach: insights.reach ?? null,
    likes: basic.like_count ?? null,
    comments: basic.comments_count ?? null,
    saves: insights.saved ?? null,
    shares: insights.shares ?? null,
  };
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Instagram 에 연결하지 못했습니다.");
