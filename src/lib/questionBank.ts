// 고정 질문 목록 (지시서 7. "AI 실패 시 동작")
// API 키가 없거나 AI가 실패했을 때 대신 보여 줍니다. 포인트마다 선택형·척도형·장면 고르기·열린 질문 3개 이상.
import { reasonsOfPoint } from "./constants";
import type { InterviewContext, QuestionSpec, Slot } from "./interview";
import { josa } from "./josa";

type Choice = { q: string; options: string[] };
type Scale = { q: string; labels: [string, string] };
type Open = { q: string; starters: string[] };
type Bank = { choice: Choice; scale: Scale; pick: Choice; open: Open[] };

const LIKED: Record<string, Bank> = {
  캐릭터: {
    choice: { q: "가장 마음이 간 인물은 어떤 쪽에 가까웠나요?", options: ["주인공", "조연", "악역·라이벌", "주변 인물", "여러 인물의 관계"] },
    scale: { q: "그 인물에게 얼마나 공감하셨나요?", labels: ["거의 공감 안 됨", "완전히 공감됨"] },
    pick: { q: "그 인물이 기억에 남은 이유를 골라 주세요.", options: ["말투", "선택", "성장", "약점", "관계", "외모·분위기"] },
    open: [
      { q: "주인공이 끝까지 놓지 못한 것은 무엇이었다고 생각하세요?", starters: ["끝까지 ___을 놓지 못했던 것 같아요", "제가 보기엔 ___ 때문에"] },
      { q: "그 인물에게 마음이 간 순간은 언제였나요?", starters: ["___할 때 마음이 갔어요", "특히 ___ 장면에서"] },
      { q: "그 인물이 원했지만 갖지 못한 것은 무엇이었을까요?", starters: ["___을 원했던 것 같아요", "결국 갖지 못한 건 ___"] },
    ],
  },
  서사: {
    choice: { q: "이야기의 어느 부분이 가장 좋았나요?", options: ["도입", "전개", "반전", "절정", "결말"] },
    scale: { q: "다음 내용이 얼마나 궁금했나요?", labels: ["별로 궁금하지 않았음", "멈출 수 없었음"] },
    pick: { q: "이야기에서 기억에 남는 요소를 골라 주세요.", options: ["복선", "반전", "속도감", "갈등", "열린 결말", "구성 방식"] },
    open: [
      { q: "이야기가 크게 꺾였다고 느낀 지점은 어디였나요?", starters: ["___ 이후로 이야기가 달라졌어요", "가장 크게 꺾인 건 ___"] },
      { q: "끝까지 보게 만든 힘은 무엇이었다고 생각하세요?", starters: ["___이 궁금해서", "___ 덕분에 끝까지"] },
      { q: "결말을 보고 가장 먼저 든 생각은 무엇이었나요?", starters: ["결말을 보고 ___라고 생각했어요"] },
    ],
  },
  스토리: {
    choice: { q: "이 작품은 결국 어떤 이야기에 가까웠나요?", options: ["성장", "관계", "상실", "선택", "꿈", "일상"] },
    scale: { q: "다 보고 나서 이야기를 얼마나 곱씹게 됐나요?", labels: ["금방 잊힘", "계속 생각남"] },
    pick: { q: "이야기에서 떠오르는 단어를 골라 주세요.", options: ["용기", "후회", "우정", "가족", "자유", "외로움"] },
    open: [
      { q: "결국 무엇에 대한 이야기라고 느끼셨나요?", starters: ["결국 ___에 대한 이야기라고 느꼈어요"] },
      { q: "이 이야기를 누군가에게 한 문장으로 소개한다면 어떻게 말씀하시겠어요?", starters: ["이건 ___한 사람의 이야기예요"] },
      { q: "이야기 속 어떤 부분이 지금의 나와 닿아 있다고 느끼셨나요?", starters: ["___ 부분이 제 이야기 같았어요"] },
    ],
  },
  대사: {
    choice: { q: "기억에 남은 대사는 어떤 느낌이었나요?", options: ["위로가 됨", "웃김", "날카로움", "슬픔", "명언 같음"] },
    scale: { q: "그 대사가 얼마나 오래 맴돌았나요?", labels: ["잠깐", "지금도 맴돎"] },
    pick: { q: "그 대사가 좋았던 이유를 골라 주세요.", options: ["상황과 딱 맞음", "배우의 말투", "짧고 강함", "반전이 있음", "내 상황과 닮음"] },
    open: [
      { q: "그 대사가 유독 마음에 남은 이유는 무엇일까요?", starters: ["그 말이 ___ 때문에 남았어요"] },
      { q: "그 대사가 나온 장면은 어떤 분위기였나요?", starters: ["그 장면은 ___한 분위기였어요"] },
      { q: "그 대사를 누군가에게 해 주고 싶다면, 어떤 순간일까요?", starters: ["___할 때 해 주고 싶어요"] },
    ],
  },
  가사: {
    choice: { q: "마음에 남은 가사는 어떤 느낌이었나요?", options: ["위로", "설렘", "그리움", "다짐", "솔직함"] },
    scale: { q: "가사가 내 이야기처럼 느껴진 정도는 어땠나요?", labels: ["남의 이야기 같음", "완전히 내 이야기"] },
    pick: { q: "가사가 좋았던 이유를 골라 주세요.", options: ["단어 선택", "이야기 흐름", "반복되는 부분", "멜로디와 어울림", "내 상황과 닮음"] },
    open: [
      { q: "그 가사가 유독 마음에 남은 이유는 무엇일까요?", starters: ["그 부분이 ___ 때문에 남았어요"] },
      { q: "그 가사를 들을 때 떠오르는 장면이나 사람이 있나요?", starters: ["들을 때마다 ___이 떠올라요"] },
      { q: "가사 속 화자는 어떤 마음이었다고 느끼셨나요?", starters: ["화자는 ___한 마음이었던 것 같아요"] },
    ],
  },
  문장: {
    choice: { q: "밑줄 치고 싶은 문장은 어떤 느낌이었나요?", options: ["위로", "통찰", "아름다운 표현", "날카로움", "공감"] },
    scale: { q: "그 문장이 얼마나 오래 남아 있나요?", labels: ["잠깐", "지금도 생각남"] },
    pick: { q: "그 문장이 좋았던 이유를 골라 주세요.", options: ["단어 선택", "리듬", "비유", "타이밍", "내 생각과 닮음"] },
    open: [
      { q: "그 문장이 유독 마음에 남은 이유는 무엇일까요?", starters: ["그 문장이 ___ 때문에 남았어요"] },
      { q: "그 문장을 읽었을 때 어떤 생각이 들었나요?", starters: ["읽자마자 ___라는 생각이 들었어요"] },
      { q: "그 문장을 내 말로 바꾼다면 어떻게 말씀하시겠어요?", starters: ["제 말로 하면 ___"] },
    ],
  },
  비주얼: {
    choice: { q: "가장 눈에 띈 건 무엇이었나요?", options: ["색감", "구도", "인물·의상", "공간·배경", "빛", "그림체"] },
    scale: { q: "화면(이미지)이 얼마나 인상적이었나요?", labels: ["평범함", "계속 떠오름"] },
    pick: { q: "떠오르는 분위기를 골라 주세요.", options: ["따뜻함", "차가움", "몽환적", "선명함", "빈티지", "어두움"] },
    open: [
      { q: "가장 오래 기억에 남은 장면은 어떻게 표현되어 있었나요?", starters: ["___한 색감과 장면이 기억에 남아요"] },
      { q: "그 장면을 사진 한 장으로 남긴다면 무엇이 담겨 있을까요?", starters: ["사진에는 ___이 담겨 있을 거예요"] },
      { q: "그 비주얼이 이야기나 분위기에 어떤 역할을 했다고 느끼셨나요?", starters: ["그 화면 덕분에 ___"] },
    ],
  },
  사운드: {
    choice: { q: "가장 먼저 귀에 들어온 건 무엇이었나요?", options: ["멜로디", "목소리", "리듬·비트", "효과음", "배경 음악", "침묵"] },
    scale: { q: "소리가 분위기를 만드는 데 얼마나 큰 역할을 했나요?", labels: ["거의 없음", "아주 큼"] },
    pick: { q: "그 소리에서 떠오르는 느낌을 골라 주세요.", options: ["신남", "잔잔함", "긴장", "향수", "웅장함", "몽환적"] },
    open: [
      { q: "가장 먼저 귀에 들어온 소리는 무엇이었나요?", starters: ["___ 소리가 나오는 순간이 좋았어요"] },
      { q: "그 소리를 들으면 어떤 장면이나 장소가 떠오르나요?", starters: ["들으면 ___이 떠올라요"] },
      { q: "그 소리가 나오는 순간 마음이 어떻게 달라졌나요?", starters: ["그 순간 ___해졌어요"] },
    ],
  },
  연출: {
    choice: { q: "어떤 연출이 가장 인상적이었나요?", options: ["장면 전환", "카메라 움직임", "편집 속도", "조명", "공간 구성", "동선"] },
    scale: { q: "연출이 몰입에 얼마나 도움이 됐나요?", labels: ["거의 없음", "아주 큼"] },
    pick: { q: "기억에 남는 연출 요소를 골라 주세요.", options: ["오프닝", "클라이맥스", "롱테이크", "음악 타이밍", "엔딩", "공간 활용"] },
    open: [
      { q: "가장 오래 기억에 남은 장면은 어떻게 보여 주고 있었나요?", starters: ["___를 이렇게 보여 준 게 인상적이었어요"] },
      { q: "그 연출이 없었다면 그 장면은 어떻게 달라졌을까요?", starters: ["그 연출이 없었다면 ___"] },
      { q: "보는 사람을 어떤 기분으로 이끌려고 한 연출 같았나요?", starters: ["___한 기분이 들게 하려고"] },
    ],
  },
  콘셉트: {
    choice: { q: "콘셉트에서 가장 좋았던 건 무엇이었나요?", options: ["새로움", "명확함", "일관성", "세계관", "분위기"] },
    scale: { q: "콘셉트가 얼마나 분명하게 느껴졌나요?", labels: ["흐릿함", "아주 분명함"] },
    pick: { q: "콘셉트를 떠올리면 생각나는 키워드를 골라 주세요.", options: ["레트로", "미래", "자연", "도시", "동화", "미니멀"] },
    open: [
      { q: "이 콘셉트를 한 문장으로 설명한다면 어떻게 말씀하시겠어요?", starters: ["___라는 콘셉트가 확실했어요"] },
      { q: "콘셉트가 가장 잘 드러난 부분은 어디였나요?", starters: ["___에서 콘셉트가 가장 잘 보였어요"] },
      { q: "비슷한 콘셉트의 다른 것들과 달랐던 점은 무엇이었나요?", starters: ["다른 것들과 달리 ___"] },
    ],
  },
  마케팅: {
    choice: { q: "이 작품을 처음 알게 된 곳은 어디였나요?", options: ["SNS", "영상 플랫폼", "친구 추천", "광고", "오프라인", "기사"] },
    scale: { q: "홍보가 얼마나 눈길을 끌었나요?", labels: ["거의 못 봄", "자꾸 눈에 띔"] },
    pick: { q: "눈길을 끈 홍보 요소를 골라 주세요.", options: ["티저", "포스터", "굿즈", "이벤트", "협업", "문구"] },
    open: [
      { q: "이 작품을 처음 어떻게 알게 되셨고, 무엇이 눈길을 끌었나요?", starters: ["처음엔 ___에서 알게 됐어요"] },
      { q: "기억에 남는 홍보 방식은 무엇이었나요?", starters: ["___한 방식으로 알린 게 기억나요"] },
      { q: "그 홍보를 보고 실제로 보게(가게) 된 이유는 무엇이었나요?", starters: ["___ 때문에 직접 보고 싶어졌어요"] },
    ],
  },
  밈: {
    choice: { q: "이 밈을 주로 어디서 보셨나요?", options: ["숏폼 영상", "커뮤니티", "메신저", "SNS 게시물", "친구와 대화"] },
    scale: { q: "이 밈을 얼마나 자주 따라 하거나 쓰셨나요?", labels: ["본 적만 있음", "입에 붙음"] },
    pick: { q: "이 밈이 재미있는 이유를 골라 주세요.", options: ["말투", "표정", "상황", "반복", "변형 가능성", "공감"] },
    open: [
      { q: "이 밈이 처음 재미있다고 느낀 순간은 언제였나요?", starters: ["___ 덕분에 알게 됐어요"] },
      { q: "이 밈이 이렇게 퍼진 이유는 무엇이라고 생각하세요?", starters: ["사람들이 ___해서 퍼진 것 같아요"] },
      { q: "이 밈을 어떤 상황에서 써 보셨나요?", starters: ["___할 때 써 봤어요"] },
    ],
  },
  타이밍: {
    choice: { q: "왜 지금 통했다고 느끼셨나요?", options: ["계절", "사회 분위기", "유행", "내 상황", "다른 이슈와 맞물림"] },
    scale: { q: "지금 나와서 더 좋았다고 느낀 정도는 어땠나요?", labels: ["언제 나와도 같음", "지금이라 더 좋음"] },
    pick: { q: "타이밍과 관련해 떠오르는 것을 골라 주세요.", options: ["연말", "새 학기", "여름", "명절", "화제의 사건", "내 일상"] },
    open: [
      { q: "이게 하필 지금 사람들에게 통한 이유는 무엇일까요?", starters: ["지금 이 시기에 나와서 더 ___했어요"] },
      { q: "1년 전이나 1년 뒤에 나왔다면 반응이 어땠을까요?", starters: ["1년 전이었다면 ___"] },
      { q: "지금의 나에게 이 작품이 특히 와닿은 이유는 무엇일까요?", starters: ["요즘 제가 ___라서"] },
    ],
  },
};

