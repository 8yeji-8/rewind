// 과제 제출용 파일 만들기: npm run submission
// 배포 주소와 AI 기능 비밀번호를 넣어 submission/제출용/ 폴더에 두 파일을 만들어요.
// (이 폴더는 GitHub 에 올라가지 않아요. 비밀번호가 들어 있기 때문이에요)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = {};
const envFile = join(root, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const lines = rl[Symbol.asyncIterator]();
const ask = async (q) => {
  process.stdout.write(q);
  const { value } = await lines.next();
  return (value ?? "").trim();
};
let url = (process.argv[2] || env.REWIND_URL || "").trim();
if (!url) url = await ask("배포 주소를 붙여 넣어 주세요 (예: https://rewind-abc.vercel.app): ");
let passcode = (process.argv[3] || "").trim();
if (!passcode) passcode = await ask("AI 기능 비밀번호(Vercel 의 APP_PASSCODE)를 입력해 주세요: ");
rl.close();

if (!/^https:\/\/[^\s/]+/.test(url)) {
  console.error("\n배포 주소는 https:// 로 시작해야 해요. 다시 실행해 주세요.");
  process.exit(1);
}
if (!passcode) {
  console.error("\nAI 기능 비밀번호가 비어 있어요. 다시 실행해 주세요.");
  process.exit(1);
}
url = url.replace(/\/+$/, "");

const js = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
const html = readFileSync(join(root, "submission", "Re-wind 열기.example.html"), "utf8")
  .replace(/var APP_URL = ".*?";/, `var APP_URL = ${js(url)};`)
  .replace(/var PASSCODE = ".*?";/, `var PASSCODE = ${js(passcode)};`);
const readme = readFileSync(join(root, "submission", "README_교수님께.txt"), "utf8").replace("{{APP_URL}}", url);

const out = join(root, "submission", "제출용");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "Re-wind 열기.html"), html);
writeFileSync(join(out, "README_교수님께.txt"), readme);
console.log(`\n만들었어요: submission/제출용/ 폴더의 두 파일을 그대로 제출해 주세요.\n- Re-wind 열기.html\n- README_교수님께.txt`);
