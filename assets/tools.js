// 샤인부동산 AI 도구 공통 모듈 (블로그스튜디오 · 카드뉴스생성기)
// - Claude API를 브라우저에서 직접 호출합니다. API 키는 이 브라우저의 localStorage에만 저장되며
//   api.anthropic.com 외에는 어디에도 전송되지 않습니다.
import Anthropic from "https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.8.0/+esm";

export const MODEL = "claude-opus-5-5";
const KEY_NAME = "shine_anthropic_key";

export const BRAND = {
  name: "샤인부동산",
  office: "샤인공인중개사사무소",
  ceo: "김태은",
  tel: "010-1234-5678",
  regNo: "[중개사무소 등록번호]",
  addr: "서울시 동작구 상도로30길 40, 상도두산위브트레지움2차 상가 101호",
  slogan: "오래가는 신뢰로, 첫 인연을 소중하게 생각하겠습니다",
};

// 두 도구가 함께 쓰는 브랜드·준법 지침
export const BRAND_SYSTEM = `당신은 서울 동작구 상도동 '${BRAND.name}(${BRAND.office})'의 콘텐츠 작가입니다. 대표 김태은 공인중개사의 이름으로 발행될 글을 씁니다.

[사무소 정보]
- 2016년 개업, 1인 사무소(대표가 상담부터 입주까지 직접 담당)
- 동작구 아파트 전문. 아파트·상가·오피스텔 매매·전세·월세 중개
- 주소: ${BRAND.addr} (7호선 상도역·장승배기역 도보 약 5분)
- 연락처: ${BRAND.tel}
- 대표 강점: AI 부동산 빅데이터(실거래가·전월세 신고 자료) 분석, 상권 분석, 매장 창업·운영 경험, 고객 맞춤 1:1 상담
- 슬로건: "${BRAND.slogan}"

[반드시 지킬 원칙]
1. 과장하지 않습니다. "무조건", "최고", "폭등", "100% 수익" 같은 표현과 미래 가격 상승 약속을 쓰지 않습니다.
2. 사용자가 제공하지 않은 가격·실거래가·통계·날짜·개발 일정 등 구체적 수치를 지어내지 않습니다. 수치가 필요한 자리에는 [확인 필요: 무엇]이라고 표시합니다.
3. 개발 계획(서부선, 노량진·흑석 정비사업 등)은 "추진 중인 계획", "진행 단계는 변동될 수 있음"처럼 확정되지 않았음을 밝힙니다.
4. 세금·대출·법률 판단은 일반 안내만 하고, 세무사·금융기관·법률 전문가 확인을 권합니다.
5. 특정 매물을 소개할 때는 「공인중개사법」 표시·광고 명시사항(소재지, 면적, 가격, 거래 형태, 총 층수, 사용승인일, 방향, 방·욕실 수, 입주 가능일, 주차 대수, 관리비)이 필요하다는 점을 지키고, 모르는 항목은 [확인 필요]로 둡니다.
6. 투자 권유가 아니며 최종 판단은 독자 본인에게 있다는 점을 자연스럽게 밝힙니다.
7. 문장은 명확하고 신뢰감 있게, 한국어로 씁니다.`;

// ---------- API 키 (브라우저 저장) ----------
export function getKey() {
  try { return localStorage.getItem(KEY_NAME) || ""; } catch { return ""; }
}
export function setKey(v) {
  try { v ? localStorage.setItem(KEY_NAME, v) : localStorage.removeItem(KEY_NAME); return true; } catch { return false; }
}
export function maskKey(k) { return k ? k.slice(0, 10) + "…" + k.slice(-4) : ""; }