// 포인트를 고르지 않았거나 모르는 포인트일 때 쓰는 일반 질문
const GENERAL: Bank = {
  choice: { q: "다 보고(듣고) 나서 가장 먼저 남은 건 무엇이었나요?", options: ["인물", "장면", "소리·음악", "말·문장", "분위기", "메시지"] },
  scale: { q: "전체적으로 얼마나 마음에 남았나요?", labels: ["금방 잊힐 것 같음", "오래 남을 것 같음"] },
  pick: { q: "떠오르는 키워드를 골라 주세요.", options: ["따뜻함", "긴장감", "새로움", "그리움", "통쾌함", "잔잔함"] },
  open: [
    { q: "가장 오래 기억에 남은 순간은 언제였나요?", starters: ["___ 순간이 가장 오래 남아요"] },
    { q: "이 작품을 누군가에게 소개한다면 무엇부터 말씀하시겠어요?", starters: ["먼저 ___부터 말할 것 같아요"] },
    { q: "보기 전과 보고 난 후, 달라진 생각이 있나요?", starters: ["보기 전엔 ___였는데, 보고 나서 ___"] },
  ],
};

function dislikedBank(point: string, ctx?: InterviewContext, base = point): Bank {
  const reasons = ctx?.dislikedPoints.find((d) => d.point === point)?.reasons ?? [];
  const options = reasonsOfPoint(base); // 서버는 기본 목록 (사용자가 고른 이유는 ctx 에 담겨 와요)
  const p = josa(point, "이", "가");
  return {
    choice: { q: `${point}에서 아쉬웠던 건 어느 쪽에 가까웠나요?`, options: options.length >= 2 ? options : ["기대와 달랐음", "부족했음", "과했음", "어색했음"] },
    scale: { q: `${p} 전체 감상에 준 아쉬움은 어느 정도였나요?`, labels: ["조금 아쉬움", "많이 아쉬움"] },
    pick: { q: "아쉬움이 가장 크게 느껴진 때를 골라 주세요.", options: ["초반", "중반", "후반", "결말", "전체적으로"] },
    open: [
      { q: reasons.length ? `‘${reasons[0]}’ 아쉬움을 처음 느낀 건 어느 부분이었나요?` : `${point}에서 아쉬움을 처음 느낀 건 어느 부분이었나요?`, starters: ["___ 부분에서 처음 느꼈어요"] },
      { q: "아쉬웠는데도 끝까지 보게(듣게) 만든 것이 있었다면 무엇일까요?", starters: ["그래도 ___ 때문에"] },
      { q: `${p} 어떤 점에서 기대와 달랐나요?`, starters: ["저는 ___을 기대했는데"] },
    ],
  };
}

