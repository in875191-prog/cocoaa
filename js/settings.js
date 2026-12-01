import { AVATARS, THEMES, LIMITS } from "./constants.js";
import { $, $$, el, toast, setTheme, setBusy, pageUrl } from "./ui.js";

let fb;
try { fb = await import("./fb.js"); }
catch (e) { console.error(e); $("#loading").textContent = "연결에 실패했어요."; }

let data = null;
let uid = null;

function pickGrid(box, list, current, onPick, label = (x) => x.emoji) {
  box.replaceChildren(...list.map((x) =>
    el("button", {
      type: "button", class: (box.id === "themes" ? "chip" : "avatar-opt") + (x.id === current ? " on" : ""),
      text: label(x), "data-id": x.id,
      onclick: () => {
        onPick(x.id);
        $$("button", box).forEach((b) => b.classList.toggle("on", b.dataset.id === x.id));
      },
    })
  ));
}

function renderThemes() {
  $("#themes").replaceChildren(...THEMES.map((t) =>
    el("button", {
      type: "button", class: "theme-opt" + (t.id === data.theme ? " on" : ""),
      onclick: () => { data.theme = t.id; setTheme(t.id); renderThemes(); },
    },
      el("span", { class: `tp tp-${t.id}`, "aria-hidden": "true" }),
      el("span", { class: "tn" }, el("b", { text: t.name }), el("small", { text: t.layout === "board" ? "보드에 손글씨" : "나무에 장식" })),
    )
  ));
  $("#previewTheme").href = pageUrl("tree.html", { demo: 1, theme: data.theme });
}

function fill() {
  $("#nickname").value = data.nickname;
  $("#bio").value = data.bio || "";
  pickGrid($("#avatars"), AVATARS, data.avatar, (id) => (data.avatar = id));
  renderThemes();
  $(`input[name=visibility][value=${data.visibility}]`).checked = true;
  $(`input[name=writePolicy][value=${data.writePolicy}]`).checked = true;
  $("#lock").checked = !!data.lockUntilNewYear;
  setTheme(data.theme);
  $("#myTree").href = pageUrl("tree.html", { u: uid });
  $("#back").href = pageUrl("tree.html", { u: uid });
  $("#loading").hidden = true;
  $("#form").hidden = false;
}

if (fb) {
  const user = await fb.waitForUser();
  if (!fb.isGoogleUser(user)) {
    location.replace("index.html");
  } else {
    uid = user.uid;
    const snap = await fb.getDoc(fb.doc(fb.db, "trees", uid));
    if (!snap.exists()) location.replace("index.html");
    else { data = snap.data(); fill(); }
  }
}

$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nickname = $("#nickname").value.trim();
  const bio = $("#bio").value.trim();
  if (!nickname) return toast("닉네임을 적어 주세요.");
  if (nickname.length > LIMITS.ownerNick) return toast(`닉네임은 ${LIMITS.ownerNick}자까지예요.`);
  if (bio.length > LIMITS.bio) return toast(`소개는 ${LIMITS.bio}자까지예요.`);
  const btn = $("#btnSave");
  setBusy(btn, true, "저장 중…");
  try {
    await fb.updateDoc(fb.doc(fb.db, "trees", uid), {
      nickname, bio, avatar: data.avatar, theme: data.theme,
      visibility: $("input[name=visibility]:checked").value,
      writePolicy: $("input[name=writePolicy]:checked").value,
      lockUntilNewYear: $("#lock").checked,
      updatedAt: fb.serverTimestamp(),
    });
    toast("저장했어요! ✨");
  } catch (err) {
    console.error(err);
    toast("저장하지 못했어요. 다시 로그인해 보세요.");
  } finally {
    setBusy(btn, false);
  }
});

$("#btnLogout").addEventListener("click", async () => {
  await fb.logout();
  location.replace("index.html");
});

$("#btnDelete").addEventListener("click", async (e) => {
  const typed = prompt(`정말 삭제하려면 닉네임 "${data.nickname}"을(를) 그대로 입력하세요.`);
  if (typed === null) return;
  if (typed.trim() !== data.nickname) return toast("닉네임이 맞지 않아요.");
  const btn = e.currentTarget;
  setBusy(btn, true, "삭제 중…");
  try {
    // 장식 id = 편지 id 이므로 장식 목록으로 둘 다 지움
    const os = await fb.getDocs(fb.collection(fb.db, "trees", uid, "ornaments"));
    const ids = os.docs.map((d) => d.id);
    for (let i = 0; i < ids.length; i += 200) {
      const batch = fb.writeBatch(fb.db);
      for (const id of ids.slice(i, i + 200)) {
        batch.delete(fb.doc(fb.db, "trees", uid, "ornaments", id));
        batch.delete(fb.doc(fb.db, "trees", uid, "letters", id));
      }
      await batch.commit();
    }
    const batch = fb.writeBatch(fb.db);
    batch.delete(fb.doc(fb.db, "trees", uid));
    await batch.commit();
    toast("나무를 삭제했어요.");
    setTimeout(() => location.replace("index.html"), 900);
  } catch (err) {
    console.error(err);
    toast("삭제 중 문제가 생겼어요. 다시 시도해 주세요.");
    setBusy(btn, false);
  }
});
