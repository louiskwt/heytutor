import Link from "next/link";
import { Button } from "@/components/ui";

export default function PublishChooserPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-10">
      <h1 className="text-2xl font-semibold text-ink">刊登個案</h1>
      <p className="text-ink-muted">選擇你的身份。同一帳戶可同時刊登學生個案或導師檔案。</p>
      <div className="grid gap-3">
        <Link href="/publish/student"><Button className="w-full" type="button">我是學生／家長</Button></Link>
        <Link href="/publish/tutor"><Button className="w-full" variant="secondary" type="button">我是導師</Button></Link>
      </div>
    </div>
  );
}
