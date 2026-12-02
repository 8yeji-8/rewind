"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, FolderPlus, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { Button, Dialog } from "@/components/ui";
import { inputClass } from "@/components/record/Field";
import { createFolder, db, deleteFolder, deleteImage, saveImage } from "@/lib/db";
import { resizeImage } from "@/lib/image";
import { useImageUrl } from "@/lib/useImageUrl";
import type { Folder, RewindRecord } from "@/lib/types";
import { CoverGrid } from "./CoverGrid";
import { RecordCover } from "./RecordCover";

/** 폴더 표지: 따로 올린 이미지 → 고른 기록 표지 → 안에 든 첫 기록 표지 → 빈 칸 */
function FolderCover({ folder, records }: { folder: Folder; records: RewindRecord[] }) {
  const uploaded = useImageUrl(folder.coverImageId);
  const inside = records.filter((r) => r.folderIds.includes(folder.id));
  const chosen = inside.find((r) => r.id === folder.coverRecordId) ?? inside[0];
  if (uploaded) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={uploaded} alt="" className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover" />;
  }
  if (chosen) return <RecordCover record={chosen} showDraft={false} />;
  return <div className="aspect-[3/4] w-full rounded-[4px] border-2 border-dashed border-line" />;
}

/** 서류 폴더 모양 타일 */
function FolderTile({ folder, records }: { folder: Folder; records: RewindRecord[] }) {
  const count = records.filter((r) => r.folderIds.includes(folder.id)).length;
  return (
    <Link href={`/archive?view=folder&folder=${folder.id}`} className="group block">
      <div className="ml-3 h-4 w-20 rounded-t-[6px] border border-b-0 border-line bg-[#E9E2D2]" />
      <div className="rounded-[4px] rounded-tl-none border border-line bg-[#E9E2D2] p-3 shadow-paper transition-transform group-hover:-translate-y-1">
        <div className="mx-auto w-3/4">
          <FolderCover folder={folder} records={records} />
        </div>
      </div>
      <p className="mt-2.5 truncate text-[15px] font-semibold group-hover:text-navy">{folder.name}</p>
      <p className="text-xs text-ink-soft">기록 {count}개</p>
    </Link>
  );
}

function NameDialog({ open, title, initial, onClose, onSubmit }: { open: boolean; title: string; initial: string; onClose: () => void; onSubmit: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const submit = () => {
    if (name.trim()) onSubmit(name.trim());
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button onClick={submit} disabled={!name.trim()}>
            저장
          </Button>
        </>
      }
    >
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && submit()}
        placeholder="폴더 이름"
        className={inputClass}
      />
    </Dialog>
  );
}

