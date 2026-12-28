"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Icon } from "@/components/icons";
import type { MentorRow } from "./data";
import { CHANNEL_LABEL, count, dateDot, KindBadge } from "./shared";

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

type Props = {
  rows: MentorRow[];
  kinds: { value: string; label: string }[];
  conversionAvailable: boolean;
};

/** 콘텐츠가 있는 멘토를 최근 업로드 순으로 먼저, 나머지는 활동 중 → 이름 순 */
function compare(a: MentorRow, b: MentorRow) {
  if ((a.summary.total > 0) !== (b.summary.total > 0)) return a.summary.total > 0 ? -1 : 1;
  const byDate = (b.summary.latestOn ?? "").localeCompare(a.summary.latestOn ?? "");
  if (byDate !== 0) return byDate;
  if (a.active !== b.active) return a.active ? -1 : 1;
  return a.name.localeCompare(b.name, "ko");
}

export function MentorContentsTable({ rows, kinds, conversionAvailable }: Props) {
  const [kind, setKind] = useState("");
  const [onlyWithContents, setOnlyWithContents] = useState(false);
  const [query, setQuery] = useState("");
  const terms = useDeferredValue(query).trim().toLowerCase().split(/\s+/).filter(Boolean);

  const visible = rows
    .filter((r) => !kind || r.kind === kind)
    .filter((r) => !onlyWithContents || r.summary.total > 0)
    .filter((r) => {
      const text = `${r.name}\n${r.detail}`.toLowerCase();
      return terms.every((t) => text.includes(t));
    })
    .sort(compare);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {kinds.length > 0 && (
          <div role="group" aria-label="구분으로 거르기" className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
            {[{ value: "", label: "전체" }, ...kinds].map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={kind === k.value}
                onClick={() => setKind(k.value)}
                className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 aria-pressed:bg-zinc-900 aria-pressed:text-white"
              >
                {k.label}
              </button>
            ))}
          </div>
        )}
        <div className="relative w-full max-w-xs">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름, 기업, 직무로 찾기"
            aria-label="멘토 찾기"
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-zinc-400"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={onlyWithContents}
            onChange={(e) => setOnlyWithContents(e.target.checked)}
            className="h-4 w-4 accent-zinc-900"
          />
          콘텐츠 있는 멘토만
        </label>
        <span className="ml-auto text-sm text-zinc-500">{visible.length}명</span>
      </div>

      <div className="w-0 min-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
            <tr>
              {["멘토", "콘텐츠", "채널", "최근 업로드", "조회수", "반응", "UTM 결제"].map((h, i) => (
                <th key={h} className={`whitespace-nowrap px-4 py-3 font-medium ${i >= 4 ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
              <th aria-label="상세" className="sticky right-0 bg-zinc-50 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-zinc-700">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-sm text-zinc-500">
                  조건에 맞는 멘토가 없습니다.
                </td>
              </tr>
            ) : (
              visible.map((r) => {
                const s = r.summary;
                const empty = s.total === 0;
                return (
                  <tr key={r.mentorId} className="group hover:bg-zinc-50">
                    <th scope="row" className="min-w-56 px-4 py-3 font-normal">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/marketing/mentor-contents/${encodeURIComponent(r.mentorId)}`}
                          className={`font-medium underline-offset-2 hover:underline ${r.active || r.missing ? "text-zinc-900" : "text-zinc-500"}`}
                        >
                          {r.name}
                        </Link>
                        <KindBadge label={r.kindLabel} />
                        {!r.active && !r.missing && <span className="text-xs text-zinc-400">비활성</span>}
                      </div>
                      {r.detail && <p className="mt-0.5 truncate text-xs text-zinc-500">{r.detail}</p>}
                    </th>
                    <td className="whitespace-nowrap px-4 py-3">
                      {empty ? (
                        <span className="text-zinc-400">없음</span>
                      ) : (
                        <>
                          <span className="font-medium text-zinc-900">{s.total}건</span>
                          <span className="ml-1.5 text-xs text-zinc-500">
                            렛츠커리어 {s.letscareer} · 협업 {s.collab}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      {empty ? "-" : s.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(", ")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{dateDot(s.latestOn)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{count(s.metrics.views)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{count(s.engagement)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {!conversionAvailable || !s.conversion || empty ? (
                        "-"
                      ) : (
                        <>
                          {s.conversion.count}건
                          {s.conversion.count > 0 && (
                            <span className="ml-1.5 text-xs text-zinc-500">{won(s.conversion.amount)}</span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="sticky right-0 whitespace-nowrap bg-white px-4 py-2 group-hover:bg-zinc-50">
                      <Link
                        href={`/marketing/mentor-contents/${encodeURIComponent(r.mentorId)}`}
                        aria-label={`${r.name} 콘텐츠 상세 보기`}
                        className="inline-block rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                      >
                        상세
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
