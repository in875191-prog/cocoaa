import { ITEMS, ITEM_MAP, AVATAR_MAP, LIMITS, PAPERS, PEN_COLORS, NEW_YEAR_MS, THEME_MAP } from "./constants.js";
import {
  $, $$, el, toast, openModal, closeModal, wireModals, startCountdown, countdownText,
  isNewYear, setTheme, shareLink, setBusy, pageUrl, addSnow,
} from "./ui.js";
import { DrawPad } from "./draw.js";

const params = new URLSearchParams(location.search);
const DEMO = params.get("demo") === "1";
const treeId = params.get("u");
const layout = () => THEME_MAP[tree?.theme]?.layout || "tree";
const perPage = () => (layout() === "board" ? 8 : 10);
// 화이트보드·칠판은 편지지 대신 보드 위에 바로 씀
const surface = () => (["whiteboard", "chalk"].includes(tree?.theme) ? tree.theme : null);
const letterCache = new Map();
let demoLetters = {};
// 보드 위 메모 자리 (2열 × 4줄, %)
const BOARD_SLOTS = [[27, 13], [73, 15], [26, 38], [72, 39], [28, 63], [73, 62], [27, 87], [72, 86]];
const INKS = {
  whiteboard: ["#1b1b1b", "#2e7d32", "#d84315", "#1565c0", "#c2185b", "#6a1b9a"],
  chalk: ["#ffffff", "#ffe082", "#f8bbd0", "#b3e5fc", "#c5e1a5"],
  cork: ["#3b2a1e"],
};
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) | 0; return Math.abs(h); };
const validImg = (s) => typeof s === "string" && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const validColor = (s) => typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);
// 나무 위 장식 자리 (viewBox 400x500 기준 → %)
const SLOTS = [
  [200, 105], [135, 140], [265, 140], [85, 200], [200, 180],
  [315, 200], [150, 245], [255, 248], [100, 290], [300, 292],
].map(([x, y]) => [x / 4, y / 5]);

let fb = null;
let tree = null;
let ornaments = [];
let page = 0;
let me = null;

wireModals();
startCountdown($("#countdown"));

const isOwner = () => !DEMO && fb && fb.isGoogleUser(me) && me.uid === treeId;
const locked = () => tree?.lockUntilNewYear && !isNewYear();
const canReadContent = () => !locked() && (isOwner() || tree.visibility === "public");

// ── 시작 ───────────────────────────────────────────────
async function init() {
  if (DEMO) {
    const th = THEME_MAP[params.get("theme")] ? params.get("theme") : "dawn";
    const open = params.get("open") === "1" || THEME_MAP[th].layout === "board";
    tree = { nickname: "도재민", avatar: "sheep", bio: "2027년에도 잘 부탁해!", theme: th, visibility: open ? "public" : "private", writePolicy: "anyone", lockUntilNewYear: !open };
    const names = ["진이", "ㄹㅁ", "리코", "Ree Z", "앙버터", "민트초코", "수연", "하늘", "ㅈㅇ", "콩떡", "새벽", "단비"];
    const msgs = ["리코야 사랑해 ♡", "새해 복 많이 받아!!", "2027년도 화이팅~♡", "항상 응원합니다!", "건강하고 행복하자 🍀", "올해는 꼭 같이 여행 가자", "떡국 먹고 한 살 더!", "늘 고마워 :)", "대박 나는 한 해 되길", "우리 자주 보자!", "소원 다 이뤄지길 ⭐", "해피 뉴 이어!"];
    const ink = INKS[th] || INKS.whiteboard;
    ornaments = names.map((n, i) => ({ id: "d" + i, nickname: n, item: ITEMS[i % ITEMS.length].id }));
    demoLetters = Object.fromEntries(names.map((n, i) => ["d" + i, {
      nickname: n, text: msgs[i], textColor: ink[hash("d" + i) % ink.length], paper: PAPERS[i % PAPERS.length].id, drawing: "",
    }]));
    return render();
  }
  if (!treeId || !/^[A-Za-z0-9]{10,64}$/.test(treeId)) return notFound();
  try {
    fb = await import("./fb.js");
  } catch (e) {
    console.error(e);
    return notFound("연결에 실패했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (!fb.isConfigured) return notFound("사이트 설정(js/config.js)이 아직 안 됐어요.");
  me = await fb.waitForUser();
  fb.onUser((u) => { me = u; renderActions(); renderBadges(); });
  await load();
}

async function load() {
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, "trees", treeId));
    if (!snap.exists()) return notFound();
    tree = snap.data();
    const q = fb.query(
      fb.collection(fb.db, "trees", treeId, "ornaments"),
      fb.orderBy("createdAt", "asc"),
      fb.limit(500),
    );
    const os = await fb.getDocs(q);
    ornaments = os.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  } catch (e) {
    console.error(e);
    notFound("나무를 불러오지 못했어요.");
  }
}

