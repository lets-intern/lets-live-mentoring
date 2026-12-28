"use client";

import { useState, useTransition } from "react";
import { refreshInstagramMetrics, type RefreshState } from "./actions";

/** Instagram 성과를 새로 받아 저장한다. mentorId 가 없으면 전체 콘텐츠. */
export function RefreshButton({ mentorId, lastFetchedLabel }: { mentorId: string | null; lastFetchedLabel: string | null }) {
  const [state, setState] = useState<RefreshState>({});
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-end gap-1 text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => setState(await refreshInstagramMetrics(mentorId)))}
        className="inline-flex shrink-0 items-center rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-60"
      >
        {pending ? "불러오는 중..." : "Instagram 성과 새로 불러오기"}
      </button>
      <p className="text-xs text-zinc-500">마지막 갱신: {lastFetchedLabel ?? "아직 없음"}</p>
      {state.error && (
        <p role="alert" className="max-w-sm text-xs text-red-600">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="text-xs text-emerald-700">
          {state.message}
        </p>
      )}
    </div>
  );
}