const IMPROVEMENT = [
  (pt: string) => ({ q: `${josa(pt, "이", "가")} 어떻게 달랐다면 더 좋았을까요?`, starters: ["___했다면 더 좋았을 것 같아요", "차라리 ___"] }),
  (pt: string) => ({ q: `내가 만든 사람이라면 ${josa(pt, "을", "를")} 어떻게 바꾸셨을 것 같나요?`, starters: ["저라면 ___"] }),
  (pt: string) => ({ q: `${josa(pt, "이", "가")} 조금만 달랐다면, 어느 부분부터 바꾸고 싶으세요?`, starters: ["___ 부분부터 바꾸고 싶어요"] }),
];

const COUNTER: Open[] = [
  { q: "이 작품을 아쉽게 느낄 분은 어떤 이유일까요?", starters: ["___을 기대한 분이라면", "아마 ___ 때문에"] },
  { q: "이 작품을 나와 정반대로 느낀 사람이 있다면, 어떤 점 때문일까요?", starters: ["___이 불편했을 수도 있어요"] },
  { q: "이 작품을 추천하지 않는다면, 어떤 분에게일까요?", starters: ["___을 좋아하는 분께는"] },
];
const COUNTER_FOR_DISLIKED: Open[] = [
  { q: "이 작품을 좋아하는 분들은 어떤 점에 끌렸을까요?", starters: ["아마 ___ 때문에 좋아했을 것 같아요"] },
  { q: "아쉬웠던 부분을 오히려 좋게 볼 수도 있다면, 어떤 이유일까요?", starters: ["___라고 보면 좋을 수도 있어요"] },
  { q: "이 작품을 추천한다면, 어떤 분에게일까요?", starters: ["___을 좋아하는 분께는"] },
];