function notFound(msg = "나무를 찾을 수 없어요. 링크를 다시 확인해 주세요.") {
  $("#ownerNick").textContent = "앗!";
  $(".tree-title span").textContent = "";
  $("#stage").replaceChildren(el("div", { class: "empty-note big", text: msg }));
  $("#stage").hidden = false;
  $("#board").hidden = true;
  $("#pager").hidden = true;
  $(".count").hidden = true;
  $("#actions").replaceChildren(el("a", { class: "btn primary big", href: "index.html", text: "내 소원나무 만들러 가기" }));
}

// ── 그리기 ─────────────────────────────────────────────
function render() {
  setTheme(tree.theme);
  if (tree.theme === "snow" && !$("#snow").childElementCount) addSnow($("#snow"), 60);
  const isBoard = layout() === "board";
  $("#stage").hidden = isBoard;
  $("#board").hidden = !isBoard;
  $("#board").className = `board board-${tree.theme}`;
  $(".tree-title span").textContent = isBoard ? "님의 새해 보드" : "님의 소원나무";
  document.title = `${tree.nickname}님의 소원나무 · 복걸어줘 2027`;
  $("#ownerNick").textContent = tree.nickname;
  $("#avatar").textContent = AVATAR_MAP[tree.avatar]?.emoji || "🐑";
  $("#bio").hidden = !tree.bio;
  $("#bio").textContent = tree.bio || "";
  $("#count").textContent = ornaments.length;
  renderBadges();
  renderOrnaments();
  renderActions();
}

function renderBadges() {
  if (!tree) return;
  const b = [];
  b.push(el("span", { class: "badge", text: tree.visibility === "private" ? "🔒 비공개 나무" : "🌐 공개 나무" }));
  if (tree.lockUntilNewYear && !isNewYear()) b.push(el("span", { class: "badge", text: "🎆 1월 1일 0시 공개" }));
  if (tree.writePolicy === "signedIn") b.push(el("span", { class: "badge", text: "🔑 로그인 후 작성" }));
  $("#badges").replaceChildren(...b);
  $("#btnSettings").hidden = !isOwner();
}

function renderOrnaments() {
  const per = perPage();
  const pages = Math.max(1, Math.ceil(ornaments.length / per));
  page = Math.min(page, pages - 1);
  const list = ornaments.slice(page * per, page * per + per);
  if (layout() === "board") renderBoard(list);
  else renderTree(list);
  $("#pageNum").textContent = `${page + 1} / ${pages}`;
  $("#prev").disabled = page === 0;
  $("#next").disabled = page >= pages - 1;
}

function renderTree(list) {
  $("#ornaments").replaceChildren(
    ...list.map((o, i) => {
      const [x, y] = SLOTS[i];
      const item = ITEM_MAP[o.item] || ITEMS[0];
      const b = el("button", {
        class: "orn", type: "button",
        "aria-label": `${o.nickname}님의 ${item.name}`,
        onclick: () => openLetter(o),
      },
        el("span", { class: "orn-name", text: o.nickname }),
        el("span", { class: "orn-emoji", text: item.emoji }),
      );
      b.style.left = x + "%";
      b.style.top = y + "%";
      b.style.animationDelay = (i * 0.37) % 2 + "s";
      return b;
    })
  );
  $("#emptyNote").hidden = ornaments.length > 0;
}

