"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import type { Conversion, MentorContent } from "@/lib/mentor-contents";
import { deleteContent, saveContent, type ContentFormState } from "../actions";
import { CATEGORY_LABEL, CategoryBadge, CHANNEL_LABEL, count, dateDot } from "../shared";

export type ContentRow = MentorContent & { engagement: number | null; conversion: Conversion | null };

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

const fetchedLabel = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));

type Props = { mentorId: string; mentorName: string; contents: ContentRow[] };

/** 콘텐츠 목록과 추가·수정 폼. editing 이 "new" 면 새 콘텐츠, id 면 그 콘텐츠를 고친다. */
export function ContentManager({ mentorId, mentorName, contents }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>();
  const target = editing && editing !== "new" ? contents.find((c) => c.id === editing) : undefined;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-zinc-900">콘텐츠 {contents.length}건</h2>
        {editing === null && (
          <button
            type="button"
            onClick={() => {
              setNotice(undefined);
              setEditing("new");
            }}
            className="inline-flex items-center rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            콘텐츠 추가
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {notice}
        </p>
      )}

      {editing !== null && (
        <ContentForm
          // 다른 콘텐츠를 고르면 폼을 새로 그린다.
          key={editing}
          mentorId={mentorId}
          mentorName={mentorName}
          content={target}
          onDone={(message) => {
            setNotice(message);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      {contents.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-500">
          아직 등록한 콘텐츠가 없습니다.
        </p>
      ) : (
        <ContentTable
          contents={contents}
          editingId={editing}
          onEdit={(id) => {
            setNotice(undefined);
            setEditing(id);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </section>
  );
}

function ContentTable({
  contents,
  editingId,
  onEdit,
}: {
  contents: ContentRow[];
  editingId: string | null;
  onEdit: (id: string) => void;
}) {
  const headers = ["구분", "채널", "콘텐츠", "업로드일", "조회", "도달", "좋아요", "댓글", "저장", "공유", "UTM 결제", ""];
  return (
    <div className="w-0 min-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="w-full min-w-[72rem] text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className={`whitespace-nowrap px-3 py-3 font-medium ${i >= 4 && i <= 10 ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 text-zinc-700">
          {contents.map((c) => {
            const m = c.metrics;
            const isInstagram = c.channel === "instagram";
            return (
              <tr key={c.id} className={`align-top ${editingId === c.id ? "bg-zinc-50" : "hover:bg-zinc-50"}`}>
                <td className="whitespace-nowrap px-3 py-3">
                  <CategoryBadge category={c.category} />
                </td>
                <td className="whitespace-nowrap px-3 py-3">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                <th scope="row" className="min-w-64 max-w-md px-3 py-3 font-normal">
                  {c.url ? (
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-zinc-900 underline-offset-2 hover:underline"
                    >
                      {c.title}
                    </a>
                  ) : (
                    <span className="font-medium text-zinc-900">{c.title}</span>
                  )}
                  {c.utmCampaign && <p className="mt-0.5 text-xs text-zinc-500">UTM 캠페인: {c.utmCampaign}</p>}
                  {c.memo && <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{c.memo}</p>}
                  {isInstagram && m.error && <p className="mt-1 text-xs text-red-600">성과 갱신 실패: {m.error}</p>}
                  {isInstagram && m.fetchedAt && (
                    <p className="mt-0.5 text-xs text-zinc-400">성과 {fetchedLabel(m.fetchedAt)} 기준</p>
                  )}
                </th>
                <td className="whitespace-nowrap px-3 py-3">{dateDot(c.publishedOn)}</td>
                {([m.views, m.reach, m.likes, m.comments, m.saves, m.shares] as const).map((v, i) => (
                  <td key={i} className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    {count(v)}
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                  {!c.utmCampaign || !c.conversion ? (
                    "-"
                  ) : (
                    <>
                      {c.conversion.count}건
                      {c.conversion.count > 0 && (
                        <p className="text-xs text-zinc-500">{won(c.conversion.amount)}</p>
                      )}
                    </>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onEdit(c.id)}
                    className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    수정
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ContentForm({
  mentorId,
  mentorName,
  content,
  onDone,
  onCancel,
}: {
  mentorId: string;
  mentorName: string;
  content?: ContentRow;
  onDone: (notice?: string) => void;
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState<ContentFormState, FormData>(saveContent, {});
  const [channel, setChannel] = useState<string>(content?.channel ?? "instagram");

  useEffect(() => {
    if (state.savedAt) onDone(state.notice);
    // onDone 은 부모가 매번 새로 만드는 함수라 저장 시점에만 반응한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.savedAt]);

  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5">
      <h3 className="text-base font-semibold text-zinc-900">{content ? "콘텐츠 수정" : "콘텐츠 추가"}</h3>
      {content && <input type="hidden" name="id" value={content.id} />}
      <input type="hidden" name="mentorId" value={mentorId} />
      <input type="hidden" name="mentorName" value={mentorName} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="구분" required>
          <div className="flex gap-4 pt-1.5">
            {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-1.5 text-sm text-zinc-700">
                <input
                  type="radio"
                  name="category"
                  value={value}
                  defaultChecked={(content?.category ?? "letscareer") === value}
                  className="h-4 w-4 accent-zinc-900"
                />
                {label} 콘텐츠
              </label>
            ))}
          </div>
        </Field>
        <Field label="업로드 채널" htmlFor="channel" required>
          <select
            id="channel"
            name="channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className={inputClass}
          >
            {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="제목" htmlFor="title" required>
        <input
          id="title"
          name="title"
          required
          maxLength={200}
          defaultValue={content?.title}
          placeholder="예) 현직 PM이 알려주는 서류 합격 포트폴리오"
          className={inputClass}
        />
      </Field>

      <Field
        label="링크"
        htmlFor="url"
        hint={
          channel === "instagram"
            ? "렛츠커리어 계정 게시물 링크(instagram.com/p/… 또는 /reel/…)를 넣으면 성과를 자동으로 불러옵니다."
            : undefined
        }
      >
        <input
          id="url"
          name="url"
          type="url"
          defaultValue={content?.url ?? ""}
          placeholder="https://"
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="업로드일" htmlFor="publishedOn">
          <input
            id="publishedOn"
            name="publishedOn"
            type="date"
            defaultValue={content?.publishedOn ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="UTM 캠페인" htmlFor="utmCampaign" hint="링크에 단 utm_campaign 값. 이 캠페인으로 들어온 결제를 성과로 셉니다.">
          <input
            id="utmCampaign"
            name="utmCampaign"
            maxLength={200}
            defaultValue={content?.utmCampaign ?? ""}
            placeholder="예) mentor_kim_2612"
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="메모" htmlFor="memo">
        <textarea
          id="memo"
          name="memo"
          rows={2}
          maxLength={2000}
          defaultValue={content?.memo ?? ""}
          placeholder="협업 조건, 성과 해석 등"
          className={inputClass}
        />
      </Field>

      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60"
        >
          {pending ? "저장 중..." : "저장"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100">
          취소
        </button>
        {content && <DeleteButton id={content.id} mentorId={mentorId} onDeleted={() => onDone()} />}
      </div>
    </form>
  );
}

function DeleteButton({ id, mentorId, onDeleted }: { id: string; mentorId: string; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="ml-auto rounded-lg px-4 py-2 text-sm text-red-600 hover:bg-red-50"
      >
        삭제
      </button>
    );
  }

  return (
    <div className="ml-auto flex items-center gap-2 text-sm">
      {error && <span className="text-red-600">{error}</span>}
      <span className="text-zinc-600">정말 삭제할까요?</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await deleteContent(id, mentorId);
            if (result.error) setError(result.error);
            else onDeleted();
          })
        }
        className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 disabled:opacity-60"
      >
        {pending ? "삭제 중..." : "삭제"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-1.5 text-zinc-700 hover:bg-zinc-100">
        취소
      </button>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-zinc-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