const FOLLOW_UP: Open[] = [
  { q: "조금만 더 들려주실 수 있을까요? 왜 그렇게 느끼셨나요?", starters: ["왜냐하면 ___", "특히 ___ 때문에"] },
  { q: "그렇게 느낀 장면이나 순간이 있다면 하나만 떠올려 주세요.", starters: ["___ 장면이 떠올라요"] },
  { q: "그 느낌을 다른 말로 표현해 본다면 어떨까요?", starters: ["다르게 말하면 ___"] },
];

/** 사용자가 만든 포인트처럼 고정 질문이 없는 포인트: 그룹 공통 질문 (3차 M1) */
const GROUP_CHOICES: Record<string, string[]> = {
  이야기: ["인물", "사건", "관계", "전개", "결말"],
  "말과 글": ["단어 선택", "말투", "짧은 한 줄", "반복되는 말", "내 상황과 닮음"],
  감각: ["색감·화면", "소리·음악", "움직임", "공간", "분위기"],
  기획: ["아이디어", "구성", "전달 방식", "디테일", "브랜드·홍보"],
  시대: ["지금 분위기", "유행", "세대 공감", "사회 이슈", "내 요즘"],
};

function groupBank(point: string, group?: string): Bank {
  const q = `‘${point}’`;
  const ida = (a: string, b: string) => josa(point, a, b).slice(point.length);
  return {
    choice: { q: `${q}에서 가장 좋았던 건 어느 쪽에 가까웠나요?`, options: GROUP_CHOICES[group ?? ""] ?? GENERAL.choice.options },
    scale: { q: `${q}${ida("이", "가")} 이 작품을 좋아하게 만든 정도는 어땠나요?`, labels: ["조금", "아주 많이"] },
    pick: { q: `${q}${ida("과", "와")} 함께 떠오르는 느낌을 골라 주세요.`, options: GENERAL.pick.options },
    open: [
      { q: `${q}${ida("이", "가")} 가장 좋았던 순간은 언제였나요?`, starters: ["___ 순간이 가장 좋았어요"] },
      { q: `${q}${ida("이", "가")} 왜 마음에 남았다고 생각하세요?`, starters: ["___ 때문에 남은 것 같아요"] },
      { q: `다른 작품의 ${q}${ida("과", "와")} 비교하면 어떤 점이 달랐나요?`, starters: ["다른 작품과 달리 ___"] },
    ],
  };
}

