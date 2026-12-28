import type { Metadata } from "next";
import { formatTime, Kpi, LoadError, won } from "@/components/dashboard";
import { PageHeader } from "@/components/ui";
import { lastFetchedAt, loadSources, missingMentor, summarize, toMentorInfo, type MentorRow } from "./data";
import { MentorContentsTable } from "./mentor-contents-table";
import { RefreshButton } from "./refresh-button";
import { count, MetricsNote } from "./shared";

export const metadata: Metadata = { title: "멘토별 콘텐츠 관리" };
// 멘토 DB · Redash 가 바뀌면 바로 보이도록 매 요청마다 읽는다.
export const dynamic = "force-dynamic";

export default async function MentorContentsPage() {
  const { mentors, contents, purchases, kindLabels } = await loadSources();
  const allContents = contents.ok ? contents.data : [];
  const purchaseList = purchases.ok ? purchases.purchases : null;

  const byMentor = new Map<string, typeof allContents>();
  for (const c of allContents) byMentor.set(c.mentorId, [...(byMentor.get(c.mentorId) ?? []), c]);
  const rows: MentorRow[] = [];
  const known = new Set<string>();
  if (mentors.ok) {
    for (const m of mentors.mentors) {
      known.add(m.mentorId);
      rows.push({ ...toMentorInfo(m, kindLabels), summary: summarize(byMentor.get(m.mentorId) ?? [], purchaseList) });
    }
  }
  // 멘토 DB 에서 빠졌거나 DB 를 못 읽었을 때도 저장된 콘텐츠는 보이게 한다.
  for (const [mentorId, list] of byMentor) {
    if (known.has(mentorId)) continue;
    rows.push({ ...missingMentor(mentorId, list[0].mentorName), summary: summarize(list, purchaseList) });
  }

  const total = summarize(allContents, purchaseList);
  const mentorCount = [...byMentor.keys()].length;
  const fetched = lastFetchedAt(allContents);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="멘토별 콘텐츠 관리"
          description="멘토 DB의 멘토·파트너별로 업로드한 렛츠커리어·협업 콘텐츠와 그 성과를 관리합니다."
        />
        <RefreshButton mentorId={null} lastFetchedLabel={fetched ? formatTime(fetched) : null} />
      </div>

      <div className="flex flex-col gap-3">
        {!mentors.ok && <LoadError title="멘토 DB를 불러오지 못했습니다." message={mentors.message} />}
        {!contents.ok && <LoadError title="콘텐츠를 불러오지 못했습니다." message={contents.message} />}
      </div>

      <div className="mt-2 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="업로드 콘텐츠"
          value={contents.ok ? `${total.total}건` : null}
          sub={contents.ok ? `렛츠커리어 ${total.letscareer} · 협업 ${total.collab} · 멘토 ${mentorCount}명` : undefined}
          basis="이 페이지에 등록한 콘텐츠 전체"
          error={contents.ok ? null : "불러오지 못함"}
        />
        <Kpi
          label="Instagram 조회수"
          value={total.metrics.views === null ? null : count(total.metrics.views)}
          sub={total.metrics.reach === null ? undefined : `도달 ${count(total.metrics.reach)}`}
          basis="렛츠커리어 계정 게시물 합계"
          pending="아직 없음"
        />
        <Kpi
          label="Instagram 반응"
          value={total.engagement === null ? null : count(total.engagement)}
          sub={
            total.engagement === null
              ? undefined
              : `좋아요 ${count(total.metrics.likes)} · 댓글 ${count(total.metrics.comments)} · 저장 ${count(total.metrics.saves)} · 공유 ${count(total.metrics.shares)}`
          }
          basis="좋아요 + 댓글 + 저장 + 공유"
          pending="아직 없음"
        />
        <Kpi
          label="UTM 결제 전환"
          value={total.conversion ? `${total.conversion.count}건` : null}
          sub={total.conversion ? won(total.conversion.amount) : undefined}
          basis={purchases.ok ? `Redash 479 · ${formatTime(purchases.retrievedAt)} 갱신` : ""}
          error={purchases.ok ? null : purchases.message}
        />
      </div>

      <div className="mt-8">
        <MentorContentsTable
          rows={rows}
          kinds={mentors.ok ? (mentors.taxonomy?.kinds ?? []) : []}
          conversionAvailable={purchases.ok}
        />
        <MetricsNote />
      </div>
    </>
  );
}
