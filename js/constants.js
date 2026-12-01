// 2027-01-01 00:00 (한국 시간) = 2026-12-31 15:00 UTC
// ⚠ firestore.rules 의 NEW_YEAR 값과 반드시 같아야 합니다.
export const NEW_YEAR_MS = 1798729200000;

export const LIMITS = {
  nickname: 10,      // 메시지 작성자 이름
  ownerNick: 12,     // 나무 주인 닉네임
  bio: 40,
  text: 500,
  drawingChars: 200000, // 손글씨 이미지 최대 크기(문자 수, 약 150KB)
  cooldownSec: 20,      // 연속 작성 간격
  dailyMax: 30,         // 24시간 최대 작성 수
};

// ⚠ 아래 id 목록은 firestore.rules 와 같아야 합니다.
export const ITEMS = [
  { id: "pouch", emoji: "🧧", name: "복주머니" },
  { id: "sheep", emoji: "🐑", name: "아기 양" },
  { id: "kite", emoji: "🪁", name: "연" },
  { id: "soup", emoji: "🍲", name: "떡국" },
  { id: "blossom", emoji: "🌸", name: "매화" },
  { id: "tangerine", emoji: "🍊", name: "귤" },
  { id: "sunrise", emoji: "🌅", name: "해돋이" },
  { id: "star", emoji: "⭐", name: "별" },
  { id: "bell", emoji: "🔔", name: "종" },
  { id: "letter", emoji: "💌", name: "편지" },
  { id: "clover", emoji: "🍀", name: "행운" },
  { id: "ricecake", emoji: "🍡", name: "떡" },
];
export const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export const AVATARS = [
  { id: "sheep", emoji: "🐑" }, { id: "tiger", emoji: "🐯" },
  { id: "rabbit", emoji: "🐰" }, { id: "bear", emoji: "🐻" },
  { id: "cat", emoji: "🐱" }, { id: "dog", emoji: "🐶" },
  { id: "fox", emoji: "🦊" }, { id: "panda", emoji: "🐼" },
  { id: "penguin", emoji: "🐧" }, { id: "chick", emoji: "🐥" },
  { id: "unicorn", emoji: "🦄" }, { id: "snowman", emoji: "⛄" },
];
export const AVATAR_MAP = Object.fromEntries(AVATARS.map((a) => [a.id, a]));

// layout: "tree" = 나무에 장식 걸기, "board" = 보드에 바로 손글씨 남기기
// ⚠ id 목록은 firestore.rules 의 테마 목록과 같아야 합니다.
export const THEMES = [
  { id: "dawn", name: "🌅 새해 해돋이", layout: "tree" },
  { id: "night", name: "🌌 별이 빛나는 밤", layout: "tree" },
  { id: "snow", name: "❄️ 눈 오는 날", layout: "tree" },
  { id: "lunar", name: "🧧 황금 설날", layout: "tree" },
  { id: "whiteboard", name: "🖊 화이트보드", layout: "board" },
  { id: "cork", name: "📌 코르크 게시판", layout: "board" },
  { id: "chalk", name: "🖍 칠판", layout: "board" },
];
export const THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.id, t]));

export const PAPERS = [
  { id: "cream", name: "크림" },
  { id: "pink", name: "분홍" },
  { id: "sky", name: "하늘" },
  { id: "mint", name: "민트" },
];

export const PEN_COLORS = [
  "#222222", "#e53935", "#fb8c00", "#fdd835", "#43a047",
  "#1e88e5", "#8e24aa", "#ec407a", "#6d4c41", "#ffffff",
];
