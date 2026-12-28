// 멘토별 콘텐츠 페이지들이 함께 쓰는 작은 조각 (서버 · 클라이언트 공용)

export const KIND_FALLBACK: Record<string, string> = { mentor: "멘토", partner: "파트너" };

export const CATEGORY_LABEL: Record<string, string> = { letscareer: "렛츠커리어", collab: "협업" };

export const CHANNEL_LABEL: Record<string, string> = {
  instagram: "인스타그램",
  youtube: "유튜브",
  blog: "블로그",
  linkedin: "링크드인",
  newsletter: "뉴스레터",
  etc: "기타",
};

export const count = (n: number | null) => (n === null ? "-" : n.toLocaleString("ko-KR"));

export const dateDot = (d: string | null) => (d ? d.replaceAll("-", ".") : "-");

export function KindBadge({ label }: { label: string }) {
  const partner = label === "파트너";
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
        partner ? "bg-violet-50 text-violet-700" : "bg-zinc-100 text-zinc-600"
      }`}
    >
      {label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  const collab = category === "collab";
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
        collab ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"
      }`}
    >
      {CATEGORY_LABEL[category] ?? category}
    </span>
  );
}

/** 표 아래 출처 설명 */
export function MetricsNote() {
  return (
    <p className="mt-3 text-xs leading-relaxed text-zinc-500">
      조회·도달·반응은 렛츠커리어 Instagram 계정 게시물만 Graph API로 불러옵니다(반응 = 좋아요 + 댓글 + 저장 + 공유).
      결제는 콘텐츠에 적은 UTM 캠페인으로 들어와 업로드일 이후 결제한 1:1 LIVE 멘토링 건이며(Redash 479, GA4 기준),
      같은 캠페인을 쓴 콘텐츠끼리는 결제가 함께 잡힙니다.
    </p>
  );
}
