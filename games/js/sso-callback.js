(async () => {
  const msg = document.getElementById("msg");
  if (!window.SSO) { msg.innerHTML = '这里不支持登录。<a href="index.html">回到游戏</a>'; return; }
  const { back, error } = await window.SSO.finish();
  if (!error) { location.replace(back); return; }
  msg.textContent = error + "。";
  const link = document.createElement("a");
  link.href = back; link.textContent = "回到游戏";
  msg.append(" ", link);
})();
