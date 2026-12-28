import type { Metadata } from "next";
import { PageHeader, UnderConstruction } from "@/components/ui";

export const metadata: Metadata = { title: "UTM 관리" };

export default function UtmPage() {
  return (
    <>
      <PageHeader title="UTM 관리" description="마케팅 집행에 쓰는 UTM 링크를 관리합니다." />
      <UnderConstruction />
    </>
  );
}