/** 내 폴더: 폴더 목록 → 폴더 안 그리드 */
export function FolderView({ records, allRecords, folderId }: { records: RewindRecord[]; allRecords: RewindRecord[]; folderId?: string }) {
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const [dialog, setDialog] = useState<"new" | "rename" | "cover" | "delete" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  if (!folders) return null;
  const folder = folderId ? folders.find((f) => f.id === folderId) : undefined;

  // 폴더 목록
  if (!folder) {
    return (
      <div>
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-ink-soft">기록 화면의 &quot;폴더에 넣기&quot;로 기록을 폴더에 담을 수 있어요. 한 기록을 여러 폴더에 넣어도 돼요.</p>
          <Button variant="secondary" size="sm" icon={<FolderPlus size={15} aria-hidden />} onClick={() => setDialog("new")}>
            새 폴더
          </Button>
        </div>
        {folders.length === 0 ? (
          <p className="py-10 text-center text-ink-soft">아직 폴더가 없어요. &quot;새 폴더&quot;로 만들어 보세요.</p>
        ) : (
          <ul className="grid grid-cols-5 gap-x-5 gap-y-8 xl:grid-cols-6">
            {folders.map((f) => (
              <li key={f.id}>
                <FolderTile folder={f} records={allRecords} />
              </li>
            ))}
          </ul>
        )}
        {dialog === "new" && (
          <NameDialog open title="새 폴더" initial="" onClose={() => setDialog(null)} onSubmit={async (n) => { await createFolder(n); setDialog(null); }} />
        )}
      </div>
    );
  }

  // 폴더 안
  const inside = records.filter((r) => r.folderIds.includes(folder.id));
  const insideAll = allRecords.filter((r) => r.folderIds.includes(folder.id));

  const uploadCover = async (file?: File) => {
    if (!file) return;
    const id = await saveImage(await resizeImage(file));
    const old = folder.coverImageId;
    await db.folders.update(folder.id, { coverImageId: id, coverRecordId: undefined });
    const usedByRecord = old ? await db.records.filter((r) => r.coverImageId === old).count() : 1;
    if (!usedByRecord) await deleteImage(old);
    setDialog(null);
  };

  const chooseRecordCover = async (recordId: string) => {
    const old = folder.coverImageId;
    await db.folders.update(folder.id, { coverRecordId: recordId, coverImageId: undefined });
    await deleteImage(old);
    setDialog(null);
  };

  return (
    <div>
      <Link href="/archive?view=folder" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> 내 폴더
      </Link>
      <div className="mb-8 flex items-center gap-5">
        <div className="w-16 shrink-0">
          <FolderCover folder={folder} records={allRecords} />
        </div>
        <div className="mr-auto">
          <h3 className="text-xl font-bold">{folder.name}</h3>
          <p className="text-sm text-ink-soft">기록 {insideAll.length}개</p>
        </div>
        <Button variant="ghost" size="sm" icon={<Pencil size={15} aria-hidden />} onClick={() => setDialog("rename")}>
          이름 바꾸기
        </Button>
        <Button variant="ghost" size="sm" icon={<ImagePlus size={15} aria-hidden />} onClick={() => setDialog("cover")}>
          표지 바꾸기
        </Button>
        <Button variant="ghost" size="sm" icon={<Trash2 size={15} aria-hidden />} onClick={() => setDialog("delete")}>
          폴더 삭제
        </Button>
      </div>

      {inside.length ? (
        <CoverGrid records={inside} />
      ) : (
        <p className="py-10 text-center text-ink-soft">
          {insideAll.length ? "조건에 맞는 기록이 없어요." : "아직 비어 있어요. 기록 화면의 \"폴더에 넣기\"로 기록을 담아 주세요."}
        </p>
      )}

      {dialog === "rename" && (
        <NameDialog
          open
          title="폴더 이름 바꾸기"
          initial={folder.name}
          onClose={() => setDialog(null)}
          onSubmit={async (n) => {
            await db.folders.update(folder.id, { name: n });
            setDialog(null);
          }}
        />
      )}

      <Dialog open={dialog === "cover"} onClose={() => setDialog(null)} title="폴더 표지 고르기">
        {insideAll.length > 0 && (
          <>
            <p className="mb-3 text-sm text-ink-soft">폴더 안 기록의 표지 중에서 고르기</p>
            <div className="mb-5 grid max-h-72 grid-cols-4 gap-3 overflow-y-auto p-1">
              {insideAll.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => chooseRecordCover(r.id)}
                  className={`rounded-[4px] ${folder.coverRecordId === r.id ? "ring-2 ring-navy ring-offset-2" : ""}`}
                  title={r.title}
                >
                  <RecordCover record={r} showDraft={false} compact />
                </button>
              ))}
            </div>
          </>
        )}
        <Button variant="secondary" icon={<ImagePlus size={15} aria-hidden />} onClick={() => fileRef.current?.click()}>
          이미지 올리기
        </Button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => uploadCover(e.target.files?.[0])} />
      </Dialog>

      <Dialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title="폴더를 지울까요?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              취소
            </Button>
            <Button
              className="!border-terracotta !bg-terracotta"
              onClick={async () => {
                await deleteFolder(folder.id);
                setDialog(null);
                router.push("/archive?view=folder");
              }}
            >
              폴더 지우기
            </Button>
          </>
        }
      >
        &quot;{folder.name}&quot; 폴더만 지워져요. 안에 있던 기록 {insideAll.length}개는 아카이브에 그대로 남아요.
      </Dialog>
    </div>
  );
}