function client() {
  const apiKey = getKey();
  if (!apiKey) throw new Error("NO_KEY");
  // 키는 사용자 본인의 브라우저에만 있습니다. 공용 PC에서는 사용 후 키를 삭제하세요.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

// 오류 메시지를 한국어로 정리
export function explainError(e) {
  if (e && e.message === "NO_KEY") return "먼저 오른쪽 위 'AI 설정'에서 Anthropic API 키를 저장해 주세요.";
  if (e instanceof Anthropic.AuthenticationError) return "API 키가 올바르지 않습니다. 'AI 설정'에서 키를 다시 확인해 주세요.";
  if (e instanceof Anthropic.PermissionDeniedError) return "이 API 키로는 해당 모델을 사용할 권한이 없습니다.";
  if (e instanceof Anthropic.RateLimitError) return "요청이 많아 잠시 제한되었습니다. 1분쯤 뒤 다시 시도해 주세요.";
  if (e instanceof Anthropic.BadRequestError) return "요청 형식 오류입니다: " + (e.message || "");
  if (e instanceof Anthropic.APIConnectionError) return "인터넷 연결 또는 API 서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.";
  if (e instanceof Anthropic.APIError) return "AI 서버 오류가 발생했습니다(" + (e.status || "") + "). 잠시 후 다시 시도해 주세요.";
  return e && e.message ? e.message : "알 수 없는 오류가 발생했습니다.";
}

function refusalText(msg) {
  const cat = msg.stop_details && msg.stop_details.category ? ` (${msg.stop_details.category})` : "";
  return "AI가 이 요청에 대한 작성을 거절했습니다" + cat + ". 주제 표현을 바꿔 다시 시도해 주세요.";
}

// 서버 측 거절 대체(fallbacks)를 기본으로 켭니다. 계정에서 지원하지 않으면(400) 대체 없이 재시도합니다.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

// ---------- 블로그: 스트리밍 텍스트 생성 ----------
export async function streamText({ system, prompt, effort = "medium", onText, signal }) {
  const c = client();
  const base = {
    model: MODEL,
    max_tokens: 64000,
    output_config: { effort },
    system,
    messages: [{ role: "user", content: prompt }],
  };
  const run = async (params) => {
    const stream = c.beta.messages.stream(params, { signal });
    stream.on("text", (delta) => onText && onText(delta));
    return stream.finalMessage();
  };
  let msg;
  try { msg = await run({ ...base, ...FALLBACK }); }
  catch (e) {
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message || "")) msg = await run(base);
    else throw e;
  }
  if (msg.stop_reason === "refusal") throw new Error(refusalText(msg));
  return msg;
}

// ---------- 카드뉴스: 구조화(JSON) 생성 ----------
export async function generateJSON({ system, prompt, schema, effort = "medium", signal }) {
  const c = client();
  const base = {
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort, format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: prompt }],
  };
  let msg;
  try { msg = await c.beta.messages.create({ ...base, ...FALLBACK }, { signal }); }
  catch (e) {
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(e.message || "")) msg = await c.beta.messages.create(base, { signal });
    else throw e;
  }
  if (msg.stop_reason === "refusal") throw new Error(refusalText(msg));
  if (msg.stop_reason === "max_tokens") throw new Error("응답이 너무 길어 중간에 끊겼습니다. 장수를 줄여 다시 시도해 주세요.");
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return JSON.parse(text);
}

// ---------- AI 설정 모달 (두 페이지 공통) ----------
export function mountKeyDialog() {
  const btn = document.getElementById("keyBtn");
  const dlg = document.getElementById("keyDlg");
  const inp = document.getElementById("keyInput");
  const st = document.getElementById("keyState");
  const refresh = () => {
    const k = getKey();
    btn.classList.toggle("ok", !!k);
    btn.querySelector(".lbl").textContent = k ? "AI 연결됨" : "AI 설정";
    st.textContent = k ? "저장된 키: " + maskKey(k) : "저장된 키가 없습니다.";
  };
  btn.addEventListener("click", () => { inp.value = ""; refresh(); dlg.showModal(); inp.focus(); });
  document.getElementById("keySave").addEventListener("click", (e) => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v.startsWith("sk-ant-")) { st.textContent = "Anthropic API 키는 sk-ant- 로 시작합니다."; return; }
    if (!setKey(v)) { st.textContent = "이 브라우저에서는 저장할 수 없습니다(사생활 보호 모드 등)."; return; }
    refresh(); dlg.close();
  });
  document.getElementById("keyDel").addEventListener("click", (e) => { e.preventDefault(); setKey(""); refresh(); });
  document.getElementById("keyClose").addEventListener("click", (e) => { e.preventDefault(); dlg.close(); });
  refresh();
  return refresh;
}

// 모바일 메뉴 (도구 페이지 헤더)
export function mountMenu() {
  const burger = document.querySelector(".burger"), drawer = document.getElementById("drawer");
  if (!burger || !drawer) return;
  const icon = burger.querySelector(".ms");
  const set = (o) => { drawer.classList.toggle("open", o); burger.setAttribute("aria-expanded", o); icon.textContent = o ? "close" : "menu"; };
  burger.addEventListener("click", () => set(!drawer.classList.contains("open")));
  drawer.addEventListener("click", (e) => { if (e.target.tagName === "A") set(false); });
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {} ta.remove(); return ok;
  }
}

export function download(name, blob) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
