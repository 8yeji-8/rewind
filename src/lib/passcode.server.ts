// 서버 쪽 비밀번호 확인. APP_PASSCODE 가 없으면(로컬 개발) 항상 통과해요.
export const PASSCODE_HEADER = "x-rewind-passcode";

export function passcodeRequired() {
  return Boolean(process.env.APP_PASSCODE?.trim());
}

export function passcodeOk(headers: Headers) {
  const need = process.env.APP_PASSCODE?.trim();
  if (!need) return true;
  let got = "";
  try {
    got = decodeURIComponent(headers.get(PASSCODE_HEADER) ?? "").trim();
  } catch {
    return false;
  }
  if (got.length !== need.length) return false;
  // 글자 수가 같을 때 한 글자씩 모두 비교 (시간 차이로 짐작하기 어렵게)
  let diff = 0;
  for (let i = 0; i < need.length; i++) diff |= need.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}
