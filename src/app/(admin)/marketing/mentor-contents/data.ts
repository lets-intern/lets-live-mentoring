import "server-only";
import { fetchPurchases, type Purchase } from "@/lib/conversion";
import { fetchMentors, type Mentor } from "@/lib/lets-operation";
import {
  conversionOf,
  engagementOf,
  listMentorContents,
  sumMetrics,
  type Conversion,
  type MentorContent,
  type MetricTotals,
} from "@/lib/mentor-contents";
import { KIND_FALLBACK } from "./shared";

export type MentorInfo = {
  mentorId: string;
  name: string;
  kind: string;
  kindLabel: string;
  detail: string;
  active: boolean;
  /** 멘토 DB 에서 빠진 멘토(콘텐츠에 남은 이름만 있다) */
  missing: boolean;
};

export type Summary = {
  total: number;
  letscareer: number;
  collab: number;
  latestOn: string | null;
  channels: string[];
  metrics: MetricTotals;
  engagement: number | null;
  /** Redash 를 못 읽었으면 null */
  conversion: Conversion | null;
};

export type MentorRow = MentorInfo & { summary: Summary };

export function summarize(contents: MentorContent[], purchases: Purchase[] | null): Summary {
  const metrics = sumMetrics(contents);
  const dates = contents.map((c) => c.publishedOn).filter((d): d is string => d !== null).sort();
  return {
    total: contents.length,
    letscareer: contents.filter((c) => c.category === "letscareer").length,
    collab: contents.filter((c) => c.category === "collab").length,
    latestOn: dates.at(-1) ?? null,
    channels: [...new Set(contents.map((c) => c.channel))],
    metrics,
    engagement: engagementOf(metrics),
    conversion: purchases ? conversionOf(contents, purchases) : null,
  };
}

const displayName = (m: Mentor) => (m.activityName ? `${m.realName}(${m.activityName})` : m.realName);

export function toMentorInfo(m: Mentor, kindLabels: Map<string, string>): MentorInfo {
  return {
    mentorId: m.mentorId,
    name: displayName(m),
    kind: m.kind,
    kindLabel: kindLabels.get(m.kind) ?? KIND_FALLBACK[m.kind] ?? m.kind,
    detail: [m.displayCompany ?? m.company, m.jobRole].filter(Boolean).join(" · "),
    active: m.active,
    missing: false,
  };
}

export const missingMentor = (mentorId: string, name: string): MentorInfo => ({
  mentorId,
  name,
  kind: "",
  kindLabel: "멘토 DB에 없음",
  detail: "",
  active: false,
  missing: true,
});

/** 화면 두 곳이 같이 쓰는 원천 데이터. 셋 중 하나가 실패해도 나머지는 보여준다. */
export async function loadSources(mentorId?: string) {
  const [mentors, contents, purchases] = await Promise.all([
    fetchMentors(),
    listMentorContents(mentorId),
    fetchPurchases(),
  ]);
  const kindLabels = new Map(mentors.ok ? (mentors.taxonomy?.kinds ?? []).map((k) => [k.value, k.label]) : []);
  return { mentors, contents, purchases, kindLabels };
}

/** 가장 최근 Instagram 갱신 시각 */
export const lastFetchedAt = (contents: MentorContent[]) =>
  contents
    .map((c) => c.metrics.fetchedAt)
    .filter((v): v is string => v !== null)
    .sort()
    .at(-1) ?? null;
