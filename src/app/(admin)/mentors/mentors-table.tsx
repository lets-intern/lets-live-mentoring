"use client";

import { useDeferredValue, useState } from "react";
import { Icon } from "@/components/icons";
import type { Mentor, MentorTaxonomy } from "@/lib/lets-operation";
import {
  activeLabel,
  EMPTY_FILTER,
  findMentors,
  JOB_FIT_LABELS,
  kindLabel,
  mentorIndustries,
  mentorLimits,
  type MentorFilter,
  type MentorMatch,
} from "@/lib/mentor-filter";
import { MentorDetail } from "./mentor-detail";

const HEADERS = ["활성화", "구분", "멘토", "소속", "홍보 포인트", "핵심 장점", "직무", "산업군", "지원 전형", "핵심 프로그램"];

const SELECT = "h-9 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-sm outline-none focus:border-zinc-400";

export function MentorsTable({ mentors, taxonomy }: { mentors: Mentor[]; taxonomy: MentorTaxonomy | null }) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState<MentorFilter>(EMPTY_FILTER);
  const [opened, setOpened] = useState<Mentor | null>(null);

  const shown = findMentors(mentors, deferredQuery, filter, taxonomy);
  const filtering = Object.values(filter).some(Boolean);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {taxonomy && taxonomy.kinds.length > 0 && (
          <KindTabs kinds={taxonomy.kinds} value={filter.kind} onChange={(kind) => setFilter({ ...filter, kind })} />
        )}
        <div className="relative w-full max-w-sm">
          <Icon
            name="search"
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="기업·그룹·이력까지 모든 칸에서 찾기"
            aria-label="멘토에서 찾기"
            className="w-full h-9 rounded-md border border-zinc-200 bg-white py-1 pl-8 pr-3 text-sm outline-none focus:border-zinc-400"
          />
        </div>
        <span className="text-xs text-zinc-500" aria-live="polite">
          {deferredQuery.trim() || filtering ? `${shown.length}명 / 전체 ${mentors.length}명` : `${mentors.length}명`}
        </span>
      </div>

      {taxonomy ? (
        <Filters taxonomy={taxonomy} filter={filter} onChange={setFilter} filtering={filtering} />
      ) : (
        <p className="text-sm text-amber-700">
          LetsOperation이 아직 직무·산업군 등 새 정보를 보내지 않아 필터를 쓸 수 없습니다. LetsOperation 배포 상태를 확인해
          주세요.
        </p>
      )}

      <section className="flex-1 rounded-lg border border-zinc-200 bg-white p-6">
        {shown.length === 0 ? (
          <p className="py-12 text-center text-sm text-zinc-500">
            {mentors.length === 0 ? "등록된 멘토가 없습니다." : "조건에 맞는 사람이 없습니다."}
            {filter.activity && " 참여 가능 활동은 값을 적은 멘토만 나옵니다."}
          </p>
        ) : (
          // 메인 영역은 flex 항목이라 표의 최소 너비만큼 함께 늘어난다. 너비를 0 으로 두고
          // min-w-full 로 부모만큼만 채워야 페이지가 아니라 이 안에서 스크롤된다.
          <div className="w-0 min-w-full overflow-x-auto">
          <table className="w-full min-w-[96rem] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                {HEADERS.map((h) => (
                  <th key={h} className="whitespace-nowrap py-2 pr-3 font-medium">
                    {h}
                  </th>
                ))}
                <th aria-label="상세" className="sticky right-0 bg-white py-2" />
              </tr>
            </thead>
            <tbody className="text-zinc-700">
              {shown.map((match) => (
                <MentorRow
                  key={match.mentor.mentorId}
                  match={match}
                  taxonomy={taxonomy}
                  onOpen={() => setOpened(match.mentor)}
                />
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>

      {opened && (
        <MentorDetail mentor={opened} taxonomy={taxonomy} onClose={() => setOpened(null)} />
      )}
    </div>
  );
}

/** 표 위 토글. 빈 글은 가리지 않고 모두 본다는 뜻이다. */
function KindTabs({
  kinds,
  value,
  onChange,
}: {
  kinds: MentorTaxonomy["kinds"];
  value: string;
  onChange: (kind: string) => void;
}) {
  return (
    <div role="group" aria-label="구분으로 거르기" className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5">
      {[{ value: "", label: "전체" }, ...kinds].map((k) => (
        <button
          key={k.value}
          type="button"
          aria-pressed={value === k.value}
          onClick={() => onChange(k.value)}
          className="rounded px-3 py-1 text-sm text-zinc-600 hover:bg-zinc-100 aria-pressed:bg-zinc-900 aria-pressed:text-white"
        >
          {k.label}
        </button>
      ))}
    </div>
  );
}

function Filters({
  taxonomy,
  filter,
  onChange,
  filtering,
}: {
  taxonomy: MentorTaxonomy;
  filter: MentorFilter;
  onChange: (next: MentorFilter) => void;
  filtering: boolean;
}) {
  const selects: { key: Exclude<keyof MentorFilter, "kind" | "job" | "activeOnly">; label: string; options: string[] }[] = [
    { key: "industry", label: "산업군", options: taxonomy.industries },
    { key: "companyType", label: "기업 유형", options: taxonomy.companyTypes },
    { key: "stage", label: "지원 전형", options: taxonomy.stages },
    { key: "level", label: "대상 경력", options: taxonomy.applicantLevels },
    { key: "program", label: "핵심 프로그램", options: taxonomy.programs },
    { key: "activity", label: "참여 가능 활동", options: taxonomy.activities },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="직무로 거르기"
        className={SELECT}
        value={filter.job}
        onChange={(e) => onChange({ ...filter, job: e.target.value })}
      >
        <option value="">모든 직무</option>
        {taxonomy.jobGroups.map((g) => (
          <optgroup key={g.category} label={g.category}>
            {g.jobs.map((job) => (
              <option key={job} value={job}>
                {job}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {selects.map(({ key, label, options }) => (
        <select
          key={key}
          aria-label={`${label} 조건으로 거르기`}
          className={SELECT}
          value={filter[key]}
          onChange={(e) => onChange({ ...filter, [key]: e.target.value })}
        >
          <option value="">모든 {label}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ))}
      <label className="flex items-center gap-2 px-1 text-sm text-zinc-700">
        <input
          type="checkbox"
          checked={filter.activeOnly}
          onChange={(e) => onChange({ ...filter, activeOnly: e.target.checked })}
          className="h-4 w-4 accent-zinc-900"
        />
        활성만
      </label>
      {filtering && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTER)}
          className="h-7 rounded-lg px-2.5 text-[0.8rem] font-medium text-zinc-500 hover:bg-zinc-100"
        >
          조건 지우기
        </button>
      )}
    </div>
  );
}

function MentorRow({
  match: { mentor: m, hits, fit },
  taxonomy,
  onOpen,
}: {
  match: MentorMatch;
  taxonomy: MentorTaxonomy | null;
  onOpen: () => void;
}) {
  const limits = mentorLimits(m);
  const hasJobs = m.expertJobs.length + m.availableJobs.length > 0;

  return (
    <tr className="group align-top [&:not(:last-child)]:border-b [&:not(:last-child)]:border-zinc-200">
      <td className="whitespace-nowrap py-3 pr-3">
        <span
          className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${
            m.active ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"
          }`}
        >
          {activeLabel(m.active)}
        </span>
      </td>
      <td className="whitespace-nowrap py-3 pr-3">
        <span
          className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${
            m.kind === "partner" ? "bg-zinc-100 text-zinc-600" : "bg-violet-50 text-violet-700"
          }`}
        >
          {kindLabel(m.kind, taxonomy)}
        </span>
      </td>
      <th scope="row" className="whitespace-nowrap py-3 pr-3 font-medium text-zinc-900">
        {m.url ? (
          <a href={m.url} target="_blank" rel="noreferrer" title={m.url} className="underline underline-offset-2">
            {m.realName}
          </a>
        ) : (
          m.realName
        )}
        {m.activityName && <p className="font-normal text-zinc-500">{m.activityName}</p>}
        {m.reviewNotes.length > 0 && (
          <button
            type="button"
            onClick={onOpen}
            className="mt-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700"
          >
            확인 필요 {m.reviewNotes.length}
          </button>
        )}
      </th>
      <td className="min-w-40 py-3 pr-3">
        {m.displayCompany || "-"}
        {m.company && <p className="text-xs text-zinc-500">내부용: {m.company}</p>}
      </td>
      <td className="min-w-72 space-y-1 break-words py-3 pr-3">
        <p className="whitespace-pre-wrap">{m.promoCopy || "-"}</p>
        {m.specialties.length > 0 && <p className="text-xs text-zinc-500">{m.specialties.join(" · ")}</p>}
        {m.consentDenied.length > 0 && (
          <p className="text-xs text-red-700">홍보 거절: {m.consentDenied.join(" · ")}</p>
        )}
        {m.promoCopy && !m.lastConfirmedOn && <p className="text-xs text-amber-700">멘토 본인 확인 전</p>}
        {hits.map((hit, i) => (
          <p key={i} className="text-xs">
            <span className="text-zinc-500">{hit.label}: </span>
            {hit.text}
          </p>
        ))}
      </td>
      <td className="min-w-96 py-3 pr-3">
        {m.strengths.length === 0 ? (
          "-"
        ) : (
          <ol className="list-decimal space-y-1 pl-4">
            {m.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        )}
        {m.reviewUrl && (
          <a
            href={m.reviewUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block text-xs text-zinc-500 underline underline-offset-2"
          >
            후기 보기
          </a>
        )}
      </td>
      <td className="w-44 min-w-44 space-y-1 py-3 pr-3">
        {fit && (
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium">{JOB_FIT_LABELS[fit]}</span>
        )}
        <p>{m.expertJobs.join(" · ") || (hasJobs ? "-" : m.jobRole || "-")}</p>
        {m.availableJobs.length > 0 && <p className="text-xs text-zinc-500">가능: {m.availableJobs.join(" · ")}</p>}
        {limits.length > 0 && <p className="text-xs text-red-700">어려움: {limits.join(" · ")}</p>}
      </td>
      <td className="min-w-36 py-3 pr-3">{mentorIndustries(m).join(" · ") || "-"}</td>
      <td className="min-w-44 py-3 pr-3">
        {m.supportedStages.join(" · ") || "-"}
        {m.applicantLevels.length > 0 && <p className="text-xs text-zinc-500">대상: {m.applicantLevels.join(" · ")}</p>}
      </td>
      <td className="min-w-44 py-3 pr-3">{m.programs.join(" · ") || "-"}</td>
      <td className="sticky right-0 whitespace-nowrap bg-white py-2 pl-3 text-right">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${m.realName} 상세 보기`}
          className="h-7 rounded-lg px-2.5 text-[0.8rem] font-medium text-zinc-700 hover:bg-zinc-100"
        >
          상세
        </button>
      </td>
    </tr>
  );
}
