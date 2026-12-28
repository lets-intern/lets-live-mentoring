import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatTime, Kpi, LoadError, won } from "@/components/dashboard";
import { PageHeader } from "@/components/ui";
import { isInstagramConfigured } from "@/lib/instagram";
import { conversionOf, engagementOf } from "@/lib/mentor-contents";
import { lastFetchedAt, loadSources, missingMentor, summarize, toMentorInfo } from "../data";
import { RefreshButton } from "../refresh-button";
import { count, KindBadge, MetricsNote } from "../shared";
import { ContentManager, type ContentRow } from "./content-manager";

export const metadata: Metadata = { title: "멘토별 콘텐츠" };
export const dynamic = "force-dynamic";

export default async function MentorContentDetailPage({ params }: { params: Promise<{ mentorId: string }> }) {
  const { mentorId: raw } = await params;
  let mentorId = raw;
  try {
    mentorId = decodeURIComponent(raw);
  } catch {
    // 이미 풀린 값이면 그대로 쓴다.
  }
  const { mentors, contents, purchases, kindLabels } = await loadSources(mentorId);

  const list = contents.ok ? contents.data : [];
  const mentor = mentors.ok ? mentors.mentors.find((m) => m.mentorId === mentorId) : undefined;
  if (mentors.ok && !mentor && list.length === 0 && contents.ok) notFound();

  const info = mentor
    ? toMentorInfo(mentor, kindLabels)
    : missingMentor(mentorId, list[0]?.mentorName ?? "알 수 없는 멘토");
  const purchaseList = purchases.ok ? purchases.purchases : null;
  const summary = summarize(list, purchaseList);
  const fetched = lastFetchedAt(list);

  const rows: ContentRow[] = list.map((c) => ({
    ...c,
    engagement: engagementOf(c.metrics),
    conversion: purchaseList ? conversionOf([c], purchaseList) : null,
  }));

  return (
    <>
      <Link href="/marketing/mentor-contents" className="mb-4 inline-block text-sm text-zinc-500 hover:text-zinc-900">
        ← 멘토 목록
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <KindBadge label={info.kindLabel} />
            {!info.active && !info.missing && <span className="text-xs text-zinc-400">비활성</span>}
          </div>
          <PageHeader title={info.name} description={info.detail || undefined} />
        </div>
        <RefreshButton mentorId={mentorId} lastFetchedLabel={fetched ? formatTime(fetched) : null} />
      </div>

      <div className="flex flex-col gap-3">
        {!mentors.ok && <LoadError title="멘토 DB를 불러오지 못했습니다." message={mentors.message} />}
        {info.missing && mentors.ok && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800">
            멘토 DB에서 찾을 수 없는 멘토입니다. 저장해 둔 콘텐츠만 보여줍니다.
          </p>
        )}
        {!isInstagramConfigured() && (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-5 py-3 text-sm text-zinc-600">
            Instagram 연동 정보(INSTAGRAM_USER_ID · INSTAGRAM_ACCESS_TOKEN)가 아직 없어 Instagram 성과를 불러올 수 없습니다.
            콘텐츠 등록과 UTM 결제 집계는 지금도 쓸 수 있습니다.
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="업로드 콘텐츠"
          value={contents.ok ? `${summary.total}건` : null}
          sub={contents.ok ? `렛츠커리어 ${summary.letscareer} · 협업 ${summary.collab}` : undefined}
          basis="이 멘토로 등록한 콘텐츠"
          error={contents.ok ? null : contents.message}
        />
        <Kpi
          label="Instagram 조회수"
          value={summary.metrics.views === null ? null : count(summary.metrics.views)}
          sub={summary.metrics.reach === null ? undefined : `도달 ${count(summary.metrics.reach)}`}
          basis="렛츠커리어 계정 게시물 합계"
          pending="아직 없음"
        />
        <Kpi
          label="Instagram 반응"
          value={summary.engagement === null ? null : count(summary.engagement)}
          basis="좋아요 + 댓글 + 저장 + 공유"
          pending="아직 없음"
        />
        <Kpi
          label="UTM 결제 전환"
          value={summary.conversion ? `${summary.conversion.count}건` : null}
          sub={summary.conversion ? won(summary.conversion.amount) : undefined}
          basis={purchases.ok ? `Redash 479 · ${formatTime(purchases.retrievedAt)} 갱신` : ""}
          error={purchases.ok ? null : purchases.message}
        />
      </div>

      <div className="mt-8">
        {contents.ok ? (
          <ContentManager mentorId={mentorId} mentorName={info.name} contents={rows} />
        ) : (
          <LoadError title="콘텐츠를 불러오지 못했습니다." message={contents.message} />
        )}
        <MetricsNote />
      </div>
    </>
  );
}