// 보드: 읽을 수 있으면 손글씨·글이 보드 위에 그대로, 아니면 이름과 자석만
function renderBoard(list) {
  const ink = INKS[tree.theme] || INKS.whiteboard;
  const readable = canReadContent();
  const notes = list.map((o, i) => {
    const item = ITEM_MAP[o.item] || ITEMS[0];
    const h = hash(o.id);
    const [x, y] = BOARD_SLOTS[i];
    const d = readable ? letterCache.get(o.id) : null;
    const paper = d && PAPERS.some((p) => p.id === d.paper) ? d.paper : "cream";
    const n = el("button", {
      type: "button",
      class: `note ${d ? "open" : "closed"}` + (tree.theme === "cork" && d ? ` paper-${paper}` : ""),
      "aria-label": `${o.nickname}님의 글`,
      onclick: () => openLetter(o),
    }, el("span", { class: "magnet", text: item.emoji }));
    n.style.left = x + ((h % 7) - 3) + "%";
    n.style.top = y + (((h >> 3) % 5) - 2) + "%";
    n.style.setProperty("--rot", ((h >> 5) % 13) - 6 + "deg");
    n.style.setProperty("--ink", ink[h % ink.length]);
    if (d) {
      if (validImg(d.drawing)) n.append(el("img", { class: "note-img", src: d.drawing, alt: "", loading: "lazy" }));
      if (d.text) {
        const p = el("p", { class: "note-text", text: d.text });
        if (validColor(d.textColor)) p.style.color = d.textColor;
        n.append(p);
      }
      n.append(el("span", { class: "note-name", text: `- ${d.nickname}` }));
    } else {
      const sub = readable
        ? (letterCache.has(o.id) ? "열 수 없는 글" : "불러오는 중…")
        : (locked() ? "🎆 1월 1일에 열려요" : "🤫 비밀 편지");
      n.append(el("span", { class: "note-name big", text: `From. ${o.nickname}` }), el("span", { class: "note-sub", text: sub }));
    }
    return n;
  });
  if (!list.length) notes.push(el("div", { class: "empty-note", text: "아직 남겨진 글이 없어요. 첫 번째로 적어 주세요!" }));
  $("#boardNotes").replaceChildren(...notes);

  if (readable) {
    const missing = list.filter((o) => !letterCache.has(o.id));
    if (missing.length) {
      const myPage = page;
      Promise.all(missing.map((o) => getLetter(o.id).catch(() => null))).then(() => {
        if (page === myPage && layout() === "board") renderBoard(list);
      });
    }
  }
}

async function getLetter(id) {
  if (letterCache.has(id)) return letterCache.get(id);
  let d = null;
  try {
    if (DEMO) d = demoLetters[id] || null;
    else {
      const snap = await fb.getDoc(fb.doc(fb.db, "trees", treeId, "letters", id));
      d = snap.exists() ? snap.data() : null;
    }
  } catch (e) {
    letterCache.set(id, null);
    throw e;
  }
  letterCache.set(id, d);
  return d;
}
$("#prev").addEventListener("click", () => { page--; renderOrnaments(); });
$("#next").addEventListener("click", () => { page++; renderOrnaments(); });

function renderActions() {
  if (!tree) return;
  const box = $("#actions");
  const shareUrl = DEMO ? location.href : pageUrl("tree.html", { u: treeId });
  if (isOwner()) {
    box.replaceChildren(
      el("button", { class: "btn light", text: "⚙ 설정", onclick: () => (location.href = "settings.html") }),
      el("button", { class: "btn primary", text: "🔗 링크 공유하기", onclick: () => shareLink(shareUrl, `${tree.nickname}님의 소원나무`) }),
    );
  } else {
    box.replaceChildren(
      el("a", { class: "btn light", href: "index.html", text: "🌱 나도 만들기" }),
      el("button", { class: "btn primary", text: layout() === "board" ? "✍ 글 남기기" : "🧧 복 걸어주기", onclick: openWrite }),
    );
  }
  $("#btnSettings").hidden = !isOwner();
}

// ── 편지 읽기 ──────────────────────────────────────────
function lockedView(o) {
  return [
    el("div", { class: "lock-big", text: "🔒" }),
    el("p", { class: "center", text: `${o.nickname}님이 걸어 준 복이에요.` }),
    el("p", { class: "center strong", text: "2027년 1월 1일 0시에 열려요!" }),
    el("p", { class: "center countdown small", text: countdownText() }),
  ];
}

