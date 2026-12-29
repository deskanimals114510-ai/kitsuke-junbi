// 家にある物のチェック。選んだ内容は保存も送信もしない。
// 数は隠した入力欄に置く(チェックと同じく、戻るボタンでブラウザが元に戻すように)。
(function () {
  const $ = (id) => document.getElementById(id);
  const form = $('conds');
  const items = Array.from(document.querySelectorAll('.item'));
  const num = (li) => li.querySelector('.n');
  let used = false;
  let undo = null;
  let last = null;

  const li2 = (name, n) => {
    const e = document.createElement('li');
    const s = document.createElement('span');
    s.textContent = name;
    e.append(s);
    if (n) { const b = document.createElement('b'); b.textContent = n; e.append(b); }
    return e;
  };
  const set = (e, t) => { if (e.textContent !== t) e.textContent = t; };

  function update() {
    const c = Object.fromEntries(new FormData(form));
    const out = { short: [], inset: [], maybe: [] };
    items.forEach((li) => {
      const d = li.dataset;
      li.hidden = !!d.kinds && !d.kinds.split(' ').includes(c.kind);
      const tx = JSON.parse(d.tx);
      set(li.querySelector('.tx'), tx[c.kind] || tx[''] || li.querySelector('.tx').textContent);
      const name = (d.nm && JSON.parse(d.nm)[c.kind]) || d.name;
      set(li.querySelector('.nt'), name);
      if (li.hidden) return;
      if (d.need) {
        const need = Number(li.querySelector('select').value || d.need);
        const n = Number(num(li).value) || 0;
        set(li.querySelector('output'), n + d.unit);
        li.querySelector('[data-d="-1"]').disabled = n === 0;
        li.querySelector('[data-d="1"]').disabled = n === 9;
        li.querySelector('.strips').replaceChildren(...Array.from({ length: Math.max(need, n) }, (_, i) => {
          const e = document.createElement('i');
          if (i < n) e.className = 'on';
          return e;
        }));
        if (n < need) out.short.push([name, `あと${need - n}${d.unit}`]);
      } else if (!li.querySelector('input').checked) {
        out['maybe' in d ? 'maybe' : 'rent' in d && c.own === 'rent' ? 'inset' : 'short'].push([name, '']);
      }
    });
    $('short').replaceChildren(...out.short.map((x) => li2(...x)));
    ['inset', 'maybe'].forEach((k) => {
      $(k).hidden = !out[k].length;
      $(k).querySelector('ul').replaceChildren(...out[k].map((x) => li2(...x)));
    });
    const n = out.short.length;
    $('done').hidden = n > 0;
    $('rent').hidden = c.own !== 'rent';
    // 件数は訪問着・留袖のリストの物なので、振袖と袴では出さない
    document.querySelectorAll('.cnt').forEach((e) => { e.hidden = c.kind === 'furi' || c.kind === 'hakama'; });
    document.querySelectorAll('.todo li').forEach((li) => {
      const d = li.dataset;
      li.hidden = (!!d.kinds && !d.kinds.split(' ').includes(c.kind)) || (!!d.own && d.own !== c.own);
    });
    $('bar').textContent = n ? `足りない物を見る(${n}個)` : '基本の物は足りています。確認へ';
    if (last !== null && last !== n) $('say').textContent = `足りない物 ${n}個`;
    last = n;
    $('copied').textContent = '';
  }

  const state = () => items.map((li) => (li.dataset.need ? [num(li).value, li.querySelector('select').value] : li.querySelector('input').checked));
  const restore = (s) => items.forEach((li, i) => {
    if (li.dataset.need) [num(li).value, li.querySelector('select').value] = s[i];
    else li.querySelector('input').checked = s[i];
  });
  const setUndo = (s) => { undo = s; $('reset').textContent = s ? '元に戻す' : 'チェックを全部消す'; };

  function touched() {
    setUndo(null);
    update();
    // 使われたことだけを1回送る。何を選んだかは送らない
    if (!used && window.gtag) window.gtag('event', 'check_use');
    used = true;
  }
  document.addEventListener('change', touched);
  form.addEventListener('submit', (e) => e.preventDefault());
  document.querySelectorAll('.step button').forEach((b) => b.addEventListener('click', () => {
    const li = b.closest('.item');
    num(li).value = Math.min(9, Math.max(0, (Number(num(li).value) || 0) + Number(b.dataset.d)));
    touched();
    if (b.disabled) li.querySelector(`[data-d="${-Number(b.dataset.d)}"]`).focus();
  }));
  $('reset').addEventListener('click', () => {
    const back = undo;
    const now = state();
    restore(back || items.map((li) => (li.dataset.need ? ['0', ''] : false)));
    update();
    setUndo(back ? null : now);
    $('copied').textContent = back ? '元に戻しました。' : 'チェックを消しました。';
  });

  async function copy(lines, where) {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      where.textContent = 'コピーしました。メモやLINEに貼れます。';
    } catch (err) {
      where.textContent = 'コピーできませんでした。画面を写真で残してください。';
    }
  }
  $('copy').addEventListener('click', () => {
    const list = (sel) => Array.from(document.querySelectorAll(sel)).filter((li) => !li.hidden).map((li) => '・' + Array.from(li.children, (n) => n.textContent).join(' '));
    const picked = Array.from(form.querySelectorAll('input:checked'), (i) => i.nextElementSibling.textContent);
    const out = [`着付けの持ち物(${picked[0]}、着物は${picked[1]})`, '', '足りない物'];
    out.push(...($('done').hidden ? list('#short li') : ['基本の物は足りています']));
    if (!$('inset').hidden) out.push('', '借りるセットに入っているか確かめる物', ...list('#inset li'));
    if (!$('maybe').hidden) out.push('', '店のリストに書いてあれば用意', ...list('#maybe li'));
    out.push('', '前の日までにする事', ...Array.from(document.querySelectorAll('.todo li')).filter((li) => !li.hidden).map((li) => '・' + li.textContent));
    copy(out, $('copied'));
  });
  $('copyask').addEventListener('click', () => copy(['着付けの店に聞く事', ...Array.from(document.querySelectorAll('.asks li'), (li, i) => `${i + 1}. ${li.textContent}`)], $('copied2')));

  // 結果が見えている間は、下の帯を隠す
  new IntersectionObserver((es) => { $('bar').hidden = es[0].isIntersecting; }, { rootMargin: '0px 0px -30% 0px' }).observe($('result'));
  update();
  window.addEventListener('pageshow', update); // 戻るボタンで、選んだ状態が後から復元されるため
})();
