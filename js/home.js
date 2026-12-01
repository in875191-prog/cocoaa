import { AVATARS, LIMITS } from "./constants.js";
import { $, $$, el, toast, startCountdown, addSnow, setBusy, pageUrl } from "./ui.js";

startCountdown($("#countdown"));
addSnow($("#snow"), 30);

const show = (id) => {
  for (const b of ["#boxLogin", "#boxCreate", "#boxMine", "#boxSetup"]) $(b).hidden = b !== id;
};

let fb;
try {
  fb = await import("./fb.js");
} catch (e) {
  console.error(e);
  show("#boxSetup");
}

let chosenAvatar = "sheep";
function renderAvatars() {
  const grid = $("#newAvatar");
  grid.replaceChildren(
    ...AVATARS.map((a) =>
      el("button", {
        type: "button", class: "avatar-opt" + (a.id === chosenAvatar ? " on" : ""),
        "aria-label": a.id, text: a.emoji,
        onclick: () => { chosenAvatar = a.id; renderAvatars(); },
      })
    )
  );
}

async function route(user) {
  if (!user || !fb.isGoogleUser(user)) return show("#boxLogin");
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, "trees", user.uid));
    if (snap.exists()) {
      $("#hello").textContent = `${snap.data().nickname}님, 반가워요! 👋`;
      $("#linkMine").href = pageUrl("tree.html", { u: user.uid });
      show("#boxMine");
    } else {
      renderAvatars();
      show("#boxCreate");
    }
  } catch (e) {
    console.error(e);
    toast("정보를 불러오지 못했어요. 새로고침해 주세요.");
  }
}

if (fb) {
  if (!fb.isConfigured) {
    show("#boxSetup");
  } else {
    fb.onUser(route);

    $("#btnLogin").addEventListener("click", async (e) => {
      setBusy(e.currentTarget, true, "로그인 중…");
      try { await fb.loginWithGoogle(); }
      catch (err) { toast(fb.authErrorMessage(err)); }
      finally { setBusy(e.currentTarget, false); }
    });

    $("#btnCreate").addEventListener("click", async (e) => {
      const nickname = $("#newNick").value.trim();
      if (!nickname) return toast("닉네임을 적어 주세요.");
      if (nickname.length > LIMITS.ownerNick) return toast(`닉네임은 ${LIMITS.ownerNick}자까지예요.`);
      const user = fb.auth.currentUser;
      if (!fb.isGoogleUser(user)) return toast("먼저 로그인해 주세요.");
      setBusy(e.currentTarget, true, "심는 중…");
      try {
        await fb.setDoc(fb.doc(fb.db, "trees", user.uid), {
          nickname, avatar: chosenAvatar, bio: "", theme: "dawn",
          visibility: "private", writePolicy: "anyone", lockUntilNewYear: true,
          createdAt: fb.serverTimestamp(), updatedAt: fb.serverTimestamp(),
        });
        location.href = pageUrl("tree.html", { u: user.uid });
      } catch (err) {
        console.error(err);
        toast("나무를 만들지 못했어요. 다시 시도해 주세요.");
        setBusy(e.currentTarget, false);
      }
    });

    for (const b of $$("[data-action=logout]")) {
      b.addEventListener("click", async () => { await fb.logout(); toast("로그아웃했어요."); });
    }
  }
}
