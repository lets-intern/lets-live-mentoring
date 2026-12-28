// 멘토 DB 찾기·거르기 규칙. LetsOperation(domain/mentor.ts, domain/mentor-filter.ts)과 같은 결과가 나오게 맞춘다.
import type { Mentor, MentorCareer, MentorDocumentPass, MentorTaxonomy } from "./lets-operation";

const joinFilled = (parts: (string | null)[]) => parts.filter(Boolean).join(" · ");

export const formatCareer = (c: MentorCareer) => joinFilled([c.company, c.jobRole, c.jobTitle, c.years]);
export const formatDocumentPass = (p: MentorDocumentPass) => joinFilled([p.company, p.jobRole]);
export const activeLabel = (active: boolean) => (active ? "활성" : "비활성");
/** 원본이 보기를 아직 안 보낼 때 쓰는 이름 */
const FALLBACK_KIND_LABELS: Record<string, string> = { mentor: "멘토", partner: "파트너" };

/** 원본이 보낸 보기에서 구분 이름을 찾는다. 모르는 값이면 그대로 보인다. */
export const kindLabel = (kind: string, taxonomy: MentorTaxonomy | null) =>
  taxonomy?.kinds.find((k) => k.value === kind)?.label ?? FALLBACK_KIND_LABELS[kind] ?? kind;
export const passOwnerLabel = (owner: "mentee" | "unknown") => (owner === "mentee" ? "멘티" : "확인 필요");

const SNS_LABELS: [string, string][] = [
  ["instagram.com", "인스타그램"],
  ["linkedin.com", "링크드인"],
  ["blog.naver.com", "블로그"],
  ["tistory.com", "블로그"],
  ["brunch.co.kr", "블로그"],
  ["youtube.com", "유튜브"],
  ["youtu.be", "유튜브"],
];

export function snsLabel(link: string) {
  try {
    const host = new URL(link).hostname.toLowerCase().replace(/^www\./, "");
    return SNS_LABELS.find(([h]) => host === h || host.endsWith(`.${h}`))?.[1] ?? host;
  } catch {
    return link;
  }
}

/** 멘토의 산업군. 원본에 따로 없고 재직 이력에서 모은다. */
export const mentorIndustries = (m: Mentor) => [...new Set(m.careers.flatMap((c) => c.industries))];

export const mentorLimits = (m: Mentor) => [...m.limitJobs, ...m.limitIndustries, ...m.limitCompanyTypes];

// ── 거르기 ──

export type MentorFilter = {
  kind: string;
  job: string;
  industry: string;
  companyType: string;
  stage: string;
  level: string;
  program: string;
  activity: string;
  activeOnly: boolean;
};

/** 빈 글은 그 조건을 걸지 않았다는 뜻 */
export const EMPTY_FILTER: MentorFilter = {
  kind: "",
  job: "",
  industry: "",
  companyType: "",
  stage: "",
  level: "",
  program: "",
  activity: "",
  activeOnly: false,
};

export type JobFit = "expert" | "available" | "broad";

export const JOB_FIT_LABELS: Record<JobFit, string> = {
  expert: "실무 경험",
  available: "멘토링 가능",
  broad: "넓게 가능",
};

const JOB_FIT_ORDER: Record<JobFit, number> = { expert: 0, available: 1, broad: 2 };

/**
 * 멘토가 이 직무와 얼마나 맞는지. 안 맞거나 어려운 직무면 null.
 * `마케팅 전체`로 찾으면 그 분류의 직무를 하나라도 가진 멘토가 걸리고,
 * `마케팅 전체`·`직무 무관`으로만 적은 멘토는 "넓게 가능"이다.
 */
export function jobFit(m: Mentor, job: string, taxonomy: MentorTaxonomy): JobFit | null {
  const categoryOf = (j: string) => taxonomy.jobGroups.find((g) => g.jobs.includes(j))?.category;
  const category = categoryOf(job);
  const whole = `${category} 전체`;
  if (m.limitJobs.includes(job) || m.limitJobs.includes(whole)) return null;

  const matches = (candidate: string) =>
    candidate !== whole &&
    candidate !== taxonomy.anyJob &&
    (job === whole ? categoryOf(candidate) === category : candidate === job);

  if (m.expertJobs.some(matches)) return "expert";
  if (m.availableJobs.some(matches)) return "available";
  return [...m.expertJobs, ...m.availableJobs].some((j) => j === whole || j === taxonomy.anyJob) ? "broad" : null;
}

function matchesFilter(m: Mentor, f: MentorFilter): boolean {
  if (f.kind && m.kind !== f.kind) return false;
  if (f.activeOnly && !m.active) return false;
  // 묻지 않은 활동을 된다고 치지 않는다. 값을 적은 멘토만 나온다.
  if (f.activity && !m.activities.includes(f.activity)) return false;
  if (f.industry) {
    if (m.limitIndustries.includes(f.industry)) return false;
    if (!m.careers.some((c) => c.industries.includes(f.industry))) return false;
  }
  if (f.companyType) {
    if (m.limitCompanyTypes.includes(f.companyType)) return false;
    if (!m.careers.some((c) => c.companyType === f.companyType)) return false;
  }
  if (f.stage && !m.supportedStages.includes(f.stage)) return false;
  // 대상 경력이 비어 있으면 미지정이지 못 돕는다는 뜻이 아니라 빼지 않는다.
  if (f.level && m.applicantLevels.length > 0 && !m.applicantLevels.includes(f.level)) return false;
  return !f.program || m.programs.includes(f.program);
}

// ── 찾기 ──

