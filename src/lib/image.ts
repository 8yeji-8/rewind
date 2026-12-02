const MAX_SIDE = 1200;

/** 이미지 파일을 긴 변 1200px 이하로 줄여 Blob으로 돌려줍니다 */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  // 이미 작고 용량도 작으면 그대로 저장
  if (scale === 1 && file.size < 400_000) {
    bitmap.close();
    return file;
  }
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("이미지를 줄이지 못했어요"))), "image/webp", 0.86),
  );
}
