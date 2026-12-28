import "server-only";
import { getSupabase, SUPABASE_NOT_CONFIGURED } from "./supabase";
import type { Result } from "./promotions";

export const CATEGORIES = [
  { value: "letscareer", label: "렛츠커리어 콘텐츠" },
  { value: "collab", label: "협업 콘텐츠" },
] as const;

export const CHANNELS = [
  { value: "instagram", label: "인스타그램" },
  { value: "youtube", label: "유튜브" },
  { value: "blog", label: "블로그" },
  { value: "linkedin", label: "링크드인" },
  { value: "newsletter", label: "뉴스레터" },
  { value: "etc", label: "기타" },
] as const;

export type ContentCategory = (typeof CATEGORIES)[number]["value"];
export type ContentChannel = (typeof CHANNELS)[number]["value"];

export type ContentMetrics = {
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  fetchedAt: string | null;
  error: string | null;
};

export type MentorContent = {
  id: string;
  mentorId: string;
  mentorName: string;
  category: ContentCategory;
  channel: ContentChannel;
  title: string;
  url: string | null;
  publishedOn: string | null; // YYYY-MM-DD
  utmCampaign: string | null;
  memo: string | null;
  igMediaId: string | null;
  metrics: ContentMetrics;
};

type Row = {
  id: string;
  mentor_id: string;
  mentor_name: string;
  category: ContentCategory;
  channel: ContentChannel;
  title: string;
  url: string | null;
  published_on: string | null;
  utm_campaign: string | null;
  memo: string | null;
  ig_media_id: string | null;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  metrics_fetched_at: string | null;
  metrics_error: string | null;
};

const SELECT =
  "id, mentor_id, mentor_name, category, channel, title, url, published_on, utm_campaign, memo, ig_media_id, views, reach, likes, comments, saves, shares, metrics_fetched_at, metrics_error";

function toContent(r: Row): MentorContent {
  return {
    id: r.id,
    mentorId: r.mentor_id,
    mentorName: r.mentor_name,
    category: r.category,
    channel: r.channel,
    title: r.title,
    url: r.url,
    publishedOn: r.published_on,
    utmCampaign: r.utm_campaign,
    memo: r.memo,
    igMediaId: r.ig_media_id,
    metrics: {
      views: r.views,
      reach: r.reach,
      likes: r.likes,
      comments: r.comments,
      saves: r.saves,
      shares: r.shares,
      fetchedAt: r.metrics_fetched_at,
      error: r.metrics_error,
    },
  };
}

/** 마이그레이션이 아직 적용되지 않은 DB 라면 알아볼 수 있게 알려준다. */
function loadErrorMessage(error: { code?: string }, fallback: string) {
  if (error.code === "42P01" || error.code === "PGRST205") {
    return "mentor_contents 테이블이 아직 없습니다. Supabase 마이그레이션이 적용되었는지 확인해 주세요.";
  }
  return fallback;
}

const ORDER = (a: MentorContent, b: MentorContent) =>
  (b.publishedOn ?? "").localeCompare(a.publishedOn ?? "") || a.title.localeCompare(b.title);

export async function listMentorContents(mentorId?: string): Promise<Result<MentorContent[]>> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: SUPABASE_NOT_CONFIGURED };

  let query = supabase.from("mentor_contents").select(SELECT);
  if (mentorId) query = query.eq("mentor_id", mentorId);
  const { data, error } = await query;
  if (error) {
    console.error("멘토 콘텐츠 조회 실패", error);
    return { ok: false, message: loadErrorMessage(error, "멘토 콘텐츠를 불러오지 못했습니다.") };
  }
  return { ok: true, data: (data as Row[]).map(toContent).sort(ORDER) };
}

/** 합칠 수 있는 성과. 값이 하나도 없으면 null 로 두어 0 과 구분한다. */
export type MetricTotals = Record<"views" | "reach" | "likes" | "comments" | "saves" | "shares", number | null>;

export const METRIC_KEYS = ["views", "reach", "likes", "comments", "saves", "shares"] as const;

export function sumMetrics(contents: MentorContent[]): MetricTotals {
  const totals = { views: null, reach: null, likes: null, comments: null, saves: null, shares: null } as MetricTotals;
  for (const c of contents) {
    for (const key of METRIC_KEYS) {
      const v = c.metrics[key];
      if (v !== null) totals[key] = (totals[key] ?? 0) + v;
    }
  }
  return totals;
}

/** 결제 전환. count 는 0원 결제를 포함한 건수, amount 는 결제 금액 합. */
export type Conversion = { count: number; amount: number };

type PurchaseLike = { orderId: string | null; at: string; amount: number; campaign: string | null };

const normalizeCampaign = (v: string) => v.trim().toLowerCase();

/** 콘텐츠의 UTM 캠페인으로 들어와 업로드일 이후에 결제한 건 */
export function purchasesOf<P extends PurchaseLike>(content: Pick<MentorContent, "utmCampaign" | "publishedOn">, purchases: P[]): P[] {
  if (!content.utmCampaign) return [];
  const campaign = normalizeCampaign(content.utmCampaign);
  return purchases.filter(
    (p) =>
      p.campaign !== null &&
      normalizeCampaign(p.campaign) === campaign &&
      (!content.publishedOn || p.at.slice(0, 10) >= content.publishedOn),
  );
}

/** 여러 콘텐츠가 같은 캠페인을 써도 한 결제는 한 번만 센다. */
export function conversionOf<P extends PurchaseLike>(contents: MentorContent[], purchases: P[]): Conversion {
  const seen = new Set<P>();
  for (const c of contents) for (const p of purchasesOf(c, purchases)) seen.add(p);
  let amount = 0;
  for (const p of seen) amount += p.amount;
  return { count: seen.size, amount };
}

/** 좋아요 · 댓글 · 저장 · 공유를 합친 반응 수 */
export function engagementOf(m: Pick<MetricTotals, "likes" | "comments" | "saves" | "shares">): number | null {
  const parts = [m.likes, m.comments, m.saves, m.shares].filter((v): v is number => v !== null);
  return parts.length === 0 ? null : parts.reduce((n, v) => n + v, 0);
}