async function openLetter(o) {
  const item = ITEM_MAP[o.item] || ITEMS[0];
  $("#readTitle").textContent = `${item.emoji} From. ${o.nickname}`;
  $("#readFoot").replaceChildren();
  const body = $("#readBody");

  if (!isOwner() && tree.visibility === "private") {
    body.replaceChildren(
      el("div", { class: "lock-big", text: "🤫" }),
      el("p", { class: "center", text: "나무 주인만 볼 수 있는 편지예요." }),
    );
    return openModal("dlgRead");
  }
  if (locked()) {
    body.replaceChildren(...lockedView(o));
    if (isOwner()) $("#readFoot").replaceChildren(deleteBtn(o));
    return openModal("dlgRead");
  }
  body.replaceChildren(el("p", { class: "center", text: "편지를 여는 중… ✉️" }));
  openModal("dlgRead");
  try {
    const d = await getLetter(o.id);
    if (!d) { body.replaceChildren(el("p", { class: "center", text: "열 수 없는 편지예요." })); return; }
    body.replaceChildren(letterCard(d));
    if (isOwner()) $("#readFoot").replaceChildren(deleteBtn(o));
  } catch (e) {
    console.error(e);
    body.replaceChildren(el("p", { class: "center", text: "이 편지를 볼 수 있는 권한이 없어요." }));
  }
}

function letterCard(d) {
  const sf = surface();
  const cls = sf ? `surface-${sf}` : `paper-${PAPERS.some((p) => p.id === d.paper) ? d.paper : "cream"}`;
  const card = el("div", { class: `letter-paper view ${cls}` });
  if (d.text) {
    const p = el("p", { class: "letter-text", text: d.text });
    if (validColor(d.textColor)) p.style.color = d.textColor;
    card.append(p);
  }
  if (validImg(d.drawing)) {
    card.append(el("img", { class: "letter-img", src: d.drawing, alt: `${d.nickname}님의 손글씨` }));
  }
  card.append(el("p", { class: "letter-from", text: `From. ${d.nickname}` }));
  return card;
}

function deleteBtn(o) {
  return el("button", {
    class: "btn ghost", text: "🗑 이 복 떼어내기",
    onclick: async (e) => {
      if (!confirm(`${o.nickname}님의 편지를 삭제할까요? 되돌릴 수 없어요.`)) return;
      setBusy(e.currentTarget, true, "삭제 중…");
      try {
        const batch = fb.writeBatch(fb.db);
        batch.delete(fb.doc(fb.db, "trees", treeId, "letters", o.id));
        batch.delete(fb.doc(fb.db, "trees", treeId, "ornaments", o.id));
        await batch.commit();
        ornaments = ornaments.filter((x) => x.id !== o.id);
        letterCache.delete(o.id);
        closeModal("dlgRead");
        render();
        toast("삭제했어요.");
      } catch (err) {
        console.error(err);
        toast("삭제하지 못했어요.");
        setBusy(e.currentTarget, false);
      }
    },
  });
}

// ── 편지 쓰기 ──────────────────────────────────────────
const compose = { item: ITEMS[0].id, paper: "cream", textColor: "#222222", tab: "text" };
let pad = null;

