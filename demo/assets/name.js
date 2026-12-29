// 姓名欄只收中文和英文；其他字元直接擋下，並在上方小字列出擋了哪些。伺服器也會再檢查一次
for (const input of document.querySelectorAll('input[data-name]')) {
  const hint = document.querySelector(`[data-hint="${input.name}"]`);
  let bad = [], at = 0;
  const clean = e => {
    if (e.isComposing) return; // 中文輸入法選字途中先不處理，選完再檢查
    const out = [], v = input.value.replace(/[^\p{Script=Han}\p{Script=Latin} .'’-]/gu, c => { out.push(c); return ''; }).replace(/^[ .'’-]+/, s => { out.push(...s); return ''; });
    if (v !== input.value) input.value = v;
    if (out.length) { bad = [...new Set([...bad, ...out])]; at = Date.now(); }
    else if (Date.now() - at > 3000) bad = []; // 提示至少留 3 秒，下次輸入正確才消失
    hint.textContent = bad.length ? hint.dataset.text + bad.map(c => /\s/.test(c) ? hint.dataset.space : c).join('　') : '';
  };
  input.addEventListener('input', clean);
  input.addEventListener('compositionend', () => { clean({}); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
