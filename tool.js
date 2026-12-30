// 家にある物を布に並べる。選んだ内容はこの端末の中にだけ残し、送信しない。
// 数は隠した入力欄に置く(チェックと同じく、戻るボタンでブラウザが元に戻すように)。
(function () {
  const $ = (id) => document.getElementById(id);
  const form = $('conds');
  const items = Array.from(document.querySelectorAll('.item'));
  const num = (li) => li.querySelector('.n');
  let used = false; // 触ったか(計測は1回だけ)
  let keep = false; // 端末に残すか
  let kind = null;
  let undo = null;
  let last = null;

  const li2 = (name, n, more) => {
    const e = document.createElement('li');
    e.dataset.line = name + (n ? ' ' + n : '');
    const d = document.createElement('details');
    const s = document.createElement('summary');
    const nm = document.createElement('span');
    nm.textContent = name;
    const b = document.createElement('b');
    b.textContent = n;
    s.append(nm, b);
    const box = document.createElement('div');
    box.className = 'in';
    box.append(...more.map((x) => x.cloneNode(true)));
    d.append(s, box);
    e.append(d);
    return e;
  };
  // 置き場所を、いる数だけ作る。形が変わらない時は作り直さない(押した所にフォーカスを残すため)
  function slots(li, name, need, n) {
    const box = li.querySelector('.slots');
    if (box.children.length !== need) {
      const one = box.firstElementChild;
      box.replaceChildren(...Array.from({ length: need }, (_, i) => {
        const b = one.cloneNode(true);
        b.setAttribute('aria-pressed', false);
        b.setAttribute('aria-label', `${name} ${i + 1}${li.dataset.unit}目がある`);
        return b;
      }));
    }
    const bs = Array.from(box.children);
    if (bs.filter((b) => b.getAttribute('aria-pressed') === 'true').length !== n) bs.forEach((b, i) => b.setAttribute('aria-pressed', i < n));
  }
  // 中身が変わった時だけ作り直し、開いていた説明は開いたままにする
  function fill(ul, rows, k) {
    const key = JSON.stringify([k, rows.map((r) => r.slice(0, 2))]);
    if (ul.dataset.key === key) return;
    const open = Array.from(ul.querySelectorAll('details[open] summary span'), (e) => e.textContent);
    ul.replaceChildren(...rows.map((x) => li2(...x)));
    ul.querySelectorAll('details').forEach((d) => { d.open = open.includes(d.querySelector('span').textContent); });
    ul.dataset.key = key;
  }
  const set = (e, t) => { if (e.textContent !== t) e.textContent = t; };

  function update() {
    const c = Object.fromEntries(new FormData(form));
    const out = { short: [], inset: [], maybe: [] };
    const about = new Map();
    items.forEach((li) => {
      const d = li.dataset;
      li.hidden = !!d.kinds && !d.kinds.split(' ').includes(c.kind);
      const tx = JSON.parse(d.tx);
      set(li.querySelector('.tx'), tx[c.kind] || tx[''] || li.querySelector('.tx').textContent);
      const name = (d.nm && JSON.parse(d.nm)[c.kind]) || d.name;
      if (d.nm && !d.need) set(li.querySelector('.nt'), name);
      const more = Array.from(li.querySelectorAll('.tx, .src'));
      if (li.hidden) return;
      const dl = li.closest('.grp').querySelector('.about dl');
      if (dl) about.set(dl, [...(about.get(dl) || []), [name, li.querySelector('.tx').textContent]]);
      if (d.need) {
        const need = Number(li.querySelector('select').value || d.need);
        const n = Math.min(need, Number(num(li).value) || 0);
        slots(li, name, need, n);
        set(li.querySelector('.nt b'), String(need));
        set(li.querySelector('output'), n < need ? `あと${need - n}${d.unit}` : '✓ そろった');
        if (n < need) out.short.push([name, `あと${need - n}${d.unit}`, more]);
      } else if (!li.querySelector('input').checked) {
        out['maybe' in d ? 'maybe' : 'rent' in d && c.own === 'rent' ? 'inset' : 'short'].push([name, '', more]);
      }
    });
    fill($('short'), out.short, c.kind);
    ['inset', 'maybe'].forEach((k) => {
      $(k).hidden = !out[k].length;
      fill($(k).querySelector('ul'), out[k], c.kind);
    });
    if (kind !== c.kind) about.forEach((rows, dl) => dl.replaceChildren(...rows.flatMap((r) => r.map((t, i) => Object.assign(document.createElement(i ? 'dd' : 'dt'), { textContent: t })))));
    kind = c.kind;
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
    save(c);
    $('copied').textContent = '';
  }

  // 何日かに分けて数えられるように、この端末にだけ残す。使えないブラウザでは何もしない
  const KEY = 'kitsuke-narabe';
  function save(c) { try { if (keep) localStorage.setItem(KEY, JSON.stringify({ c, s: Object.fromEntries(items.map((li, i) => [li.id, state()[i]])) })); } catch (e) { /* 保存できない */ } }
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      if (!v) return;
      keep = true;
      form.querySelectorAll('input').forEach((i) => { if (v.c[i.name] === i.value) i.checked = true; });
      const now = state();
      restore(items.map((li, i) => (li.id in v.s ? v.s[li.id] : now[i])));
    } catch (e) { /* 読めない時は最初から */ }
  }
  const state = () => items.map((li) => (li.dataset.need ? [num(li).value, li.querySelector('select').value] : li.querySelector('input').checked));
  const restore = (s) => items.forEach((li, i) => {
    if (li.dataset.need) [num(li).value, li.querySelector('select').value] = s[i];
    else li.querySelector('input').checked = s[i];
  });
  const setUndo = (s) => { undo = s; $('reset').textContent = s ? '元に戻す' : '全部消す'; };

  function touched() {
    setUndo(null);
    // 使われたことだけを1回送る。何を選んだかは送らない
    if (!used && window.gtag) window.gtag('event', 'check_use');
    used = keep = true;
    update();
  }
  document.addEventListener('change', (e) => {
    // 帯→半幅帯のように、着物の種類で物そのものが変わる時は、選び直してもらう
    if (e.target.name === 'kind') items.forEach((li) => {
      const nm = li.dataset.nm && JSON.parse(li.dataset.nm);
      if (nm && nm[kind] !== nm[e.target.value]) li.querySelector('input').checked = false;
    });
    touched();
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  document.querySelectorAll('.slots').forEach((box) => box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    num(box.closest('.item')).value = box.querySelectorAll('[aria-pressed=true]').length;
    touched();
  }));
  $('reset').addEventListener('click', () => {
    const back = undo;
    const now = state();
    keep = !!back;
    restore(back || items.map((li) => (li.dataset.need ? ['0', ''] : false)));
    update();
    setUndo(back ? null : now);
    if (!back) try { localStorage.removeItem(KEY); } catch (e) { /* 保存できない */ }
    $('copied').textContent = back ? '元に戻しました。' : '全部消しました。';
  });

  async function copy(lines, where) {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      where.textContent = 'コピーしました。メモやLINEに貼れます。';
    } catch (err) {
      where.textContent = 'コピーできませんでした。画面を写真で残してください。';
    }
  }
  // 「(半衿と長襦袢)」のようなページへのリンクは、貼った先では意味がないので除く
  const plain = (li) => Array.from(li.querySelectorAll('a')).reduce((t, a) => t.replace(`(${a.textContent})`, ''), li.textContent);
  $('copy').addEventListener('click', () => {
    const list = (sel) => Array.from(document.querySelectorAll(sel)).filter((li) => !li.hidden).map((li) => '・' + li.dataset.line);
    const picked = Array.from(form.querySelectorAll('input:checked'), (i) => i.nextElementSibling.textContent);
    const out = [`着付けの持ち物(${picked[0]}、着物は${picked[1]})`, '', '足りない物'];
    out.push(...($('done').hidden ? list('#short li') : ['基本の物は足りています']));
    if (!$('inset').hidden) out.push('', '借りるセットに入っているか確かめる物', ...list('#inset li'));
    if (!$('maybe').hidden) out.push('', '店のリストに書いてあれば用意', ...list('#maybe li'));
    out.push('', '前の日までにする事', ...Array.from(document.querySelectorAll('.todo li')).filter((li) => !li.hidden).map((li) => '・' + plain(li)));
    copy(out, $('copied'));
  });
  $('copyask').addEventListener('click', () => copy(['着付けの店に聞く事', ...Array.from(document.querySelectorAll('.asks li'), (li, i) => `${i + 1}. ${li.textContent}`)], $('copied2')));

  // 結果が見えている間は、下の帯を隠す
  new IntersectionObserver((es) => { $('bar').hidden = es[0].isIntersecting; }, { rootMargin: '0px 0px -30% 0px' }).observe($('result'));
  load();
  update();
  window.addEventListener('pageshow', () => { load(); update(); }); // 戻るボタンで、選んだ状態が後から復元されるため
})();