/** 좋았던 쪽 질문 묶음: 기본 포인트(이름을 바꿨으면 원래 이름) → 그룹 공통 → 일반 */
function likedBank(slot: Slot): Bank {
  if (!slot.point) return GENERAL;
  return LIKED[slot.pointBase ?? slot.point] ?? (slot.pointGroup ? groupBank(slot.point, slot.pointGroup) : GENERAL);
}

function toSpec(slot: Slot, format: Slot["format"], q: string, extra: Partial<QuestionSpec>): QuestionSpec {
  return { question: q, format, questionType: slot.questionType, point: slot.point, ...extra };
}

/** 같은 질문을 두 번 묻지 않도록, 이미 물은 질문은 빼고 고름 */
function pickFresh<T extends { q: string }>(list: T[], exclude: Set<string>): T {
  return list.find((x) => !exclude.has(x.q)) ?? list[0];
}

/** 질문 자리에 맞는 고정 질문 */
export function fallbackQuestion(slot: Slot, ctx?: InterviewContext, excludeQuestions: string[] = []): QuestionSpec {
  const exclude = new Set(excludeQuestions);
  // 쉬운 형식 모드(3차 S3)에서 반대 시선·개선 질문을 고르기 형식으로 물을 때
  if ((slot.questionType === "counter" || slot.questionType === "improvement") && slot.format !== "open") {
    return fallbackEasier(slot, ctx, excludeQuestions);
  }
  if (slot.questionType === "counter") {
    const list = ctx?.direction === "disliked" ? COUNTER_FOR_DISLIKED : COUNTER;
    const o = pickFresh(list, exclude);
    return toSpec(slot, "open", o.q, { starters: o.starters });
  }
  if (slot.questionType === "follow_up") {
    const o = pickFresh(FOLLOW_UP, exclude);
    return toSpec(slot, "open", o.q, { starters: o.starters });
  }
  if (slot.questionType === "improvement") {
    const pt = slot.point ?? "그 부분";
    const o = pickFresh(IMPROVEMENT.map((f) => f(pt)), exclude);
    return toSpec(slot, "open", o.q, { starters: o.starters });
  }

  const bank = slot.side === "disliked" && slot.point ? dislikedBank(slot.point, ctx, slot.pointBase) : likedBank(slot);
  const asChoice = (c: Choice, format: Slot["format"]) => toSpec(slot, format, c.q, { options: c.options });
  switch (slot.format) {
    case "choice":
      if (!exclude.has(bank.choice.q)) return asChoice(bank.choice, "choice");
      return asChoice(bank.pick, "element_pick");
    case "element_pick":
      if (!exclude.has(bank.pick.q)) return asChoice(bank.pick, "element_pick");
      return asChoice(bank.choice, "choice");
    case "scale":
      if (!exclude.has(bank.scale.q)) return toSpec(slot, "scale", bank.scale.q, { scaleLabels: bank.scale.labels });
      return asChoice(bank.choice, "choice");
    default: {
      const o = pickFresh(bank.open, exclude);
      return toSpec(slot, "open", o.q, { starters: o.starters });
    }
  }
}

