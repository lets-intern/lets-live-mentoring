"use server";

import { revalidatePath } from "next/cache";
import {
  errorMessage,
  fetchMediaMetrics,
  instagramShortcode,
  INSTAGRAM_NOT_CONFIGURED,
  isInstagramConfigured,
  loadMediaIndex,
} from "@/lib/instagram";
import { CATEGORIES, CHANNELS } from "@/lib/mentor-contents";
import { assertAuthed } from "@/lib/server-auth";
import { getSupabase, SUPABASE_NOT_CONFIGURED } from "@/lib/supabase";

const LIST_PATH = "/marketing/mentor-contents";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFRESH_CONCURRENCY = 4;

export type ContentFormState = { error?: string; savedAt?: number; notice?: string };
export type RefreshState = { error?: string; message?: string };

const text = (formData: FormData, key: string, max: number) => String(formData.get(key) ?? "").trim().slice(0, max);

function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const revalidate = (mentorId: string) => {
  revalidatePath(LIST_PATH);
  revalidatePath(`${LIST_PATH}/${encodeURIComponent(mentorId)}`);
};

export async function saveContent(_prev: ContentFormState, formData: FormData): Promise<ContentFormState> {
  await assertAuthed();

  const id = text(formData, "id", 64) || null;
  const mentorId = text(formData, "mentorId", 100);
  const mentorName = text(formData, "mentorName", 100);
  const category = text(formData, "category", 20);
  const channel = text(formData, "channel", 20);
  const title = text(formData, "title", 200);
  const url = text(formData, "url", 1000);
  const publishedOn = text(formData, "publishedOn", 10);
  const utmCampaign = text(formData, "utmCampaign", 200);
  const memo = text(formData, "memo", 2000);

  if (id && !UUID_RE.test(id)) return { error: "잘못된 콘텐츠입니다. 새로고침 후 다시 시도해 주세요." };
  if (!mentorId || !mentorName) return { error: "멘토 정보가 없습니다. 새로고침 후 다시 시도해 주세요." };
  if (!CATEGORIES.some((c) => c.value === category)) return { error: "콘텐츠 구분을 골라 주세요." };
  if (!CHANNELS.some((c) => c.value === channel)) return { error: "업로드 채널을 골라 주세요." };
  if (!title) return { error: "제목을 입력해 주세요." };
  if (url && !isHttpUrl(url)) return { error: "링크는 http:// 또는 https:// 로 시작해야 합니다." };
  if (channel === "instagram" && url && !instagramShortcode(url)) {
    return { error: "Instagram 게시물 링크(instagram.com/p/… 또는 /reel/…)를 넣어 주세요." };
  }
  if (publishedOn && !DATE_RE.test(publishedOn)) return { error: "업로드일 형식이 올바르지 않습니다." };

  const supabase = getSupabase();
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED };

  const values = {
    mentor_id: mentorId,
    mentor_name: mentorName,
    category,
    channel,
    title,
    url: url || null,
    published_on: publishedOn || null,
    utm_campaign: utmCampaign || null,
    memo: memo || null,
    updated_at: new Date().toISOString(),
  };

  let savedId: string;
  let linkChanged = true;
  if (id) {
    const { data: before } = await supabase.from("mentor_contents").select("url, channel").eq("id", id).maybeSingle();
    linkChanged = !before || before.url !== values.url || before.channel !== values.channel;
    // 링크가 바뀌면 이전 게시물의 성과를 지운다.
    const reset = linkChanged
      ? { ig_media_id: null, views: null, reach: null, likes: null, comments: null, saves: null, shares: null, metrics_fetched_at: null, metrics_error: null }
      : {};
    const { data, error } = await supabase
      .from("mentor_contents")
      .update({ ...values, ...reset })
      .eq("id", id)
      .eq("mentor_id", mentorId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      console.error("멘토 콘텐츠 수정 실패", error);
      return { error: data === null && !error ? "이미 삭제된 콘텐츠입니다." : "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }
    savedId = data.id;
  } else {
    const { data, error } = await supabase.from("mentor_contents").insert(values).select("id").single();
    if (error || !data) {
      console.error("멘토 콘텐츠 추가 실패", error);
      return { error: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }
    savedId = data.id;
  }

  // 새 Instagram 링크면 성과를 바로 한 번 받아 둔다. 실패해도 저장은 된 상태다.
  let notice: string | undefined;
  if (channel === "instagram" && url && linkChanged) {
    if (!isInstagramConfigured()) notice = INSTAGRAM_NOT_CONFIGURED;
    else {
      const result = await refreshRows([{ id: savedId, url, ig_media_id: null }]);
      if (result.failed > 0) notice = `저장했지만 성과를 불러오지 못했습니다. ${result.firstError ?? ""}`.trim();
    }
  }

  revalidate(mentorId);
  return { savedAt: Date.now(), notice };
}

export async function deleteContent(id: string, mentorId: string): Promise<ContentFormState> {
  await assertAuthed();
  if (!UUID_RE.test(id)) return { error: "잘못된 콘텐츠입니다." };

  const supabase = getSupabase();
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED };

  const { error } = await supabase.from("mentor_contents").delete().eq("id", id).eq("mentor_id", mentorId);
  if (error) {
    console.error("멘토 콘텐츠 삭제 실패", error);
    return { error: "삭제하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
  revalidate(mentorId);
  return {};
}

type RefreshRow = { id: string; url: string | null; ig_media_id: string | null };

/** 게시물마다 미디어 id 를 찾고 성과를 받아 저장한다. 계정 미디어 목록은 필요할 때 한 번만 훑는다. */
async function refreshRows(rows: RefreshRow[]): Promise<{ ok: number; failed: number; firstError?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: 0, failed: rows.length, firstError: SUPABASE_NOT_CONFIGURED };

  let index: Promise<Map<string, string>> | null = null;
  const mediaIndex = () => (index ??= loadMediaIndex());

  let ok = 0;
  let failed = 0;
  let firstError: string | undefined;

  const work = async (row: RefreshRow) => {
    const now = new Date().toISOString();
    try {
      let mediaId = row.ig_media_id;
      if (!mediaId) {
        const code = row.url ? instagramShortcode(row.url) : null;
        if (!code) throw new Error("Instagram 게시물 링크가 아닙니다.");
        mediaId = (await mediaIndex()).get(code) ?? null;
        if (!mediaId) {
          throw new Error("렛츠커리어 계정 게시물에서 찾지 못했습니다. 멘토 개인 계정 게시물은 불러올 수 없습니다.");
        }
      }
      const m = await fetchMediaMetrics(mediaId);
      await supabase
        .from("mentor_contents")
        .update({ ig_media_id: mediaId, ...m, metrics_fetched_at: now, metrics_error: null })
        .eq("id", row.id);
      ok++;
    } catch (e) {
      const message = errorMessage(e);
      firstError ??= message;
      failed++;
      await supabase.from("mentor_contents").update({ metrics_error: message }).eq("id", row.id);
    }
  };

  const queue = [...rows];
  await Promise.all(
    Array.from({ length: Math.min(REFRESH_CONCURRENCY, queue.length) }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) await work(row);
    }),
  );
  return { ok, failed, firstError };
}

