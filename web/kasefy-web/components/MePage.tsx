"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { caseNumber } from "@/lib/format";
import { photoUrl, rpcErrorMessage, toCaseRecord, toContact, type ProfileRow } from "@/lib/mappers";
import { contactSchema } from "@/lib/schemas";
import { useSession } from "@/lib/session";
import type { CaseRecord, ContactInfo } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
import { CaseCardContent } from "./CaseCardContent";
import { Button, Chip, FieldLabel, TextInput } from "./ui";

type BookmarkItem = {
  number: string;
  available: boolean;
};

export function MePage() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [ownCases, setOwnCases] = useState<CaseRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [preview, setPreview] = useState<"card" | "page">("card");
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState(false);
  const [wechat, setWechat] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.push("/login?return=/me");
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase.rpc("get_my_profile"),
      supabase.rpc("list_my_cases"),
      supabase.rpc("list_my_bookmarks"),
    ]).then(([profileResult, casesResult, bookmarksResult]) => {
      const row = profileResult.data as ProfileRow | null;
      setProfile(row);
      const contact = toContact(row);
      setPhone(contact?.phone ?? "");
      setWhatsapp(contact?.phoneIsWhatsapp ?? false);
      setWechat(contact?.wechat ?? "");
      setOwnCases(((casesResult.data as Record<string, unknown>[]) ?? []).map(toCaseRecord));
      setBookmarks((bookmarksResult.data as BookmarkItem[]) ?? []);
    });
  }, [loading, router, user]);

  if (loading || !user) {
    return <p className="px-4 py-8 text-sm text-ink-muted">請先登入…</p>;
  }

  const contact = toContact(profile);
  const primary = ownCases[0];

  async function saveContact() {
    const parsed = contactSchema.safeParse({
      phone,
      phoneIsWhatsapp: whatsapp,
      wechat: wechat || undefined,
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "輸入無效。");
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase.rpc("update_my_contact", {
      p_phone: parsed.data.phone,
      p_phone_is_whatsapp: parsed.data.phoneIsWhatsapp,
      p_wechat: parsed.data.wechat ?? null,
    });
    if (error) {
      setMessage(rpcErrorMessage(error));
      return;
    }
    setProfile(data as ProfileRow);
    setEditing(false);
    setMessage(null);
  }

  async function uploadPhoto(file: File) {
    if (!user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setMessage("請上載 2 MB 以內的 JPEG、PNG 或 WebP 相片。");
      return;
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/tutor.${ext}`;
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
      upsert: true,
      contentType: file.type,
    });
    if (uploadError) {
      setMessage(uploadError.message);
      return;
    }
    const { data, error } = await supabase.rpc("set_my_tutor_photo", { p_path: path });
    if (error) {
      setMessage(rpcErrorMessage(error));
      return;
    }
    setProfile(data as ProfileRow);
    setMessage(null);
  }

  async function hideCase(number: string) {
    const supabase = createClient();
    const { error } = await supabase.rpc("hide_case", { p_number: number });
    if (error) setMessage(rpcErrorMessage(error));
    else router.refresh();
    const { data } = await supabase.rpc("list_my_cases");
    setOwnCases(((data as Record<string, unknown>[]) ?? []).map(toCaseRecord));
  }

  async function closeCase(number: string) {
    if (!window.confirm("確定要關閉這個個案？關閉後將不能再次公開。")) return;
    const supabase = createClient();
    const { error } = await supabase.rpc("close_case", { p_number: number });
    if (error) setMessage(rpcErrorMessage(error));
    const { data } = await supabase.rpc("list_my_cases");
    setOwnCases(((data as Record<string, unknown>[]) ?? []).map(toCaseRecord));
  }

  async function removeBookmark(number: string) {
    const supabase = createClient();
    await supabase.rpc("remove_bookmark", { p_number: number });
    setBookmarks((prev) => prev.filter((item) => item.number !== number));
  }

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 md:grid md:grid-cols-2 md:gap-8">
      <div className="space-y-6">
        <section>
          <h1 className="text-2xl font-semibold text-ink">我的</h1>
          <p className="text-sm text-ink-muted">{user.email}</p>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">聯絡方式</h2>
            <Button type="button" variant="secondary" onClick={() => setEditing((v) => !v)}>
              {editing ? "取消" : "修改"}
            </Button>
          </div>
          <p className="text-sm text-ink-muted">配對成功後才會向對方顯示。</p>
          {editing ? (
            <div className="space-y-3">
              <FieldLabel htmlFor="phone">電話號碼</FieldLabel>
              <TextInput id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <div className="flex gap-2">
                <Button type="button" variant={whatsapp ? "primary" : "secondary"} onClick={() => setWhatsapp(true)}>
                  可用 WhatsApp
                </Button>
                <Button type="button" variant={!whatsapp ? "primary" : "secondary"} onClick={() => setWhatsapp(false)}>
                  不使用
                </Button>
              </div>
              <FieldLabel htmlFor="wechat" optional>
                微信
              </FieldLabel>
              <TextInput id="wechat" value={wechat} onChange={(e) => setWechat(e.target.value)} />
              <Button type="button" onClick={saveContact}>
                儲存
              </Button>
            </div>
          ) : contact ? (
            <ContactLine contact={contact} />
          ) : (
            <p className="text-sm text-ink-muted">尚未填寫</p>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <h2 className="font-semibold">導師相片</h2>
          {profile?.tutor_photo_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl(profile.tutor_photo_path)} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <p className="text-sm text-ink-muted">尚未上載</p>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadPhoto(file);
            }}
          />
        </section>

        {message && <p className="text-sm text-danger">{message}</p>}

        <section className="space-y-3">
          <h2 className="font-semibold">收藏</h2>
          {bookmarks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-6 text-sm text-ink-muted">
              尚未收藏個案。在個案頁或名單按「收藏」，之後可以在這裡找回。
            </p>
          ) : (
            bookmarks.map((item) => (
              <div key={item.number} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-sm font-medium">{item.number}</p>
                {item.available ? (
                  <Link href={`/cases/${item.number}`} className="mt-1 inline-block text-sm text-blue underline-offset-4 hover:underline">
                    查看詳情
                  </Link>
                ) : (
                  <p className="mt-1 text-sm text-ink-muted">這個個案已不能公開瀏覽。</p>
                )}
                <div className="mt-2">
                  <Button type="button" variant="secondary" onClick={() => removeBookmark(item.number)}>
                    取消收藏
                  </Button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">我的個案</h2>
          {ownCases.map((c) => (
            <div key={c.id} className="rounded-xl border border-border bg-surface p-3">
              <p className="text-sm font-medium">
                {caseNumber(c.id, c.kind)} · {c.status}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link href={`/me/cases/${caseNumber(c.id, c.kind)}/edit`}>
                  <Button type="button" variant="secondary">修改</Button>
                </Link>
                {c.status === "open" && (
                  <Button type="button" variant="secondary" onClick={() => hideCase(caseNumber(c.id, c.kind))}>
                    暫時隱藏
                  </Button>
                )}
                {c.status === "hidden" && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={async () => {
                      const supabase = createClient();
                      await supabase.rpc("restore_case", { p_number: caseNumber(c.id, c.kind) });
                      const { data } = await supabase.rpc("list_my_cases");
                      setOwnCases(((data as Record<string, unknown>[]) ?? []).map(toCaseRecord));
                    }}
                  >
                    重新公開
                  </Button>
                )}
                {c.status !== "closed" && c.status !== "matched" && (
                  <Button type="button" variant="danger" onClick={() => closeCase(caseNumber(c.id, c.kind))}>
                    關閉
                  </Button>
                )}
              </div>
            </div>
          ))}
        </section>

        <Button type="button" variant="secondary" onClick={logout}>登出</Button>
      </div>

      <aside className="space-y-3">
        <div className="flex gap-2">
          <Chip active={preview === "card"} onClick={() => setPreview("card")}>卡片</Chip>
          <Chip active={preview === "page"} onClick={() => setPreview("page")}>個案頁</Chip>
        </div>
        {primary && preview === "card" && (
          <div className="rounded-xl border border-border bg-surface">
            <CaseCardContent caseRecord={primary} />
          </div>
        )}
        {primary && preview === "page" && (
          <p className="text-sm text-ink-muted">
            <Link href={`/cases/${caseNumber(primary.id, primary.kind)}`} className="underline">
              開啟個案頁預覽
            </Link>
          </p>
        )}
      </aside>
    </div>
  );
}

function ContactLine({ contact }: { contact: ContactInfo }) {
  return (
    <p className="text-sm">
      電話：{contact.phone}
      {contact.phoneIsWhatsapp ? "（WhatsApp）" : ""}
      {contact.wechat ? ` · 微信：${contact.wechat}` : ""}
    </p>
  );
}
