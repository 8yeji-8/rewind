// Claude API 웹 검색 도구로 조사 메모와 출처를 받는 공통 함수 (세상의 평가, AI 추천)
import Anthropic from "@anthropic-ai/sdk";
import { getClient, modelName } from "./ai.server";

export class SearchUnavailable extends Error {}

/**
 * 웹 검색을 쓰는 한 번의 조사. 검색이 길어져 멈추면(pause_turn) 받은 그대로 다시 보내 이어 가요.
 * 검색 결과에 실제로 나온 주소만 sources 로 돌려줘요.
 */
export async function webResearch(opts: { system: string; prompt: string; maxUses?: number; maxTokens?: number }) {
  const anthropic = getClient();
  const tools: Anthropic.ToolUnion[] = [{ type: "web_search_20260318", name: "web_search", max_uses: opts.maxUses ?? 5 }];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.prompt }];
  const sources = new Map<string, string>();
  let notes = "";
  let searchErrors = 0;
  let searchOk = 0;
  let container: string | undefined;
  for (let turn = 0; turn < 4; turn++) {
    let res: Anthropic.Message;
    try {
      res = await anthropic.messages.create({
        model: modelName(),
        max_tokens: opts.maxTokens ?? 6000,
        system: opts.system,
        messages,
        tools,
        output_config: { effort: "low" },
        ...(container ? { container } : {}),
      });
    } catch (e) {
      if (e instanceof Anthropic.BadRequestError || e instanceof Anthropic.PermissionDeniedError) {
        if (/web.?search|server.?tool|tool/i.test(e.message)) throw new SearchUnavailable(e.message);
      }
      throw e;
    }
    if (res.container?.id) container = res.container.id;
    for (const block of res.content) {
      if (block.type === "text") notes += block.text;
      if (block.type === "web_search_tool_result") {
        if (Array.isArray(block.content)) {
          searchOk++;
          for (const r of block.content) if (r.url && !sources.has(r.url)) sources.set(r.url, r.title || r.url);
        } else {
          searchErrors++;
          if (block.content.error_code === "unavailable") throw new SearchUnavailable("unavailable");
        }
      }
    }
    if (res.stop_reason === "refusal") return null;
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content });
  }
  if (!searchOk && searchErrors) throw new SearchUnavailable("search errors");
  return { notes: notes.trim(), sources: [...sources].map(([url, title]) => ({ url, title })) };
}