function buildComposer() {
  $("#itemGrid").replaceChildren(...ITEMS.map((it) =>
    el("button", {
      type: "button", class: "item-opt" + (it.id === compose.item ? " on" : ""), "data-id": it.id,
      onclick: () => { compose.item = it.id; $$(".item-opt").forEach((b) => b.classList.toggle("on", b.dataset.id === it.id)); },
    }, el("span", { class: "e", text: it.emoji }), el("span", { class: "n", text: it.name }))
  ));
  $("#paperRow").replaceChildren(...PAPERS.map((p) =>
    el("button", {
      type: "button", class: `paper-opt paper-${p.id}` + (p.id === compose.paper ? " on" : ""), "data-id": p.id, text: p.name,
      onclick: () => {
        compose.paper = p.id;
        $$(".paper-opt").forEach((b) => b.classList.toggle("on", b.dataset.id === p.id));
        $("#composePaper").className = `letter-paper paper-${p.id}`;
      },
    })
  ));
  const sf = surface();
  $("#paperRow").hidden = !!sf;
  $("#composePaper").className = sf ? `letter-paper surface-${sf}` : `letter-paper paper-${compose.paper}`;
  if (sf === "chalk") compose.textColor = "#ffffff";

  // 글자 색
  const txt = $("#txt");
  $("#textColors").replaceChildren(...PEN_COLORS.filter((c) => sf === "chalk" || c !== "#ffffff").map((c) => {
    const b = el("button", { type: "button", class: "sw" + (c === compose.textColor ? " on" : ""), "aria-label": c, "data-c": c,
      onclick: () => { compose.textColor = c; txt.style.color = c; $$("#textColors .sw").forEach((x) => x.classList.toggle("on", x.dataset.c === c)); } });
    b.style.background = c;
    return b;
  }));
  txt.style.color = compose.textColor;
  txt.addEventListener("input", () => { $("#txtCount").textContent = txt.value.length; });

  // 손글씨 패드
  pad = new DrawPad($("#pad"));
  if (sf === "chalk") pad.color = "#ffffff";
  const setPenColor = (c) => {
    pad.color = c; pad.erase = false;
    $("#btnEraser").setAttribute("aria-pressed", "false");
    $$("#penColors .sw").forEach((x) => x.classList.toggle("on", x.dataset.c === c));
  };
  $("#penColors").replaceChildren(...PEN_COLORS.map((c) => {
    const b = el("button", { type: "button", class: "sw" + (c === pad.color ? " on" : ""), "aria-label": c, "data-c": c, onclick: () => setPenColor(c) });
    b.style.background = c;
    return b;
  }));
  $("#penCustom").addEventListener("input", (e) => setPenColor(e.target.value));
  $("#penSizes").replaceChildren(...[3, 6, 12, 20].map((s) => {
    const b = el("button", { type: "button", class: "size" + (s === pad.size ? " on" : ""), "aria-label": `굵기 ${s}`, "data-s": s,
      onclick: () => { pad.size = s; $$("#penSizes .size").forEach((x) => x.classList.toggle("on", +x.dataset.s === s)); } },
      el("i"));
    b.firstChild.style.width = b.firstChild.style.height = Math.max(4, s * 0.9) + "px";
    return b;
  }));
  $("#btnEraser").addEventListener("click", (e) => {
    pad.erase = !pad.erase;
    e.currentTarget.setAttribute("aria-pressed", String(pad.erase));
  });
  $("#btnUndo").addEventListener("click", () => pad.undo());
  $("#btnClear").addEventListener("click", () => { if (!pad.isEmpty() && confirm("손글씨를 전부 지울까요?")) pad.clear(); });

  for (const t of $$(".tab")) {
    t.addEventListener("click", () => {
      compose.tab = t.dataset.tab;
      $$(".tab").forEach((x) => x.classList.toggle("on", x === t));
      $("#paneText").hidden = compose.tab !== "text";
      $("#paneDraw").hidden = compose.tab !== "draw";
    });
  }
  $("#btnSend").addEventListener("click", submit);
  $("#btnLoginWrite").addEventListener("click", async (e) => {
    setBusy(e.currentTarget, true, "로그인 중…");
    try {
      me = await fb.loginWithGoogle();
      closeModal("dlgLogin");
      if (me.uid === treeId) { renderActions(); return toast("내 나무에는 복을 걸 수 없어요."); }
      openModal("dlgWrite");
    } catch (err) { toast(fb.authErrorMessage(err)); }
    finally { setBusy(e.currentTarget, false); }
  });
}

function openWrite() {
  if (!pad) buildComposer();
  const needLogin = tree.writePolicy === "signedIn" && !(fb && fb.isGoogleUser(me));
  if (!DEMO && needLogin) return openModal("dlgLogin");
  $("#writeHint").textContent = tree.visibility === "private"
    ? "🔒 이 편지는 나무 주인만 읽을 수 있어요."
    : "🌐 공개 나무라서 링크를 가진 사람은 누구나 읽을 수 있어요.";
  if (tree.lockUntilNewYear && !isNewYear()) $("#writeHint").textContent += " 1월 1일 0시에 열려요.";
  openModal("dlgWrite");
}

