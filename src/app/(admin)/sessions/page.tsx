import type { Metadata } from "next";
import { PageHeader, UnderConstruction } from "@/components/ui";

export const metadata: Metadata = { title: "멘토링 세션" };

export default function SessionsPage() {
  return (
    <>
      <PageHeader title="멘토링 세션" description="예약된 세션과 진행 이력을 관리합니다." />
      <UnderConstruction />
    </>
  );
}
