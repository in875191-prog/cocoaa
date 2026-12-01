import { NEW_YEAR_MS } from "./constants.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** 안전한 요소 생성기 (텍스트는 항상 textContent 로만 넣음 → XSS 방지) */
export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k === "style") Object.assign(e.style, v);
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c != null) e.append(c);
  return e;
}

let toastTimer;
export function toast(msg) {
  let t = $("#toast");
  if (!t) { t = el("div", { id: "toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

export function openModal(id) {
  const d = document.getElementById(id);
  if (d && !d.open) d.showModal();
}
export function closeModal(id) {
  const d = document.getElementById(id);
  if (d?.open) d.close();
}
// 바깥(배경) 클릭 또는 data-close 버튼으로 닫기
export function wireModals() {
  for (const d of $$("dialog")) {
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest("[data-close]")) d.close();
    });
  }
}

export const isNewYear = (now = Date.now()) => now >= NEW_YEAR_MS;

export function countdownText(now = Date.now()) {
  let s = Math.max(0, Math.floor((NEW_YEAR_MS - now) / 1000));
  if (s === 0) return "🎉 2027년, 새해 복 많이 받으세요!";
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  const p = (n) => String(n).padStart(2, "0");
  return `2027년까지 D-${d} · ${p(h)}:${p(m)}:${p(s)}`;
}
export function startCountdown(node) {
  if (!node) return;
  const tick = () => { node.textContent = countdownText(); };
  tick();
  setInterval(tick, 1000);
}

export function setTheme(theme) {
  document.body.dataset.theme = theme || "dawn";
}

export async function shareLink(url, title) {
  if (navigator.share) {
    try { await navigator.share({ title, text: "새해 복 걸어줘! 🧧", url }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요! 친구에게 보내 보세요 💌"); }
  catch { prompt("아래 링크를 복사하세요", url); }
}

export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || "잠시만요…"; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

/** 사이트 기본 경로 (GitHub Pages 의 /저장소이름/ 대응) */
export function pageUrl(page, params = {}) {
  const u = new URL(page, location.href);
  u.search = new URLSearchParams(params).toString();
  u.hash = "";
  return u.toString();
}

export function addSnow(container, count = 40) {
  if (!container) return;
  for (let i = 0; i < count; i++) {
    const f = el("span", { class: "flake", "aria-hidden": "true" });
    f.style.left = Math.random() * 100 + "%";
    f.style.animationDuration = 6 + Math.random() * 8 + "s";
    f.style.animationDelay = -Math.random() * 14 + "s";
    f.style.opacity = 0.3 + Math.random() * 0.6;
    const s = 3 + Math.random() * 5;
    f.style.width = f.style.height = s + "px";
    container.append(f);
  }
}
