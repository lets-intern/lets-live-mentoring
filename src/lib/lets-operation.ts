// LetsOperation(멘토 DB 원본) 연동. 이 어드민은 읽기만 하고, 추가·수정·삭제는 원본 화면에서 한다.

const DEFAULT_BASE_URL = "https://letscareer-operation.vercel.app";

export const LETS_OPERATION_BASE_URL = (process.env.LETS_OPERATION_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
export const LETS_OPERATION_MENTOR_DB_URL = `${LETS_OPERATION_BASE_URL}/mentors/db`;

export type MentorCareer = {
  /** 내부용 기업 이름. 밖에는 displayCompany 를 쓴다. */
  company: string | null;
  displayCompany: string | null;
  companyGroup: string | null;
  companyType: string | null;
  industries: string[];
  jobRole: string | null;
  jobTitle: string | null;
  years: string | null;
};

export type MentorDocumentPass = {
  company: string | null;
  jobRole: string | null;
};

/** LetsOperation app/api/external/mentors/route.ts 가 보내는 모양. */
export type Mentor = {
  mentorId: string;
  realName: string;
  activityName: string | null;
  active: boolean;
  /** 멘토 · 파트너 구분. 보기는 taxonomy.kinds 에 있다. */
  kind: string;
  snsLinks: string[];
  url: string | null;
  /** 내부용. 밖에는 displayCompany 를 쓴다. */
  company: string | null;
  displayCompany: string | null;
  jobRole: string | null;
  /** 전문·가능 직무로 바뀌기 전의 글. 새 칸이 빈 멘토에게만 참고로 보인다. */
  desiredJobRoles: string | null;
  expertJobs: string[];
  availableJobs: string[];
  limitJobs: string[];
  limitIndustries: string[];
  limitCompanyTypes: string[];
  limitNote: string | null;
  programs: string[];
  supportedStages: string[];
  /** 비어 있으면 미지정이다. */
  applicantLevels: string[];
  activities: string[];
  specialties: string[];
  promoCopy: string | null;
  disclosureNote: string | null;
  consentAllowed: string[];
  consentDenied: string[];
  /** 멘토 본인에게 확인한 날. 비어 있으면 확인 전이다. */
  lastConfirmedOn: string | null;
  strengths: string[];
  reviewUrl: string | null;
  reviews: { content: string; source: string | null; date: string | null }[];
  contents: { title: string; kind: string | null; date: string | null; url: string | null }[];
  reviewNotes: string[];
  careers: MentorCareer[];
  /** 멘토 본인의 합격만 담긴다. 매칭 점수에 쓰므로 멘티 합격과 섞지 않는다. */
  documentPasses: MentorDocumentPass[];
  otherDocumentPasses: (MentorDocumentPass & { owner: "mentee" | "unknown" })[];
  note: string | null;
};

/** 멘토 DB 에서 고르는 보기 목록. 원본이 함께 보내므로 여기에 따로 적지 않는다. */
export type MentorTaxonomy = {
  /** 멘토 · 파트너 구분. 한 사람은 이 중 하나다. */
  kinds: { value: string; label: string }[];
  /** `마케팅 전체` 처럼 `<분류> 전체` 인 보기는 그 분류의 모든 직무를 뜻한다. */
  jobGroups: { category: string; jobs: string[] }[];
  /** 어느 직무든 도울 수 있다는 보기 */
  anyJob: string;
  industries: string[];
  companyTypes: string[];
  stages: string[];
  applicantLevels: string[];
  programs: string[];
  activities: string[];
  consentItems: string[];
};

/** 파트너는 멘토 DB 에만 둔다. 매칭 · 공급 · 프로모션에서는 뺀다. */
export const isPartner = (m: Pick<Mentor, "kind">) => m.kind === "partner";

export type MentorsResult =
  // taxonomy 가 null 이면 원본이 세분화 칸을 보내기 전 버전이다.
  { ok: true; mentors: Mentor[]; taxonomy: MentorTaxonomy | null } | { ok: false; message: string };

const NEW_MENTOR_FIELDS = {
  // 원본이 구분을 더하기 전에는 모두 멘토였다.
  kind: "mentor",
  displayCompany: null,
  expertJobs: [],
  availableJobs: [],
  limitJobs: [],
  limitIndustries: [],
  limitCompanyTypes: [],
  limitNote: null,
  supportedStages: [],
  applicantLevels: [],
  activities: [],
  specialties: [],
  promoCopy: null,
  disclosureNote: null,
  consentAllowed: [],
  consentDenied: [],
  lastConfirmedOn: null,
  strengths: [],
  reviewUrl: null,
  reviews: [],
  contents: [],
  reviewNotes: [],
  otherDocumentPasses: [],
} satisfies Partial<Mentor>;

const NEW_CAREER_FIELDS = {
  displayCompany: null,
  companyGroup: null,
  companyType: null,
  industries: [],
} satisfies Partial<MentorCareer>;

/** 두 앱은 따로 배포된다. 원본이 아직 옛 버전이어도 화면이 깨지지 않게 없는 칸을 채운다. */
function withNewFields(m: Mentor): Mentor {
  return { ...NEW_MENTOR_FIELDS, ...m, careers: m.careers.map((c) => ({ ...NEW_CAREER_FIELDS, ...c })) };
}

export async function fetchMentors(): Promise<MentorsResult> {
  const token = process.env.LETS_OPERATION_API_TOKEN;
  if (!token) {
    return { ok: false, message: "LETS_OPERATION_API_TOKEN 환경변수가 설정되지 않았습니다." };
  }

  try {
    const res = await fetch(`${LETS_OPERATION_BASE_URL}/api/external/mentors`, {
      headers: { Authorization: `Bearer ${token}` },
      // 원본에서 방금 고친 내용이 바로 보여야 한다.
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 401) {
      return { ok: false, message: "LetsOperation 인증에 실패했습니다. API 토큰을 확인해 주세요." };
    }
    if (!res.ok) {
      return { ok: false, message: `LetsOperation 응답 오류 (${res.status})` };
    }

    const body = (await res.json()) as { mentors?: Mentor[]; taxonomy?: MentorTaxonomy };
    if (!Array.isArray(body.mentors)) {
      return { ok: false, message: "LetsOperation 응답 형식이 올바르지 않습니다." };
    }
    return {
      ok: true,
      mentors: body.mentors.map(withNewFields),
      taxonomy: body.taxonomy ? { ...body.taxonomy, kinds: body.taxonomy.kinds ?? [] } : null,
    };
  } catch (error) {
    console.error("LetsOperation 멘토 목록 조회 실패", error);
    return { ok: false, message: "LetsOperation에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}
