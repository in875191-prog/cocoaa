// Firebase 초기화와 공통 함수
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInAnonymously,
  signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, collection, query,
  orderBy, limit, getDocs, writeBatch, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
import { firebaseConfig, RECAPTCHA_V3_SITE_KEY } from "./config.js";

export const isConfigured = !String(firebaseConfig.apiKey).startsWith("YOUR_");

export const app = initializeApp(firebaseConfig);
if (RECAPTCHA_V3_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(RECAPTCHA_V3_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}
export const auth = getAuth(app);
auth.languageCode = "ko";
export const db = getFirestore(app);

export {
  doc, getDoc, setDoc, updateDoc, collection, query, orderBy, limit,
  getDocs, writeBatch, serverTimestamp,
};

/** 첫 로그인 상태가 확정될 때까지 기다림 */
export function waitForUser() {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); });
  });
}
export const onUser = (cb) => onAuthStateChanged(auth, cb);

export const isGoogleUser = (u) =>
  !!u && !u.isAnonymous && u.providerData.some((p) => p.providerId === "google.com");

export async function loginWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

/** 방문자용: 로그인 안 되어 있으면 익명 로그인(도배 방지용 식별자) */
export async function ensureVisitor() {
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

export const logout = () => signOut(auth);

export function authErrorMessage(e) {
  const code = e?.code || "";
  if (code.includes("popup-closed") || code.includes("cancelled-popup")) return "로그인 창이 닫혔어요.";
  if (code.includes("popup-blocked")) return "팝업이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.";
  if (code.includes("unauthorized-domain")) return "이 주소는 로그인이 허용되지 않았어요. (Firebase 승인된 도메인 확인)";
  if (code.includes("too-many-requests")) return "시도가 너무 많아요. 잠시 후 다시 해 주세요.";
  if (code.includes("network")) return "네트워크 연결을 확인해 주세요.";
  if (code.includes("operation-not-allowed")) return "이 로그인 방식이 꺼져 있어요. (Firebase 콘솔 확인)";
  return "로그인에 실패했어요. 다시 시도해 주세요.";
}