/** inTable 이 아니면 표에 안 보이는 칸이라, 걸렸을 때 까닭을 따로 보여준다. */
type SearchField = { label: string; text: string; inTable: boolean };
export type SearchHit = { label: string; text: string };

const fold = (s: string) => s.toLowerCase().replace(/\s+/g, "");

function searchFields(m: Mentor, taxonomy: MentorTaxonomy | null): SearchField[] {
  const fields =
    (inTable: boolean) =>
    (label: string, ...texts: (string | null)[]): SearchField[] =>
      texts.flatMap((text) => (text ? [{ label, text, inTable }] : []));
  const shown = fields(true);
  const hidden = fields(false);
  const hasJobs = m.expertJobs.length + m.availableJobs.length > 0;

  return [
    ...shown("활성화", activeLabel(m.active)),
    ...shown("구분", kindLabel(m.kind, taxonomy)),
    ...shown("본명", m.realName),
    ...shown("활동명", m.activityName),
    ...shown("기업", m.company, m.displayCompany),
    ...shown("홍보 포인트", m.promoCopy, ...m.specialties),
    ...shown("홍보 거절", ...m.consentDenied),
    ...shown("핵심 장점", ...m.strengths),
    ...shown("직무", ...m.expertJobs, ...m.availableJobs),
    ...shown("어려운 분야", ...mentorLimits(m)),
    ...shown("산업군", ...mentorIndustries(m)),
    ...shown("지원 전형", ...m.supportedStages, ...m.applicantLevels),
    ...shown("핵심 프로그램", ...m.programs),
    // 표의 직무 칸은 전문·가능 직무가 있으면 그것만 보인다.
    ...(hasJobs ? hidden : shown)("현재 직무", m.jobRole),
    ...hidden("이전 희망 직무", m.desiredJobRoles),
    ...hidden("어려운 분야 메모", m.limitNote),
    ...hidden(
      "재직 이력",
      ...m.careers.map((c) =>
        joinFilled([c.company, c.displayCompany, c.companyGroup, c.companyType, c.jobRole, c.jobTitle, c.years]),
      ),
    ),
    ...hidden("합격 이력(본인)", ...m.documentPasses.map(formatDocumentPass)),
    ...m.otherDocumentPasses.flatMap((p) => hidden(`합격 이력(${passOwnerLabel(p.owner)})`, formatDocumentPass(p))),
    ...hidden("활용 콘텐츠", ...m.contents.map((c) => joinFilled([c.title, c.kind, c.date])), ...m.contents.map((c) => c.url)),
    ...hidden("후기", ...m.reviews.map((r) => joinFilled([r.content, r.source, r.date]))),
    ...hidden("후기 관리 페이지", m.reviewUrl),
    ...hidden("홍보 동의", ...m.consentAllowed),
    ...hidden("멘토 본인 확인일", m.lastConfirmedOn),
    ...hidden("참여 가능 활동", ...m.activities),
    ...hidden("공개 범위", m.disclosureNote),
    ...hidden("확인 필요", ...m.reviewNotes),
    ...hidden("비고", m.note),
    ...hidden("SNS", ...m.snsLinks, ...m.snsLinks.map(snsLabel)),
    ...hidden("URL", m.url),
  ];
}

/** 긴 후기·비고는 걸린 낱말 앞뒤만 잘라 보여준다. */
function snippet(text: string, terms: string[]): string {
  const at = Math.min(
    ...terms.map((t) => {
      const chars = [...t].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const i = text.search(new RegExp(chars.join("\\s*"), "i"));
      return i < 0 ? Infinity : i;
    }),
  );
  const start = Number.isFinite(at) && at > 40 ? at - 30 : 0;
  const end = start + 120;
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/** 낱말이 모두 어느 칸에든 있어야 걸린다. 걸리면 표에 안 보이는 칸에서만 찾은 까닭을, 아니면 null 을 준다. */
function search(m: Mentor, terms: string[], taxonomy: MentorTaxonomy | null): SearchHit[] | null {
  if (terms.length === 0) return [];
  const fields = searchFields(m, taxonomy).map((f) => ({ ...f, folded: fold(f.text) }));
  if (!terms.every((t) => fields.some((f) => f.folded.includes(t)))) return null;

  const unseen = terms.filter((t) => !fields.some((f) => f.inTable && f.folded.includes(t)));
  return fields
    .filter((f) => !f.inTable && unseen.some((t) => f.folded.includes(t)))
    .map(({ label, text }) => ({ label, text: snippet(text, unseen) }));
}

export type MentorMatch = { mentor: Mentor; hits: SearchHit[]; fit: JobFit | null };

/** 직무로 거르면 실무 경험 → 멘토링 가능 → 넓게 가능 순. 그 밖에는 원본 순서(이름순)고 비활성은 늘 맨 아래다. */
export function findMentors(
  mentors: Mentor[],
  query: string,
  filter: MentorFilter,
  taxonomy: MentorTaxonomy | null,
): MentorMatch[] {
  const terms = query.split(/\s+/).map(fold).filter(Boolean);
  const found = mentors.flatMap((mentor): MentorMatch[] => {
    if (!matchesFilter(mentor, filter)) return [];
    const fit = filter.job && taxonomy ? jobFit(mentor, filter.job, taxonomy) : null;
    if (filter.job && !fit) return [];
    const hits = search(mentor, terms, taxonomy);
    return hits ? [{ mentor, hits, fit }] : [];
  });
  const order = (x: MentorMatch) => (x.fit ? JOB_FIT_ORDER[x.fit] : 0);
  return found.sort((a, b) => Number(b.mentor.active) - Number(a.mentor.active) || order(a) - order(b));
}