async function submit(e) {
  const btn = e.currentTarget;
  const nickname = $("#nick").value.trim();
  const text = $("#txt").value.trim();
  if (!nickname) return toast("보내는 사람 이름을 적어 주세요.");
  if (nickname.length > LIMITS.nickname) return toast(`이름은 ${LIMITS.nickname}자까지예요.`);
  if (text.length > LIMITS.text) return toast(`글은 ${LIMITS.text}자까지예요.`);
  const drawing = pad.export(LIMITS.drawingChars);
  if (drawing === null) return toast("손글씨가 너무 복잡해요. 조금 지우고 다시 해 주세요.");
  if (!text && !drawing) return toast("글이나 손글씨를 남겨 주세요.");

  if (DEMO) { closeModal("dlgWrite"); return toast("데모에서는 저장되지 않아요 🙂"); }

  setBusy(btn, true, "거는 중…");
  try {
    if (tree.writePolicy === "signedIn" && !fb.isGoogleUser(fb.auth.currentUser)) {
      setBusy(btn, false); closeModal("dlgWrite"); return openModal("dlgLogin");
    }
    const user = await fb.ensureVisitor();
    if (user.uid === treeId) { setBusy(btn, false); return toast("내 나무에는 복을 걸 수 없어요."); }

    // 도배 방지 기록 (규칙에서 서버 시간으로 다시 검사함)
    const rlRef = fb.doc(fb.db, "ratelimits", user.uid);
    const rl = await fb.getDoc(rlRef);
    const now = Date.now();
    let rlData;
    if (!rl.exists()) {
      rlData = { last: fb.serverTimestamp(), windowStart: fb.serverTimestamp(), count: 1 };
    } else {
      const d = rl.data();
      const wait = Math.ceil((d.last.toMillis() + LIMITS.cooldownSec * 1000 - now) / 1000);
      if (wait > 0) { setBusy(btn, false); return toast(`${wait}초 뒤에 다시 걸 수 있어요.`); }
      if (now - d.windowStart.toMillis() < 86400000) {
        if (d.count >= LIMITS.dailyMax) { setBusy(btn, false); return toast(`하루에 ${LIMITS.dailyMax}개까지만 걸 수 있어요.`); }
        rlData = { last: fb.serverTimestamp(), windowStart: d.windowStart, count: d.count + 1 };
      } else {
        rlData = { last: fb.serverTimestamp(), windowStart: fb.serverTimestamp(), count: 1 };
      }
    }

    const oRef = fb.doc(fb.collection(fb.db, "trees", treeId, "ornaments"));
    const lRef = fb.doc(fb.db, "trees", treeId, "letters", oRef.id);
    const batch = fb.writeBatch(fb.db);
    batch.set(rlRef, rlData);
    batch.set(oRef, { nickname, item: compose.item, createdAt: fb.serverTimestamp() });
    batch.set(lRef, {
      authorUid: user.uid, nickname, item: compose.item, text,
      textColor: compose.textColor, paper: compose.paper, drawing,
      createdAt: fb.serverTimestamp(),
    });
    await batch.commit();

    ornaments.push({ id: oRef.id, nickname, item: compose.item });
    letterCache.set(oRef.id, { nickname, item: compose.item, text, textColor: compose.textColor, paper: compose.paper, drawing });
    page = Math.floor((ornaments.length - 1) / perPage());
    render();
    closeModal("dlgWrite");
    $("#txt").value = ""; $("#txtCount").textContent = "0"; pad.clear();
    toast("복을 걸었어요! 🧧 새해에 꼭 전해질 거예요.");
  } catch (err) {
    console.error(err);
    toast(err?.code === "permission-denied"
      ? "지금은 걸 수 없어요. 잠시 후 다시 시도해 주세요."
      : "저장하지 못했어요. 네트워크를 확인해 주세요.");
  } finally {
    setBusy(btn, false);
  }
}

// 새해가 되면 배지/잠금 자동 갱신
setInterval(() => { if (tree && Math.abs(Date.now() - NEW_YEAR_MS) < 1500) renderBadges(); }, 1000);

init();
