"use client";

import { useLayoutEffect, useRef } from "react";
import type { Mentor, MentorTaxonomy } from "@/lib/lets-operation";
import {
  formatCareer,
  formatDocumentPass,
  kindLabel,
  mentorIndustries,
  mentorLimits,
  passOwnerLabel,
  snsLabel,
} from "@/lib/mentor-filter";

const joined = (items: (string | null)[]) => items.filter(Boolean).join(" · ");

/** 멘토 한 명의 모든 정보. 밖에 써도 되는 것과 내부에서만 볼 것을 갈라 보여준다. */
export function MentorDetail({
  mentor: m,
  taxonomy,
  onClose,
}: {
  mentor: Mentor;
  taxonomy: MentorTaxonomy | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  // 닫힐 때 눌렀던 버튼으로 포커스가 돌아가려면 DOM 에서 빠지기 전에 close() 해야 한다.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const unasked = (taxonomy?.consentItems ?? []).filter((i) => !m.consentAllowed.includes(i) && !m.consentDenied.includes(i));
  const hasJobs = m.expertJobs.length + m.availableJobs.length > 0;

  return (
    <dialog
      ref={ref}
      aria-labelledby="mentor-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // 내용은 안쪽 div 가 다 채우므로, dialog 자신이 눌리면 바깥(backdrop)을 누른 것이다.
      // 글을 끌어 고르다 바깥에서 놓은 경우는 닫지 않도록 누르기 시작한 곳도 본다.
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => pressedBackdrop.current && e.target === e.currentTarget && onClose()}
      className="ml-auto h-dvh max-h-none w-full max-w-2xl bg-white text-sm text-zinc-700 backdrop:bg-zinc-900/30"
    >
      <div className="flex min-h-full flex-col">
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-zinc-200 bg-white p-4">
          <div>
            <h2 id="mentor-detail-title" className="text-base font-medium text-zinc-900">
              {joined([m.realName, m.activityName])}
              <span className="ml-2 align-middle rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600">
                {kindLabel(m.kind, taxonomy)}
              </span>
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              본명·재직 기업·이력은 내부용입니다. 밖에는 공개용 기업명과 추천 문구만 사용하세요.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 shrink-0 rounded-lg border border-zinc-200 px-2.5 text-[0.8rem] font-medium hover:bg-zinc-100"
          >
            닫기
          </button>
        </div>

        <div className="flex flex-col gap-6 p-4">
          {m.reviewNotes.length > 0 && (
            <section className="space-y-1.5 rounded-lg bg-amber-50 p-3">
              <h3 className="text-sm font-medium text-amber-800">확인 필요 {m.reviewNotes.length}건</h3>
              <ul className="list-disc space-y-1 pl-4">
                {m.reviewNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>
          )}

          <Section title="홍보에 쓰는 정보">
            <Item label="추천 문구">{m.promoCopy}</Item>
            <Item label="공개용 기업명">{m.displayCompany}</Item>
            <Item label="특화 배경">{joined(m.specialties)}</Item>
            <Item label="활용 콘텐츠">
              {m.contents.length > 0 &&
                m.contents.map((c, i) => {
                  const text = joined([c.title, c.kind, c.date]);
                  return <p key={i}>{c.url ? <ExternalLink href={c.url}>{text}</ExternalLink> : text}</p>;
                })}
            </Item>
            <Item label="홍보 동의">
              {m.consentAllowed.length + m.consentDenied.length + unasked.length > 0 && (
                <>
                  {m.consentAllowed.length > 0 && <p>동의: {joined(m.consentAllowed)}</p>}
                  {m.consentDenied.length > 0 && <p className="text-red-700">거절: {joined(m.consentDenied)}</p>}
                  {unasked.length > 0 && <p className="text-zinc-500">미확인: {joined(unasked)}</p>}
                </>
              )}
            </Item>
            <Item label="공개 범위">{m.disclosureNote}</Item>
            <Item label="멘토 본인 확인">{m.lastConfirmedOn ?? "확인 전"}</Item>
          </Section>

          <Section title={m.reviews.length > 0 ? `후기 ${m.reviews.length}건` : "후기"}>
            <Item label="핵심 장점">
              {m.strengths.length > 0 &&
                m.strengths.map((s, i) => (
                  <p key={i}>
                    {i + 1}. {s}
                  </p>
                ))}
            </Item>
            <Item label="후기 관리 페이지">
              {m.reviewUrl && <ExternalLink href={m.reviewUrl}>{m.reviewUrl}</ExternalLink>}
            </Item>
            <Item label="후기 기록">
              {m.reviews.length > 0 &&
                m.reviews.map((r, i) => (
                  <div key={i}>
                    {r.content}
                    <p className="text-xs text-zinc-500">{joined([r.source, r.date])}</p>
                  </div>
                ))}
            </Item>
          </Section>

          <Section title="멘토링 범위">
            <Item label="참여 가능 활동">{joined(m.activities)}</Item>
            <Item label="전문 직무">{joined(m.expertJobs)}</Item>
            <Item label="가능 직무">{joined(m.availableJobs)}</Item>
            {!hasJobs && <Item label="이전 희망 직무">{m.desiredJobRoles}</Item>}
            <Item label="산업군">{joined(mentorIndustries(m))}</Item>
            <Item label="지원 전형">{joined(m.supportedStages)}</Item>
            <Item label="대상 경력">{joined(m.applicantLevels) || "미지정"}</Item>
            <Item label="핵심 프로그램">{joined(m.programs)}</Item>
            <Item label="어려운 분야">{joined([...mentorLimits(m), m.limitNote])}</Item>
          </Section>

          <Section title="이력 (내부용)">
            <Item label="현재 재직 기업">{m.company}</Item>
            <Item label="직무">{m.jobRole}</Item>
            <Item label="재직 이력">
              {m.careers.length > 0 &&
                m.careers.map((c, i) => (
                  <div key={i}>
                    {formatCareer(c) || "-"}
                    <p className="text-xs text-zinc-500">
                      {joined([
                        c.displayCompany && `공개명 ${c.displayCompany}`,
                        c.companyGroup,
                        c.companyType,
                        ...c.industries,
                      ])}
                    </p>
                  </div>
                ))}
            </Item>
            <Item label="합격 이력 (본인)">
              {m.documentPasses.length > 0 && m.documentPasses.map((p, i) => <p key={i}>{formatDocumentPass(p)}</p>)}
            </Item>
            {(["mentee", "unknown"] as const).map((owner) => {
              const passes = m.otherDocumentPasses.filter((p) => p.owner === owner);
              return (
                passes.length > 0 && (
                  <Item key={owner} label={`합격 이력 (${passOwnerLabel(owner)})`}>
                    {passes.map((p, i) => (
                      <p key={i}>{formatDocumentPass(p)}</p>
                    ))}
                  </Item>
                )
              );
            })}
          </Section>

          <Section title="기타">
            <Item label="상세페이지">{m.url && <ExternalLink href={m.url}>{m.url}</ExternalLink>}</Item>
            <Item label="SNS">
              {m.snsLinks.length > 0 &&
                m.snsLinks.map((link) => (
                  <p key={link}>
                    <ExternalLink href={link}>{snsLabel(link)}</ExternalLink>
                  </p>
                ))}
            </Item>
            <Item label="비고">{m.note}</Item>
          </Section>
        </div>
      </div>
    </dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="border-b border-zinc-200 pb-1.5 font-medium text-zinc-900">{title}</h3>
      <dl className="mt-2 space-y-2">{children}</dl>
    </section>
  );
}

/** 비어 있으면 `-` */
function Item({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="min-w-0 space-y-1 whitespace-pre-wrap break-words">{children || "-"}</dd>
    </div>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2">
      {children}
    </a>
  );
}
