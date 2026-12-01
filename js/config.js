// ─────────────────────────────────────────────────────────────
// Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹) 에서 복사한 값을 붙여 넣으세요.
// 이 값들은 공개되어도 괜찮습니다. (보안은 firestore.rules 가 담당)
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "000000000000",
  appId: "YOUR_APP_ID",
};

// (선택) App Check 용 reCAPTCHA v3 사이트 키. 비워 두면 사용하지 않습니다.
export const RECAPTCHA_V3_SITE_KEY = "";