/** "잘 모르겠어요": 같은 의도의 쉬운 질문 (선택형 또는 장면 고르기) */
export function fallbackEasier(slot: Slot, ctx?: InterviewContext, excludeQuestions: string[] = []): QuestionSpec {
  const exclude = new Set(excludeQuestions);
  if (slot.questionType === "improvement") {
    return toSpec(slot, "choice", "어떻게 바뀌었다면 더 좋았을까요? 가까운 것을 골라 주세요.", {
      options: ["더 짧게", "더 길게", "더 자세하게", "더 단순하게", "다른 결말", "다른 분위기"],
    });
  }
  if (slot.questionType === "counter") {
    return toSpec(slot, "choice", "이 작품을 다르게 느낄 분은 어떤 점 때문일까요?", {
      options: ["속도가 안 맞아서", "취향이 달라서", "기대가 달라서", "분위기가 무거워서", "너무 가벼워서"],
    });
  }
  const bank = slot.side === "disliked" && slot.point ? dislikedBank(slot.point, ctx, slot.pointBase) : likedBank(slot);
  const c = !exclude.has(bank.pick.q) ? bank.pick : !exclude.has(bank.choice.q) ? bank.choice : GENERAL.pick;
  return toSpec(slot, c === bank.choice ? "choice" : "element_pick", c.q, { options: c.options });
}
