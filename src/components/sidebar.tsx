"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";
import { BRAND_NAME, LogoMark } from "./logo";

type NavChild = { href: string; label: string };
type NavItem =
  | { type: "link"; href: string; label: string; icon: IconName }
  | { type: "group"; label: string; icon: IconName; children: NavChild[] };

const NAV: NavItem[] = [
  {
    type: "group",
    label: "대시보드",
    icon: "dashboard",
    children: [
      { href: "/dashboard/supply", label: "공급 관리" },
      { href: "/dashboard/demand", label: "수요 관리" },
      { href: "/dashboard/conversion", label: "전환 관리" },
      { href: "/dashboard/quality", label: "품질 관리" },
    ],
  },
  {
    type: "group",
    label: "멘토링 운영",
    icon: "calendar",
    children: [
      { href: "/sessions", label: "멘토링 세션" },
      { href: "/slots", label: "슬롯 오픈" },
    ],
  },
  {
    type: "group",
    label: "마케팅 집행",
    icon: "megaphone",
    children: [
      { href: "/marketing/mentor-contents", label: "멘토별 콘텐츠 관리" },
      { href: "/marketing/matching", label: "공고&멘토 매칭" },
      { href: "/marketing/promotions", label: "프로모션 관리" },
      { href: "/marketing/utm", label: "UTM 관리" },
    ],
  },
  {
    type: "group",
    label: "멘토 관리",
    icon: "users",
    children: [{ href: "/mentors", label: "멘토 DB" }],
  },
  { type: "link", href: "/settings", label: "설정", icon: "settings" },
];

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

type Props = {
  collapsed: boolean; // 데스크톱: 아이콘만 보이는 축소 상태
  mobileOpen: boolean; // 모바일: 드로어 열림 상태
  onNavigate: () => void;
  logoutAction: () => Promise<void>;
};

export default function Sidebar({ collapsed, mobileOpen, onNavigate, logoutAction }: Props) {
  const pathname = usePathname();
  // 축소 시(데스크톱) 숨길 요소
  const hideWhenCollapsed = collapsed ? "md:hidden" : "";
  // 치수는 LetsOperation 사이드바와 같다: 메뉴 줄 32px, 하위 메뉴 줄 28px, 줄 사이 간격 없음.
  const rowBase = `flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm ${
    collapsed ? "md:justify-center md:px-0" : ""
  }`;

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-200 bg-zinc-50 transition-all duration-200
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
        md:sticky md:top-0 md:h-screen md:translate-x-0 ${collapsed ? "md:w-16" : "md:w-64"}`}
    >
      {/* 로고 */}
      <div className={`flex h-12 shrink-0 items-center gap-2 px-4 ${collapsed ? "md:justify-center md:px-0" : ""}`}>
        <Logo />
        <span className={`truncate text-sm font-semibold tracking-tight text-zinc-900 ${hideWhenCollapsed}`}>
          {BRAND_NAME}
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto p-2">
        <p className={`flex h-8 items-center px-2 text-xs font-medium text-zinc-900/70 ${hideWhenCollapsed}`}>운영</p>
        <ul>
          {NAV.map((item) => {
            if (item.type === "link") {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={`${rowBase} ${
                      active ? "bg-zinc-100 font-medium text-zinc-900" : "text-zinc-900 hover:bg-zinc-100"
                    }`}
                  >
                    <Icon name={item.icon} className="h-4 w-4" />
                    <span className={hideWhenCollapsed}>{item.label}</span>
                  </Link>
                </li>
              );
            }

            const groupActive = item.children.some((c) => isActive(pathname, c.href));
            return (
              <li key={item.label}>
                {/* 그룹 헤더: 펼친 상태에서는 라벨, 축소 상태에서는 첫 하위 메뉴로 이동하는 아이콘 */}
                <Link
                  href={item.children[0].href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={`${rowBase} text-zinc-900 hover:bg-zinc-100 ${
                    collapsed && groupActive ? "md:bg-zinc-100 md:text-zinc-900" : ""
                  }`}
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  <span className={hideWhenCollapsed}>{item.label}</span>
                </Link>
                <ul className={`mx-3.5 flex translate-x-px flex-col gap-1 border-l border-zinc-200 px-2.5 py-0.5 ${hideWhenCollapsed}`}>
                  {item.children.map((child) => {
                    const active = isActive(pathname, child.href);
                    return (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          onClick={onNavigate}
                          className={`flex h-7 -translate-x-px items-center rounded-md px-2 text-sm text-zinc-900 ${
                            active ? "bg-zinc-100" : "hover:bg-zinc-100"
                          }`}
                        >
                          {child.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* 하단 고정: 로그아웃 */}
      <div className="shrink-0 p-2">
        <form action={logoutAction}>
          <button
            type="submit"
            title={collapsed ? "로그아웃" : undefined}
            className={`${rowBase} text-zinc-900 hover:bg-zinc-100`}
          >
            <Icon name="logout" className="h-4 w-4" />
            <span className={hideWhenCollapsed}>로그아웃</span>
          </button>
        </form>
      </div>
    </aside>
  );
}

function Logo() {
  return (
    <LogoMark className="h-6 w-6 shrink-0" />
  );
}