/** Instagram 콘텐츠 성과를 새로 받는다. mentorId 가 있으면 그 멘토 것만. */
export async function refreshInstagramMetrics(mentorId: string | null): Promise<RefreshState> {
  await assertAuthed();
  if (!isInstagramConfigured()) return { error: INSTAGRAM_NOT_CONFIGURED };

  const supabase = getSupabase();
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED };

  let query = supabase.from("mentor_contents").select("id, url, ig_media_id").eq("channel", "instagram").not("url", "is", null);
  if (mentorId) query = query.eq("mentor_id", mentorId);
  const { data, error } = await query;
  if (error) {
    console.error("Instagram 콘텐츠 조회 실패", error);
    return { error: "갱신할 콘텐츠를 불러오지 못했습니다." };
  }
  if (data.length === 0) return { message: "갱신할 Instagram 콘텐츠가 없습니다." };

  const result = await refreshRows(data as RefreshRow[]);
  revalidatePath(LIST_PATH);
  if (mentorId) revalidatePath(`${LIST_PATH}/${encodeURIComponent(mentorId)}`);

  if (result.failed === 0) return { message: `${result.ok}건의 성과를 갱신했습니다.` };
  return {
    error: `${result.ok}건 갱신, ${result.failed}건 실패했습니다.${result.firstError ? ` (${result.firstError})` : ""}`,
  };
}
