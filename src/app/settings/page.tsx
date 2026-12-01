import Link from "next/link";
import { ComingSoon, PageHeader } from "@/components/ui";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="설정" description="AI 연결 상태, 데이터 내보내기와 가져오기, 샘플 기록을 관리해요." />
      <ComingSoon>
        <span>
          설정 기능은 8단계에서 만들어져요.
          <br />
          <Link href="/design" className="mt-2 inline-block text-navy underline underline-offset-4">
            공통 디자인 요소 미리보기
          </Link>
        </span>
      </ComingSoon>
    </>
  );
}
