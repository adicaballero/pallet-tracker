// Pallet Tracker: standalone app. Data lives in Supabase.
(() => {
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => { n = +n || 0; return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2}); };
const money0 = n => { n = +n || 0; return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const fmtDate = s => { if (!s) return ''; const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d).toLocaleDateString(window.PT_LANG === 'es' ? 'es-MX' : 'en-US', {month:'short', day:'numeric'}); };
const CHANNELS = ['FB Marketplace','OfferUp','In person','Other','Damaged / kept'];
const ls = { get(k){ try { return localStorage.getItem(k); } catch(e) { return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e) {} } };

const S = { pallets:new Map(), items:new Map(), sales:new Map(), live:0, tab:'scan', q:'', filter:'stock', pf:'', sheet:null, user:null };
let sb = null;

/* ---------- libraries, loaded when needed ---------- */
const loaded = {};
function loadJs(src){ return loaded[src] || (loaded[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; no(new Error('load')); }; document.head.appendChild(s); })); }
const JSB = 'https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js';
const QR = 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';

/* ---------- derived numbers ---------- */
function calc(){
  const units={}, itemSold={}, pRev={}, pFees={}, pSoldU={};
  for (const it of S.items.values()) units[it.pallet_id] = (units[it.pallet_id]||0) + (+it.qty||0);
  for (const s of S.sales.values()){
    itemSold[s.item_id] = (itemSold[s.item_id]||0) + (+s.qty||0);
    pRev[s.pallet_id] = (pRev[s.pallet_id]||0) + (+s.price||0);
    pFees[s.pallet_id] = (pFees[s.pallet_id]||0) + (+s.fees||0);
    pSoldU[s.pallet_id] = (pSoldU[s.pallet_id]||0) + (+s.qty||0);
  }
  const unitCost = pid => { const p = S.pallets.get(pid); const u = units[pid]||0; return p && u ? (+p.cost||0) / u : 0; };
  return { units, itemSold, pRev, pFees, pSoldU, unitCost };
}
const left = (it, C) => (+it.qty||0) - (C.itemSold[it.id]||0);
const palletName = pid => { const p = S.pallets.get(pid); return p ? p.code + (p.name ? ' · ' + p.name : '') : 'No pallet'; };
const ts = x => x ? Date.parse(x) || 0 : 0;

/* ---------- views ---------- */
function render(){
  if (!S.user) return;
  const C = calc();
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === S.tab ? 'page' : 'false'));
  const v = $('#view');
  if (S.tab === 'scan'){
    if (scanner) return;                               // don't wipe the live camera
    v.innerHTML = viewScan(C);
  }
  if (S.tab === 'items'){
    const had = document.activeElement && document.activeElement.id === 'q';
    v.innerHTML = viewItems(C);
    if (had){ const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
  if (S.tab === 'pallets') v.innerHTML = viewPallets(C);
  if (S.tab === 'numbers') v.innerHTML = viewNumbers(C);
  if (S.sheet && S.sheet.kind === 'item') openItem(S.sheet.id, true);
}

const scanIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>';

const safeImg = u => { u = String(u || '').trim().replace(/^http:\/\//i, 'https://'); return /^https:\/\//i.test(u) ? u : ''; };
const thumb = u => { const s = safeImg(u); return s ? `<img class="th" src="${esc(s)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<div class="th"></div>'; };
const retailText = (lo, hi) => { lo = +lo || 0; hi = +hi || 0; if (!lo && !hi) return ''; if (!lo || !hi || Math.round(lo) === Math.round(hi)) return money0(lo || hi); return money0(lo) + ' to ' + money0(hi); };
const pct = () => { const v = parseFloat(ls.get('pt.pct')); return v > 0 && v <= 100 ? v : 50; };
const suggestPrice = p => { const base = +p.retail_low || +p.retail_high || 0; return base ? Math.max(1, Math.round(base * pct() / 100)) : 0; };
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.classList.contains('th')){ const d = document.createElement('div'); d.className = 'th'; e.target.replaceWith(d); } else if (e.target.tagName === 'IMG' && e.target.dataset.hide) e.target.remove(); }, true);

function itemRow(it, C){
  const l = left(it, C);
  const tag = l <= 0 ? '<span class="tag sold">Sold out</span>' : it.list_price > 0 ? `<span class="num">${money0(it.list_price)}</span>` : '';
  return `<button class="li" data-item="${esc(it.id)}">${thumb(it.image_url)}<b>${esc(it.name||'Unnamed item')}</b><span class="r">${tag}</span><small>${esc(it.code)} · ${esc(palletName(it.pallet_id))}</small><small class="r num">${l} of ${+it.qty||0} left</small></button>`;
}

function viewScan(C){
  const t = today(); let tn = 0, tr = 0;
  for (const s of S.sales.values()) if (s.sold_on === t && s.channel !== 'Damaged / kept'){ tn += +s.qty||0; tr += +s.price||0; }
  const recent = [...S.items.values()].sort((a,b) => ts(b.created_at) - ts(a.created_at)).slice(0,6);
  return `<section class="hero">
    <h2>Scan a box</h2>
    <p>Scan the barcode, or just snap the box. Known items open. New ones get added.</p>
    <div class="row">
      <button class="big" data-act="scan" style="flex:1 1 150px">${scanIcon}Scan barcode</button>
      <label class="big" for="snapcam" id="snapbtn" style="flex:1 1 150px;background:#fff;color:#141210">Snap the box</label>
    </div>
    <input id="snapcam" type="file" accept="image/*" capture="environment" hidden>
    <div id="readerwrap"><div id="reader"></div><button class="btn dark" data-act="stopscan">Stop scanner</button></div>
    <div id="scanmsg" aria-live="polite"></div>
    <form id="codeform" class="row"><input id="codein" inputmode="text" autocomplete="off" autocapitalize="characters" placeholder="Type code or use a scanner" aria-label="Barcode"><button class="btn dark" style="flex:0 0 auto">Look up</button></form>
    <div class="row">
      <label class="btn ghost" for="cam" style="text-align:center">Read barcode from a photo</label>
      <button class="btn ghost" data-act="nocode">No barcode? Make a label</button>
    </div>
    <input id="cam" type="file" accept="image/*" capture="environment" hidden>
  </section>
  <div class="card"><div class="row" style="align-items:center"><div><small class="muted">Sold today</small><h3 class="num">${tn} item${tn===1?'':'s'} · ${money(tr)}</h3></div><button class="btn" style="flex:0 0 auto" data-act="newpallet">+ New pallet</button></div></div>
  <div class="sec">Recently added</div>
  <div class="list">${recent.length ? recent.map(i => itemRow(i, C)).join('') : `<div class="empty">${S.live ? 'Nothing yet. Add a pallet, then scan your first box.' : 'Loading…'}</div>`}</div>`;
}

function viewItems(C){
  const q = S.q.trim().toLowerCase();
  let arr = [...S.items.values()];
  if (S.pf) arr = arr.filter(i => i.pallet_id === S.pf);
  if (S.filter === 'stock') arr = arr.filter(i => left(i, C) > 0);
  if (S.filter === 'sold') arr = arr.filter(i => left(i, C) <= 0);
  if (q) arr = arr.filter(i => [i.name, i.brand, i.code, i.location, i.notes].join(' ').toLowerCase().includes(q));
  arr.sort((a,b) => ts(b.created_at) - ts(a.created_at));
  const pals = [...S.pallets.values()].sort((a,b) => a.code < b.code ? 1 : -1);
  return `<div class="row"><input id="q" type="search" placeholder="Search name, code, spot" value="${esc(S.q)}" aria-label="Search items"></div>
  <div class="row" style="margin-top:10px;align-items:center">
    <div class="chips" style="flex:2 1 220px">${[['stock','In stock'],['sold','Sold out'],['all','All']].map(([k,l]) => `<button data-filter="${k}" aria-pressed="${S.filter===k}">${l}</button>`).join('')}</div>
    <select id="pf" aria-label="Pallet filter"><option value="">All pallets</option>${pals.map(p => `<option value="${esc(p.id)}"${S.pf===p.id?' selected':''}>${esc(p.code + (p.name ? ' · ' + p.name : ''))}</option>`).join('')}</select>
  </div>
  <div class="sec">${arr.length} item${arr.length===1?'':'s'}</div>
  <div class="list">${arr.length ? arr.map(i => itemRow(i, C)).join('') : '<div class="empty">No items match.</div>'}</div>
  <div class="row" style="margin-top:16px"><button class="btn" data-act="csv-items">Export items CSV</button><button class="btn" data-act="csv-sales">Export sales CSV</button></div>`;
}

function viewPallets(C){
  const pals = [...S.pallets.values()].sort((a,b) => a.code < b.code ? 1 : -1);
  return `<div class="row" style="align-items:center"><h2 style="font-size:30px;font-weight:800">Pallets</h2><button class="btn pri" style="flex:0 0 auto" data-act="newpallet">+ New pallet</button></div>
  ${pals.length ? pals.map(p => {
    const cost = +p.cost||0, net = (C.pRev[p.id]||0) - (C.pFees[p.id]||0), pct = cost ? Math.max(0, Math.min(100, net/cost*100)) : 0, u = C.units[p.id]||0, su = C.pSoldU[p.id]||0;
    return `<div class="card"><div class="row" style="align-items:flex-start"><div style="flex:3 1 200px"><small class="muted">${esc(p.code)} · ${esc(fmtDate(p.date))}${p.source ? ' · ' + esc(p.source) : ''}</small><h3>${esc(p.name || 'Pallet ' + p.code)}</h3></div><button class="btn" style="flex:0 0 auto" data-editpallet="${esc(p.id)}">Edit</button></div>
    <div class="kv" style="margin-top:12px"><div><small>Cost</small><b class="num">${money0(cost)}</b></div><div><small>Units · each</small><b class="num">${u} · ${u ? money(cost/u) : '–'}</b></div><div><small>Net sales</small><b class="num">${money0(net)}</b></div></div>
    <div style="margin-top:12px"><div style="height:12px;border-radius:99px;background:var(--chip);overflow:hidden"><div style="height:100%;width:${pct.toFixed(1)}%;background:${net>=cost&&cost?'var(--good)':'var(--acc)'}"></div></div>
    <small class="muted num">${su} of ${u} sold · ${cost ? Math.round(net/cost*100) : 0}% of cost back · ${net-cost>=0 ? 'profit ' + money(net-cost) : money(cost-net) + ' to break even'}</small></div>
    <button class="btn" style="margin-top:10px;width:100%" data-viewpallet="${esc(p.id)}">See items</button></div>`; }).join('') : `<div class="card empty">${S.live ? 'No pallets yet. Add the first one with what you paid, delivery included.' : 'Loading…'}</div>`}`;
}

function viewNumbers(C){
  let invested = 0; for (const p of S.pallets.values()) invested += +p.cost||0;
  let rev = 0, fees = 0, cogs = 0; const byCh = {}; const sales = [...S.sales.values()];
  for (const s of sales){ rev += +s.price||0; fees += +s.fees||0; cogs += (+s.qty||0) * C.unitCost(s.pallet_id); const k = s.channel || 'Other'; byCh[k] = (byCh[k]||0) + (+s.price||0); }
  let stockU = 0, stockCost = 0; for (const it of S.items.values()){ const l = Math.max(0, left(it, C)); stockU += l; stockCost += l * C.unitCost(it.pallet_id); }
  const profit = rev - fees - cogs, cash = rev - fees - invested, maxCh = Math.max(1, ...Object.values(byCh));
  const last = sales.sort((a,b) => (b.sold_on||'').localeCompare(a.sold_on||'') || ts(b.created_at) - ts(a.created_at)).slice(0,12);
  return `<h2 style="font-size:30px;font-weight:800">${profit >= 0 ? 'Up ' : 'Down '}${money0(Math.abs(profit))} on what's sold</h2>
  <p class="muted" style="margin:6px 0 0">Profit = sales minus fees minus each sold unit's share of its pallet cost.</p>
  <div class="kv" style="margin-top:14px"><div><small>Invested</small><b class="num">${money0(invested)}</b></div><div><small>Sales</small><b class="num">${money0(rev)}</b></div><div><small>Fees</small><b class="num">${money0(fees)}</b></div>
  <div><small>Cash vs invested</small><b class="num" style="color:${cash>=0?'var(--good)':'var(--acc2)'}">${money0(cash)}</b></div><div><small>Units in stock</small><b class="num">${stockU}</b></div><div><small>Stock at cost</small><b class="num">${money0(stockCost)}</b></div></div>
  <div class="sec">Sales by channel</div>
  <div class="card" style="margin-top:0">${Object.keys(byCh).length ? Object.entries(byCh).sort((a,b) => b[1]-a[1]).map(([k,v]) => `<div style="margin:6px 0"><div style="display:flex;justify-content:space-between"><span>${esc(k)}</span><b class="num">${money0(v)}</b></div><div style="height:10px;border-radius:99px;background:var(--chip)"><div style="height:100%;border-radius:99px;width:${(v/maxCh*100).toFixed(1)}%;background:var(--acc)"></div></div></div>`).join('') : '<div class="empty">No sales yet.</div>'}</div>
  <div class="sec">Latest sales</div>
  <div class="list">${last.length ? last.map(s => { const it = S.items.get(s.item_id); const pr = (+s.price||0) - (+s.fees||0) - (+s.qty||0) * C.unitCost(s.pallet_id); return `<button class="li" data-item="${esc(s.item_id)}">${thumb(it && it.image_url)}<b>${esc(it ? it.name : 'Item')}</b><span class="r num">${money(s.price)}</span><small>${esc(fmtDate(s.sold_on))} · ${esc(s.channel)}${(+s.qty||0)>1 ? ' · ' + (+s.qty) + ' units' : ''}</small><small class="r num" style="color:${pr>=0?'var(--good)':'var(--acc2)'}">${pr>=0?'+':''}${money(pr)}</small></button>`; }).join('') : '<div class="empty">No sales yet.</div>'}</div>
  <div class="card"><h3>Suggested asking price</h3><p class="muted" style="margin:4px 0 10px">When a scan finds the product online, asking price starts at this % of the lowest retail price. Saved on this device.</p>
  <form id="pctform" class="row" style="align-items:center"><input id="pct" type="number" min="1" max="100" step="1" inputmode="numeric" value="${pct()}" aria-label="Percent of retail" style="flex:0 1 110px"><span style="flex:0 0 auto">% of retail</span><button class="btn" style="flex:0 0 auto">Save</button></form></div>
  <div class="card"><small class="muted">Signed in as ${esc(S.user.email)}</small><div class="row" style="margin-top:8px"><button class="btn" data-act="refresh">Refresh data</button><button class="btn" data-act="signout">Sign out</button></div></div>`;
}

/* ---------- sheets ---------- */
function openSheet(html, state){ S.sheet = state; $('#sheetin').innerHTML = html; document.body.classList.add('open'); }
function closeSheet(){ S.sheet = null; document.body.classList.remove('open'); $('#sheetin').innerHTML = ''; }
const head = t => `<div class="shead"><h2>${t}</h2><button class="x" data-act="close" aria-label="Close">×</button></div>`;

function openItem(id, refresh){
  const it = S.items.get(id); if (!it){ if (refresh) closeSheet(); return; }
  const C = calc(), l = left(it, C), uc = C.unitCost(it.pallet_id);
  const sales = [...S.sales.values()].filter(s => s.item_id === id).sort((a,b) => (b.sold_on||'').localeCompare(a.sold_on||''));
  const st = $('#sheet').scrollTop;
  const img = safeImg(it.image_url), rt = retailText(it.retail_low, it.retail_high);
  openSheet(`${head(esc(it.name || 'Unnamed item'))}
  ${img ? `<img class="hero-img" src="${esc(img)}" alt="" referrerpolicy="no-referrer" data-hide="1">` : ''}
  <div class="muted">${it.brand ? esc(it.brand) + ' · ' : ''}${esc(it.code)} · ${esc(palletName(it.pallet_id))}${it.location ? ' · ' + esc(it.location) : ''}${rt ? '<br>Retail ' + esc(rt) : ''}</div>
  <div class="kv"><div><small>Left</small><b class="num">${l} of ${+it.qty||0}</b></div><div><small>Cost each</small><b class="num">${money(uc)}</b></div><div><small>Asking</small><b class="num">${it.list_price > 0 ? money0(it.list_price) : '–'}</b></div></div>
  ${it.notes ? `<div class="preview">${esc(it.notes)}</div>` : ''}
  <div class="row">${l > 0 ? `<button class="btn pri" data-sale="${esc(id)}">Record sale</button>` : ''}<button class="btn" data-label="${esc(id)}">Label</button><button class="btn" data-edititem="${esc(id)}">Edit</button></div>
  <div class="row"><button class="btn" data-addunit="${esc(id)}">+1 unit found</button><button class="btn" data-stockitem="${esc(id)}">${img ? 'Change photo' : 'Find stock photo'}</button></div>
  <div id="d_pics"></div>
  <div class="sec" style="margin:4px 0 0">Sales</div>
  <div class="list">${sales.length ? sales.map(s => `<div class="li plain"><b class="num">${money(s.price)}${(+s.qty||0)>1 ? ' for ' + (+s.qty) : ''}</b><span class="r"><button class="btn ghost" style="min-height:36px;padding:4px 10px" data-delsale="${esc(s.id)}">Undo</button></span><small>${esc(fmtDate(s.sold_on))} · ${esc(s.channel)}${+s.fees ? ' · fees ' + money(s.fees) : ''}</small></div>`).join('') : '<div class="empty">Not sold yet.</div>'}</div>`, {kind:'item', id});
  if (refresh) $('#sheet').scrollTop = st;
}

function palletOptions(sel){
  return [...S.pallets.values()].sort((a,b) => a.code < b.code ? 1 : -1)
    .map(p => `<option value="${esc(p.id)}"${p.id===sel?' selected':''}>${esc(p.code + (p.name ? ' · ' + p.name : ''))}</option>`).join('');
}

function openItemForm(opts){
  const it = opts.id ? S.items.get(opts.id) : null;
  if (!S.pallets.size){ openPalletForm({then:opts}); return; }
  const pid = it ? it.pallet_id : (opts.palletId || ls.get('pt.lastPallet') || '');
  const sel = S.pallets.has(pid) ? pid : [...S.pallets.keys()].sort().pop();
  const code = it ? it.code : (opts.code || '');
  const NOTES = {
    found: '<div class="note ok">Found online. Check the details, then save.</div>',
    known: '<div class="note ok">You\'ve logged this code before. Details filled in from then.</div>',
    seller: "<div class=\"note\">Factory code, not in any barcode database. Checking Google below, or tap <b>Snap the box</b>.</div>",
    notfound: '<div class="note">Not in the barcode database. Checking Google below, or tap <b>Snap the box</b>.</div>',
    photo: `<div class="note ok">Identified from your photo${esc(opts.conf || '')}. Check the details and the barcode, then save.</div>`,
    limit: '<div class="note">Free online lookups are used up for today. Add the details below.</div>',
    error: "<div class=\"note\">Couldn't reach the lookup service. Add the details below.</div>"
  };
  const canLook = c => /^\d{8,14}$/.test(c);
  const unknown = !it && /seller|notfound/.test(opts.lookup || '');
  openSheet(`${head(it ? 'Edit item' : 'New item')}
  <form id="itemform" class="in" style="gap:12px">
    <div id="f_note">${NOTES[opts.lookup] || ''}</div>
    ${unknown ? `<label class="big" for="f_photo" id="f_photobtn" style="background:var(--acc)">${scanIcon}Snap the box</label>` : ''}
    <div id="f_web"></div>
    <div id="f_prod"></div>
    <div class="row">
      ${unknown ? '' : '<label class="btn dark" for="f_photo" id="f_photobtn" style="text-align:center">Identify from photo</label>'}
      <button type="button" class="btn" data-act="stockform">Find stock photo</button>
      <button type="button" class="btn" data-act="pricecheck">Check prices</button>
    </div>
    <input id="f_photo" type="file" accept="image/*" capture="environment" hidden>
    <div id="f_pc"></div>
    <div id="f_pics"></div>
    <div id="f_search" class="links"></div>
    <div class="row" style="align-items:flex-end"><label class="field" style="flex:3 1 180px"><span>Barcode</span><input id="f_code" value="${esc(code)}" ${opts.generate ? 'placeholder="Made automatically for this pallet"' : ''} autocomplete="off"></label>
      <button type="button" class="btn" data-act="relookup" style="flex:0 0 auto${canLook(code) && opts.lookup !== 'found' ? '' : ';display:none'}">Look up online</button></div>
    <label class="field"><span>What is it</span><input id="f_name" value="${esc(it ? it.name : '')}" placeholder="e.g. Adjustable dumbbell set"></label>
    <label class="field"><span>Brand</span><input id="f_brand" value="${esc(it ? it.brand || '' : '')}" placeholder="Optional"></label>
    <label class="field"><span>Pallet</span><select id="f_pallet">${palletOptions(sel)}</select></label>
    <div class="row"><label class="field"><span>Units</span><input id="f_qty" type="number" min="1" step="1" inputmode="numeric" value="${it ? +it.qty : 1}"></label><label class="field"><span>Asking price</span><input id="f_price" type="number" min="0" step="0.01" inputmode="decimal" value="${it && it.list_price > 0 ? esc(it.list_price) : ''}" placeholder="$"></label></div>
    <label class="field"><span>Where it's stored</span><input id="f_loc" value="${esc(it ? it.location || '' : ls.get('pt.lastLoc') || '')}" placeholder="e.g. Garage shelf B"></label>
    <label class="field"><span>Notes</span><textarea id="f_notes" rows="2" placeholder="Condition, missing parts, size…">${esc(it ? it.notes || '' : '')}</textarea></label>
    <div id="f_err" class="err"></div>
    <button class="btn pri">${it ? 'Save changes' : opts.generate ? 'Save and make label' : 'Save item'}</button>
    ${it && !(calc().itemSold[it.id]) ? `<button type="button" class="btn ghost" data-delitem="${esc(it.id)}">Delete item</button>` : ''}
  </form>`, {kind:'itemform', opts, product:null});
  const existing = it && (it.image_url || it.retail_low || it.retail_high) ? { title: it.name, brand: it.brand, image_url: it.image_url, retail_low: it.retail_low, retail_high: it.retail_high } : null;
  applyProduct(opts.product || existing, !it);
  if (opts.details && !$('#f_notes').value.trim()) $('#f_notes').value = opts.details;
  renderSearch();
  if (unknown && code) webSearchCode(code);                 // Google the factory code right away
  if (opts.lookup === 'photo') setTimeout(formStockSearch, 0); // snapped from Scan screen: find photos
  if (!it && !opts.product && !unknown) setTimeout(() => $('#f_name') && $('#f_name').focus(), 60);
}

/* ---------- search links: Google, Amazon, Walmart ---------- */
function renderSearch(){
  const box = $('#f_search'); if (!box) return;
  const name = ($('#f_name') && $('#f_name').value.trim()) || '', code = ($('#f_code') && $('#f_code').value.trim()) || '';
  const q = name || (/^P\d+-\d+$/.test(code) ? '' : code);
  if (!q){ box.innerHTML = ''; return; }
  const e = encodeURIComponent(q);
  const amazon = /^B0[A-Z0-9]{8}$/i.test(q) ? 'https://www.amazon.com/dp/' + e : 'https://www.amazon.com/s?k=' + e;
  box.innerHTML = `<span class="muted">Search ${name ? 'this name' : 'this code'}:</span>
    <a href="https://www.google.com/search?q=${e}" target="_blank" rel="noopener">Google</a>
    <a href="${amazon}" target="_blank" rel="noopener">Amazon</a>
    <a href="https://www.walmart.com/search?q=${e}" target="_blank" rel="noopener">Walmart</a>`;
}

/* ---------- stock photos (Google Images via the find-photo function) ---------- */
const PHOTO_ERR = { signed_out: 'Your sign-in expired. Sign out and back in.', no_key: 'Stock photos need your Serper key added in Supabase (Edge Functions > Secrets, name SERPER_API_KEY).', bad_key: 'The Serper key in Supabase was rejected. Check it in Edge Functions > Secrets.', busy: 'Photo search is busy. Try again in a moment.', not_deployed: "Stock photo search isn't set up yet in Supabase.", bad_query: 'Add a name first, then search.' };
let photoTicket = 0;
async function findPhotos(q, box, onPick){
  if (!box) return;
  q = String(q || '').trim();
  if (q.length < 3){ box.innerHTML = `<div class="note">${esc(PHOTO_ERR.bad_query)}</div>`; return; }
  const t = ++photoTicket;
  box.innerHTML = '<div class="note">Searching for photos…</div>';
  let photos = null, err = '';
  try {
    const { data, error } = await sb.functions.invoke('find-photo', { body: { q } });
    if (error){ try { err = (await error.context.json()).error || 'search_error'; } catch(x){ err = (error.context && error.context.status === 404) ? 'not_deployed' : 'network'; } }
    else photos = data && data.photos;
  } catch(e){ err = 'network'; }
  if (t !== photoTicket || !box.isConnected) return;
  if (err || !photos){ box.innerHTML = `<div class="note">${esc(PHOTO_ERR[err] || "Couldn't search for photos. Check your connection.")}</div>`; return; }
  if (!photos.length){ box.innerHTML = '<div class="note">No photos found for that name. Try a shorter or more general name.</div>'; return; }
  box.innerHTML = `<div class="muted" style="font-size:14px;margin-bottom:6px">Tap the one that matches your item:</div>
    <div class="pics">${photos.map((p, i) => `<button type="button" class="pic" data-pick="${i}" title="${esc(p.title)}"><img src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer" loading="lazy"><small>${esc(p.site)}</small></button>`).join('')}</div>
    <button type="button" class="btn ghost" data-act="nopic" style="margin-top:8px;width:100%">None of these</button>`;
  box._photos = photos; box._onPick = onPick;
}
// Prefer the full-size image; fall back to Google's thumbnail if the store blocks it.
function bestUrl(p){
  return new Promise(res => {
    const im = new Image(); im.referrerPolicy = 'no-referrer';
    const done = ok => { clearTimeout(to); res(ok ? p.url : p.thumb); };
    const to = setTimeout(() => done(false), 5000);
    im.onload = () => done(im.naturalWidth > 50); im.onerror = () => done(false);
    im.src = p.url;
  });
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const box = b.closest('#f_pics, #d_pics'); if (!box || !box._photos) return;
  const p = box._photos[+b.dataset.pick]; if (!p) return;
  box.innerHTML = '<div class="note">Saving photo…</div>';
  const url = await bestUrl(p);
  box.innerHTML = ''; box._onPick && box._onPick(url);
});

function formStockSearch(){
  if (!S.sheet || S.sheet.kind !== 'itemform') return;
  const name = $('#f_name').value.trim(), brand = $('#f_brand').value.trim(), code = $('#f_code').value.trim();
  const q = name ? [brand, name].filter(Boolean).join(' ') : (/^P\d+-\d+$/.test(code) ? '' : code);
  const ticket = S.sheet;
  findPhotos(q, $('#f_pics'), url => {
    if (S.sheet !== ticket) return;
    const p = { ...(S.sheet.product || { title: $('#f_name').value.trim(), brand: $('#f_brand').value.trim() || null }), image_url: url };
    applyProduct(p, false);
    toast('Photo added. Save the item to keep it.');
  });
}

/* ---------- AI photo ID ---------- */
async function shrinkPhoto(file){
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
// Sends one box photo to the AI. Returns { p, g } on success or { msg } on failure.
async function callIdentify(file){
  try {
    const image = await shrinkPhoto(file);
    const { data, error } = await sb.functions.invoke('identify-box', { body: { image, media_type: 'image/jpeg' } });
    let err = data && data.error;
    if (error){ try { const b = await error.context.json(); err = b.error || 'ai_error'; } catch(x){ err = (error.context && error.context.status === 404) ? 'not_deployed' : 'network'; } }
    if (err || !data || !data.product){
      return { msg: { signed_out: 'Your sign-in expired. Sign out and back in, then try again.', no_key: 'Photo ID needs your Anthropic API key added in Supabase (Edge Functions > Secrets).', bad_key: 'The Anthropic API key in Supabase was rejected. Check it in Edge Functions > Secrets.', not_deployed: "Photo ID isn't set up yet in Supabase.", busy: 'The AI is busy. Try again in a moment.', network: "Couldn't reach photo ID. Check your connection." }[err] || "Couldn't identify that photo. Try again closer, with the printed side in frame." };
    }
    const g = data.product;
    return { g, p: { title: g.name, brand: g.brand || null, retail_low: +g.retail_low || null, retail_high: +g.retail_high || null, category: g.category || null, source: 'photo' } };
  } catch(e){ return { msg: "Couldn't read that photo. Try again." }; }
}
const confText = g => g.confidence === 'low' ? ' (low confidence, double-check it)' : g.confidence === 'medium' ? ' (fairly sure)' : '';

async function identifyPhoto(file){
  const btn = $('#f_photobtn'), note = $('#f_note');
  if (!btn || !S.sheet || S.sheet.kind !== 'itemform') return;
  const ticket = S.sheet, label = btn.textContent;
  btn.textContent = 'Reading the box…'; btn.style.pointerEvents = 'none';
  note.innerHTML = '<div class="note">Looking at your photo. This takes a few seconds.</div>';
  const r = await callIdentify(file);
  if (S.sheet !== ticket) return;
  let msg, cls = '';
  if (r.msg) msg = r.msg;
  else {
    applyProduct(r.p, true);
    if (r.g.details && !$('#f_notes').value.trim()) $('#f_notes').value = r.g.details;
    renderSearch(); clearWeb();
    cls = 'ok';
    msg = `Identified from your photo${confText(r.g)}. Retail price is an AI estimate. Check, then save.`;
    setTimeout(formStockSearch, 0);   // go find stock photos for what the AI saw
  }
  note.innerHTML = `<div class="note ${cls}">${esc(msg)}</div>`;
  btn.textContent = label; btn.style.pointerEvents = '';
}

/* ---------- Snap the box (Scan screen): one photo reads the code AND identifies the product ---------- */
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function snapBox(file){
  const msg = $('#scanmsg'), btn = $('#snapbtn');
  if (btn){ btn.textContent = 'Reading the box…'; btn.style.pointerEvents = 'none'; }
  if (msg) msg.textContent = 'Looking at your photo. This takes a few seconds.';
  const r = await callIdentify(file);
  if (btn){ btn.textContent = 'Snap the box'; btn.style.pointerEvents = ''; }
  if (r.msg){ if (msg) msg.textContent = r.msg; return; }
  const codes = (r.g.codes_seen || []).map(c => String(c).trim().replace(/\s+/g, '')).filter(c => normCode(c).length >= 5);
  // Already in inventory? Open it.
  for (const c of codes){
    const hit = [...S.items.values()].find(i => normCode(i.code) === normCode(c));
    if (hit){ if (msg) msg.textContent = 'Found it: ' + (hit.name || hit.code); openItem(hit.id); return; }
  }
  // Prefer a store barcode number, else the longest code printed on the box.
  const code = codes.find(c => /^\d{8,14}$/.test(c)) || codes.slice().sort((a, b) => b.length - a.length)[0] || '';
  if (msg) msg.textContent = 'Identified: ' + r.p.title;
  openItemForm(code ? { code, product: r.p, details: r.g.details, lookup: 'photo', conf: confText(r.g) }
                    : { generate: true, product: r.p, details: r.g.details, lookup: 'photo', conf: confText(r.g) });
}

/* ---------- Google the factory code (search-code function) ---------- */
let webTicket = 0;
function clearWeb(){ webTicket++; const b = $('#f_web'); if (b) b.innerHTML = ''; }
const cleanTitle = t => String(t || '')
  .replace(/^amazon\.com\s*:\s*/i, '')
  .replace(/\s*[|:–-]\s*(amazon(\.com)?|walmart(\.com)?|target|temu|ebay|wayfair|the home depot|home depot|lowe'?s|aliexpress|alibaba|overstock|kohl'?s|costco|sam'?s club)\b.*$/i, '')
  .replace(/\s*:\s*(home & kitchen|everything else|tools & home improvement|sports & outdoors|office products|toys & games|patio, lawn & garden|furniture)\s*$/i, '')
  .replace(/\s+/g, ' ').trim();
async function webSearchCode(code){
  const box = $('#f_web'); if (!box || !S.sheet || S.sheet.kind !== 'itemform') return;
  const t = ++webTicket, ticket = S.sheet;
  box.innerHTML = '<div class="note">Searching Google for this code…</div>';
  let results = null, err = '';
  try {
    const { data, error } = await sb.functions.invoke('search-code', { body: { code } });
    if (error){ try { err = (await error.context.json()).error || 'search_error'; } catch(x){ err = (error.context && error.context.status === 404) ? 'not_deployed' : 'network'; } }
    else results = data && data.results;
  } catch(e){ err = 'network'; }
  if (t !== webTicket || S.sheet !== ticket || !box.isConnected) return;
  if (err || !results){ box.innerHTML = err === 'not_deployed' || err === 'no_key' ? '' : `<div class="note">${esc(PHOTO_ERR[err] || "Couldn't search Google right now.")}</div>`; return; }
  const good = results.filter(x => x.match);
  if (!good.length){ box.innerHTML = '<div class="note">No store listings mention this code. Snap the box instead.</div>'; return; }
  box.innerHTML = `<div class="muted" style="font-size:14px;margin-bottom:6px">Found on Google. Tap the one that matches:</div>
    <div class="list">${good.map((x, i) => `<button type="button" class="li plain" data-webpick="${i}"><b style="white-space:normal">${esc(cleanTitle(x.title) || x.title)}</b><span></span><small>${esc(x.site)}</small></button>`).join('')}</div>`;
  box._results = good;
}
function pickWeb(i){
  const box = $('#f_web'); if (!box || !box._results || !S.sheet || S.sheet.kind !== 'itemform') return;
  const x = box._results[i]; if (!x) return;
  const name = cleanTitle(x.title) || x.title;
  $('#f_name').value = name.slice(0, 160);
  const p = { ...(S.sheet.product || {}), title: name.slice(0, 160), source: (S.sheet.product && S.sheet.product.source) || 'web' };
  S.sheet.product = p; applyProduct(p, false);
  box.innerHTML = `<div class="note ok">Name filled from ${esc(x.site)}. Checking prices and finding photos…</div>`;
  renderSearch();
  priceCheck(true);
  formStockSearch();
}

/* ---------- Google Shopping price check (price-check function) ---------- */
let priceTicket = 0;
async function priceCheck(auto){
  const box = $('#f_pc'); if (!box || !S.sheet || S.sheet.kind !== 'itemform') return;
  const name = $('#f_name').value.trim(), brand = $('#f_brand').value.trim();
  if (name.length < 3){ box.innerHTML = '<div class="note">Add a name first, then check prices.</div>'; return; }
  const q = [brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : '', name].filter(Boolean).join(' ');
  const t = ++priceTicket, ticket = S.sheet;
  box.innerHTML = '<div class="note">Checking Google Shopping prices…</div>';
  let d = null, err = '';
  try {
    const { data, error } = await sb.functions.invoke('price-check', { body: { q } });
    if (error){ try { err = (await error.context.json()).error || 'search_error'; } catch(x){ err = (error.context && error.context.status === 404) ? 'not_deployed' : 'network'; } }
    else d = data;
  } catch(e){ err = 'network'; }
  if (t !== priceTicket || S.sheet !== ticket || !box.isConnected) return;
  if (err || !d){ box.innerHTML = `<div class="note">${esc(err === 'not_deployed' ? "Price check isn't set up yet in Supabase." : (PHOTO_ERR[err] || "Couldn't check prices right now."))}</div>`; return; }
  if (!d.count){ box.innerHTML = '<div class="note">No Google Shopping prices for that name. Try a shorter, more general name and tap Check prices again.</div>'; return; }
  const p = { ...(S.sheet.product || { title: name, brand: brand || null, source: 'web' }), retail_low: d.low, retail_high: d.high, price_src: 'shopping' };
  if (!p.title) p.title = name;
  S.sheet.product = p; applyProduct(p, false);
  const sp = suggestPrice(p), priceEl = $('#f_price');
  if (sp && (!auto || !priceEl.value)) priceEl.value = sp;
  box.innerHTML = `<div class="note ok">Google Shopping, ${d.count} listing${d.count === 1 ? '' : 's'}: typical ${money0(d.low)} to ${money0(d.high)}, middle ${money0(d.median)}. Asking price set to ${money0(sp)} (${pct()}% of the low end).</div>
    ${(d.offers || []).length ? `<div class="links" style="margin-top:6px">${d.offers.slice(0, 4).map(o => o.link ? `<a href="${esc(o.link)}" target="_blank" rel="noopener">${esc(o.store || 'Store')} ${money0(o.price)}</a>` : `<span class="muted">${esc(o.store)} ${money0(o.price)}</span>`).join('')}</div>` : ''}`;
}

function applyProduct(p, fill){
  if (!S.sheet || S.sheet.kind !== 'itemform') return;
  S.sheet.product = p || null;
  const box = $('#f_prod'); if (!box) return;
  if (!p){ box.innerHTML = ''; return; }
  const img = safeImg(p.image_url), rt = retailText(p.retail_low, p.retail_high), sp = suggestPrice(p);
  box.innerHTML = `<div class="prod">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer" data-hide="1">` : '<div class="th" style="width:72px;height:72px"></div>'}<div><b>${esc(p.title || '')}</b>${p.brand ? `<small>${esc(p.brand)}</small>` : ''}${rt ? `<small>${p.price_src === 'shopping' ? 'Google Shopping' : p.source === 'photo' ? 'Est. retail' : 'Retail'} ${esc(rt)}${sp ? ` · suggested ${money0(sp)} (${pct()}%)` : ''}</small>` : ''}</div></div>`;
  if (fill){
    if (!$('#f_name').value.trim() && p.title) $('#f_name').value = p.title;
    if (!$('#f_brand').value.trim() && p.brand) $('#f_brand').value = p.brand;
    if (!$('#f_price').value && sp) $('#f_price').value = sp;
  }
}

/* ---------- online barcode lookup ---------- */
// Order: our shared cache (products table) > UPCitemdb straight from the phone > our Edge Function.
// Every hit is cached, so a product is only looked up online once, ever, across both phones.
function fetchTimeout(url, ms){ const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } }).finally(() => clearTimeout(t)); }
async function onlineLookup(code){
  try { const c = await sb.from('products').select('*').eq('upc', code).maybeSingle(); if (c.data && c.data.title) return { status: c.data.source === 'upcitemdb' ? 'found' : 'known', p: c.data }; } catch(e){}
  if (!/^\d{8,14}$/.test(code)) return { status: 'seller' };
  let json = null, status = 0;
  try {
    const r = await fetchTimeout('https://api.upcitemdb.com/prod/trial/lookup?upc=' + encodeURIComponent(code), 9000);
    status = r.status; json = await r.json().catch(() => null);
  } catch(e){
    try {
      const { data, error } = await sb.functions.invoke('upc-lookup', { body: { upc: code } });
      if (!error){ json = data; status = 200; }
      else { status = (error.context && error.context.status) || 0; try { json = await error.context.json(); } catch(x){} }
    } catch(e2){}
  }
  if (status === 429 || (json && /EXCEED_LIMIT|TOO_FAST/.test(json.code || ''))) return { status: 'limit' };
  const hit = json && Array.isArray(json.items) && json.items[0];
  if (!hit) return { status: json && (status === 200 || status === 404 || /INVALID|NOT_FOUND/.test(json.code || '')) ? 'notfound' : 'error' };
  const p = {
    upc: code,
    title: String(hit.title || '').trim().slice(0, 200),
    brand: String(hit.brand || '').trim().slice(0, 100) || null,
    image_url: (Array.isArray(hit.images) ? hit.images.map(safeImg).find(Boolean) : '') || null,
    retail_low: +hit.lowest_recorded_price || null,
    retail_high: +hit.highest_recorded_price || null,
    category: String(hit.category || '').slice(0, 200) || null,
    source: 'upcitemdb'
  };
  if (!p.title) return { status: 'notfound' };
  try { await sb.from('products').upsert(p); } catch(e){}
  return { status: 'found', p };
}
async function relookup(btn){
  const code = $('#f_code').value.trim();
  btn.disabled = true; btn.textContent = 'Looking up…';
  const r = await onlineLookup(code);
  if (!S.sheet || S.sheet.kind !== 'itemform') return;
  btn.disabled = false; btn.textContent = 'Look up online';
  const msgs = { found: ['ok','Found online. Blank fields were filled in.'], notfound: ['','Not found online.'], limit: ['','Free lookups are used up for today.'], error: ['',"Couldn't reach the lookup service."], skip: ['','Only store barcodes (numbers) can be looked up.'] };
  const [cls, m] = msgs[r.status] || msgs.error;
  $('#f_note').innerHTML = `<div class="note ${cls}">${esc(m)}</div>`;
  if (r.status === 'found'){ applyProduct(r.p, true); btn.style.display = 'none'; }
}

function openPalletForm(opts){
  const p = opts.id ? S.pallets.get(opts.id) : null;
  openSheet(`${head(p ? 'Edit pallet ' + esc(p.code) : 'New pallet')}
  ${!p && opts.then ? '<div class="preview">Add the pallet first. Then the item goes in.</div>' : ''}
  <form id="palletform" class="in" style="gap:12px">
    <label class="field"><span>Short name</span><input id="p_name" value="${esc(p ? p.name || '' : '')}" placeholder="e.g. Amazon mixed home goods"></label>
    <label class="field"><span>Bought from</span><input id="p_src" value="${esc(p ? p.source || '' : '')}" placeholder="e.g. Liquidation warehouse on 290"></label>
    <div class="row"><label class="field"><span>Date bought</span><input id="p_date" type="date" value="${esc(p ? p.date : today())}"></label><label class="field"><span>Total paid (incl. delivery)</span><input id="p_cost" type="number" min="0" step="0.01" inputmode="decimal" value="${p ? esc(p.cost) : ''}" placeholder="$"></label></div>
    <label class="field"><span>Notes</span><textarea id="p_notes" rows="2">${esc(p ? p.notes || '' : '')}</textarea></label>
    <p class="muted" style="margin:0;font-size:14px">Cost splits evenly across every unit you add to this pallet. It updates as you add items.</p>
    <div id="p_err" class="err"></div>
    <button class="btn pri">${p ? 'Save pallet' : 'Create pallet'}</button>
  </form>`, {kind:'palletform', opts});
}

function openSaleForm(id){
  const it = S.items.get(id); if (!it) return;
  const C = calc(), l = left(it, C), uc = C.unitCost(it.pallet_id);
  openSheet(`${head('Sold: ' + esc(it.name || 'item'))}
  <form id="saleform" class="in" style="gap:12px">
    <div class="field"><span>Where</span><div class="chips" id="s_ch">${CHANNELS.map((c,i) => `<button type="button" data-ch="${esc(c)}" aria-pressed="${i===0}">${esc(c)}</button>`).join('')}</div></div>
    <div class="row"><label class="field"><span>Units (${l} left)</span><input id="s_qty" type="number" min="1" max="${l}" step="1" inputmode="numeric" value="1"></label><label class="field"><span>Total price</span><input id="s_price" type="number" min="0" step="0.01" inputmode="decimal" value="${it.list_price > 0 ? esc(it.list_price) : ''}" placeholder="$"></label></div>
    <div class="row"><label class="field"><span>Fees or shipping</span><input id="s_fees" type="number" min="0" step="0.01" inputmode="decimal" placeholder="$0"></label><label class="field"><span>Date</span><input id="s_date" type="date" value="${today()}"></label></div>
    <div class="preview num" id="s_prev"></div>
    <div id="s_err" class="err"></div>
    <button class="btn pri">Save sale</button>
  </form>`, {kind:'saleform', id, uc});
  salePreview();
}
function salePreview(){
  const el = $('#s_prev'); if (!el || !S.sheet) return;
  const q = +$('#s_qty').value||0, p = +$('#s_price').value||0, f = +$('#s_fees').value||0, c = q * S.sheet.uc, pr = p - f - c;
  el.innerHTML = `Cost of ${q} unit${q===1?'':'s'}: ${money(c)} · <b style="color:${pr>=0?'var(--good)':'var(--acc2)'}">${pr>=0?'Profit':'Loss'} ${money(Math.abs(pr))}</b>`;
}

/* ---------- labels ---------- */
function wrapLines(ctx, text, maxW, maxLines){
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words){ const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  if (lines.length > maxLines){ lines.length = maxLines; let l = lines[maxLines-1]; while (ctx.measureText(l + '…').width > maxW && l.length) l = l.slice(0,-1); lines[maxLines-1] = l + '…'; }
  return lines;
}
async function makeLabel(it){
  await loadJs(JSB);
  const W = 675, H = 375, c = document.createElement('canvas'); c.width = W; c.height = H;   // 2.25 x 1.25 in at 300 dpi
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,W,H); x.fillStyle = '#000';
  const price = it.list_price > 0 ? money0(it.list_price) : '';
  let pw = 0;
  if (price){ x.font = '800 52px "Schibsted Grotesk",Arial,sans-serif'; pw = x.measureText(price).width + 16; x.textAlign = 'right'; x.fillText(price, W-20, 62); x.textAlign = 'left'; }
  x.font = '700 32px "Schibsted Grotesk",Arial,sans-serif';
  wrapLines(x, it.name || '', W-40-pw, 2).forEach((l,i) => x.fillText(l, 20, 48 + i*36));
  const bc = document.createElement('canvas');
  JsBarcode(bc, it.code, {format:'CODE128', width:4, height:160, displayValue:false, margin:0});
  const bw = Math.min(W-40, bc.width), bx = (W-bw)/2;
  x.imageSmoothingEnabled = false; x.drawImage(bc, bx, 128, bw, 150);
  x.font = '700 30px "Schibsted Grotesk",Arial,sans-serif'; x.textAlign = 'center'; x.fillText(it.code, W/2, 318);
  x.font = '400 24px "Schibsted Grotesk",Arial,sans-serif'; const p = S.pallets.get(it.pallet_id); x.fillText((p ? p.code : '') + (it.location ? ' · ' + it.location : ''), W/2, 352);
  return c;
}
async function openLabel(id){
  const it = S.items.get(id); if (!it) return;
  openSheet(`${head('Label')}<div class="muted">Building label…</div>`, {kind:'label', id});
  try{
    const c = await makeLabel(it); const url = c.toDataURL('image/png');
    if (!S.sheet || S.sheet.id !== id) return;
    openSheet(`${head('Label: ' + esc(it.code))}
    <div class="label"><img id="lblimg" alt=""></div>
    <p class="muted" style="margin:0">Sized for 2.25 × 1.25 in thermal labels. Share it to your label printer's app, or print directly if your printer supports AirPrint.</p>
    <div class="row"><button class="btn pri" data-sharelabel="${esc(id)}">Share or save</button><button class="btn" data-printlabel="${esc(id)}">Print</button></div>
    <button class="btn" data-item="${esc(id)}">Back to item</button>`, {kind:'label', id});
    $('#lblimg').src = url; $('#lblimg').alt = 'Barcode label for ' + (it.name || it.code);
  }catch(e){ if (S.sheet && S.sheet.id === id) $('#sheetin').insertAdjacentHTML('beforeend', '<div class="err">Could not build the label. Check your connection and try again.</div>'); }
}
async function shareBlob(blob, filename, type){
  const file = new File([blob], filename, {type});
  if (navigator.canShare && navigator.canShare({files:[file]})){
    try { await navigator.share({files:[file]}); return; } catch(e){ if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function shareLabel(id){
  const it = S.items.get(id); if (!it) return;
  const c = await makeLabel(it); const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  shareBlob(blob, 'label-' + it.code.replace(/[^\w-]/g,'') + '.png', 'image/png');
}
async function printLabel(id){
  const it = S.items.get(id); if (!it) return;
  const c = await makeLabel(it);
  const pa = $('#printarea'); pa.innerHTML = ''; const img = new Image(); img.src = c.toDataURL('image/png'); pa.appendChild(img);
  await img.decode().catch(() => {});
  try { window.print(); } catch(e){ toast('Printing not available. Use Share instead.'); }
}

/* ---------- scanning ---------- */
let scanner = null, scanBusy = false;
const formats = () => { const F = window.Html5QrcodeSupportedFormats; return [F.UPC_A, F.UPC_E, F.EAN_13, F.EAN_8, F.CODE_128, F.CODE_39, F.ITF, F.QR_CODE, F.DATA_MATRIX].filter(v => v !== undefined); };
function beep(){
  try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 1400; g.gain.value = .08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .09); setTimeout(() => a.close(), 300); } catch(e){}
  if (navigator.vibrate) navigator.vibrate(60);
}
async function startScan(){
  const msg = $('#scanmsg');
  msg.textContent = 'Starting camera…';
  try { await loadJs(QR); } catch(e){ msg.textContent = 'Scanner did not load. Check your connection or type the code.'; return; }
  $('#readerwrap').classList.add('on'); document.querySelector('[data-act=scan]').style.display = 'none';
  scanner = new Html5Qrcode('reader', { formatsToSupport: formats(), verbose: false, experimentalFeatures: { useBarCodeDetectorIfSupported: true } });
  scanBusy = false;
  try{
    await scanner.start({ facingMode: 'environment' },
      { fps: 12, qrbox: (w, h) => ({ width: Math.floor(Math.min(w * .9, 380)), height: Math.floor(Math.min(h * .55, 190)) }), aspectRatio: 1.333 },
      async text => { if (scanBusy) return; scanBusy = true; beep(); await stopScan(); $('#scanmsg').textContent = 'Got ' + text; lookup(text); },
      () => {});
    msg.textContent = 'Hold the barcode inside the box.';
  }catch(e){
    await stopScan();
    msg.textContent = 'Camera blocked. Allow camera for this app in iPhone Settings, or use Snap the box.';
  }
}
async function stopScan(){
  const s = scanner; scanner = null;
  if (s){ try { if (s.isScanning) await s.stop(); s.clear(); } catch(e){} }
  const w = $('#readerwrap'); if (w) w.classList.remove('on');
  const b = document.querySelector('[data-act=scan]'); if (b) b.style.display = '';
}
async function scanPhoto(file){
  const msg = $('#scanmsg'); msg.textContent = 'Reading barcode…';
  try{
    await loadJs(QR);
    const tmp = new Html5Qrcode('reader', { formatsToSupport: formats(), verbose: false });
    const text = await tmp.scanFile(file, false);
    try { tmp.clear(); } catch(e){}
    msg.textContent = 'Got ' + text; lookup(text);
  }catch(e){ msg.textContent = "Couldn't read it. Fill the frame with the barcode and avoid glare. Or type the numbers."; }
}

function lookup(code){
  code = String(code || '').trim(); if (!code) return;
  const hits = [...S.items.values()].filter(i => i.code === code);
  const msg = $('#scanmsg');
  if (hits.length === 1){ if (msg) msg.textContent = 'Found it.'; openItem(hits[0].id); return; }
  if (hits.length > 1){
    const C = calc();
    openSheet(`${head('Code ' + esc(code))}<p class="muted" style="margin:0">This barcode is in more than one pallet. Pick one.</p><div class="list">${hits.map(i => itemRow(i, C)).join('')}</div><button class="btn" data-newwith="${esc(code)}">Add to another pallet</button>`, {kind:'multi'});
    return;
  }
  if (!S.pallets.size){ if (msg) msg.textContent = 'New barcode. Add a pallet first.'; openItemForm({code}); return; }
  if (/^P\d+-\d+$/.test(code)){ if (msg) msg.textContent = 'New code. Add it.'; openItemForm({code}); return; }
  if (msg) msg.textContent = 'New barcode. Looking it up…';
  const ticket = {kind:'busy', code};
  openSheet(`${head('New barcode')}<div class="muted">Looking up ${esc(code)} online…</div>`, ticket);
  onlineLookup(code).then(r => {
    if (S.sheet !== ticket) return;                     // closed or moved on
    if (msg) msg.textContent = r.status === 'found' ? 'Found online.' : r.status === 'known' ? 'Seen this code before.' : 'Not found online. Snap the box to identify it.';
    openItemForm({code, product: r.p || null, lookup: r.status});
  });
}

/* ---------- data ---------- */
async function fetchAll(table){
  const out = []; const step = 1000;
  for (let from = 0; ; from += step){
    const { data, error } = await sb.from(table).select('*').range(from, from + step - 1);
    if (error) throw error;
    out.push(...data); if (data.length < step) break;
  }
  return out;
}
const pending = {};
function refetch(table){
  clearTimeout(pending[table]);
  pending[table] = setTimeout(async () => {
    try { const rows = await fetchAll(table); S[table] = new Map(rows.map(r => [r.id, r])); render(); }
    catch(e){ setSync('err', 'Sync error'); }
  }, 250);
}
async function loadEverything(){
  setSync('', 'Loading…');
  try{
    const [p, i, s] = await Promise.all(['pallets','items','sales'].map(fetchAll));
    S.pallets = new Map(p.map(r => [r.id, r])); S.items = new Map(i.map(r => [r.id, r])); S.sales = new Map(s.map(r => [r.id, r]));
    S.live = 1; setSync('on', 'Live'); render();
  }catch(e){ setSync('err', navigator.onLine ? 'Sync error' : 'Offline'); S.live = 1; render(); }
}
let channel = null;
function subscribe(){
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('pt-live');
  for (const t of ['pallets','items','sales']) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => refetch(t));
  channel.subscribe(st => { if (st === 'SUBSCRIBED') setSync('on', 'Live'); if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') setSync('err', 'Reconnecting…'); });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user){ ['pallets','items','sales'].forEach(refetch); } else if (document.hidden && scanner) stopScan(); });

function dbErr(e, el){
  const code = e && e.code;
  const m = code === '23505' ? 'That barcode is already in this pallet. Open it and tap +1 unit instead.'
    : code === '23503' ? 'This has sales attached. Undo the sales first.'
    : (e && /JWT|auth/i.test(e.message || '')) ? 'Your sign-in expired. Sign out and back in.'
    : 'Could not save. Check your connection and try again.';
  if (el) el.textContent = m; else toast(m);
}
function nextPalletCode(){ let n = 0; for (const p of S.pallets.values()){ const m = /^P(\d+)$/.exec(p.code || ''); if (m) n = Math.max(n, +m[1]); } return 'P' + String(n+1).padStart(2,'0'); }
function nextItemCode(pid){
  const p = S.pallets.get(pid); const pre = (p ? p.code : 'P00') + '-'; let n = 0;
  for (const i of S.items.values()) if (i.code && i.code.startsWith(pre)){ const k = parseInt(i.code.slice(pre.length), 10); if (k > n) n = k; }
  return pre + String(n+1).padStart(3,'0');
}

async function submitItem(f){
  const err = $('#f_err'); const o = S.sheet.opts; const it = o.id ? S.items.get(o.id) : null;
  const name = $('#f_name').value.trim(), pid = $('#f_pallet').value, qty = Math.max(1, parseInt($('#f_qty').value, 10) || 1);
  if (!name){ err.textContent = 'Give it a name.'; return; }
  if (it){ const sold = calc().itemSold[it.id] || 0; if (qty < sold){ err.textContent = `${sold} already sold. Units can't go below that.`; return; } }
  let code = $('#f_code').value.trim(); const generated = !code;
  if (generated) code = nextItemCode(pid);
  const pr = S.sheet.product || {};
  const data = { code, name, brand: $('#f_brand').value.trim() || null, pallet_id: pid, qty, list_price: parseFloat($('#f_price').value) || 0, location: $('#f_loc').value.trim() || null, notes: $('#f_notes').value.trim() || null,
    image_url: pr.image_url || (it && it.image_url) || null, retail_low: pr.retail_low || (it && it.retail_low) || null, retail_high: pr.retail_high || (it && it.retail_high) || null };
  const btn = f.querySelector('button.pri'); btn.disabled = true;
  try{
    let row;
    if (it){ const r = await sb.from('items').update(data).eq('id', it.id).select().single(); if (r.error) throw r.error; row = r.data; }
    else {
      let r = await sb.from('items').insert(data).select().single();
      if (r.error && r.error.code === '23505' && generated){ data.code = code = nextItemCode(pid).replace(/(\d+)$/, d => String(+d + 1).padStart(d.length, '0')); r = await sb.from('items').insert(data).select().single(); }
      if (r.error) throw r.error; row = r.data;
    }
    S.items.set(row.id, row);
    // Remember this code -> product, so the next box with the same code fills in by itself (any pallet, either phone).
    if (!generated && !/^P\d+-\d+$/.test(code)){
      try { await sb.from('products').upsert({ upc: code, title: name, brand: data.brand, image_url: data.image_url, retail_low: data.retail_low, retail_high: data.retail_high, category: pr.category || null, source: pr.source === 'upcitemdb' ? 'upcitemdb' : (pr.source || 'manual'), looked_up_at: new Date().toISOString() }); } catch(x){}
    }
    ls.set('pt.lastPallet', pid); if (data.location) ls.set('pt.lastLoc', data.location);
    toast(it ? 'Saved' : 'Added ' + code); render();
    if (!it && generated) openLabel(row.id); else openItem(row.id);
  }catch(e){ dbErr(e, err); btn.disabled = false; }
}
async function submitPallet(f){
  const err = $('#p_err'); const o = S.sheet.opts; const p = o.id ? S.pallets.get(o.id) : null;
  const cost = parseFloat($('#p_cost').value);
  if (!(cost >= 0)){ err.textContent = 'Enter what you paid.'; return; }
  const data = { name: $('#p_name').value.trim() || null, source: $('#p_src').value.trim() || null, date: $('#p_date').value || today(), cost, notes: $('#p_notes').value.trim() || null };
  const btn = f.querySelector('button.pri'); btn.disabled = true;
  try{
    let row;
    if (p){ const r = await sb.from('pallets').update(data).eq('id', p.id).select().single(); if (r.error) throw r.error; row = r.data; }
    else {
      let r;
      for (let tries = 0; tries < 3; tries++){
        const code = nextPalletCode();
        r = await sb.from('pallets').insert({ ...data, id: code, code }).select().single();
        if (!r.error || r.error.code !== '23505') break;
        S.pallets.set(code, { id: code, code });   // taken by the other phone; try the next number
      }
      if (r.error) throw r.error; row = r.data;
    }
    S.pallets.set(row.id, row); ls.set('pt.lastPallet', row.id);
    toast(p ? 'Pallet saved' : 'Pallet ' + row.code + ' created'); render();
    if (o.then && o.then.code && !o.then.lookup && /^\d{8,14}$/.test(o.then.code)) lookup(o.then.code);
    else if (o.then) openItemForm({ ...o.then, palletId: row.id }); else closeSheet();
  }catch(e){ dbErr(e, err); btn.disabled = false; }
}
async function submitSale(f){
  const err = $('#s_err'); const sh = S.sheet; const it = S.items.get(sh.id); if (!it) return;
  const qty = parseInt($('#s_qty').value, 10) || 0; const l = left(it, calc());
  if (qty < 1 || qty > l){ err.textContent = `Units must be 1 to ${l}.`; return; }
  const chb = $('#s_ch [aria-pressed=true]'); const ch = chb ? chb.dataset.ch : 'Other';
  const price = parseFloat($('#s_price').value) || 0;
  if (!price && ch !== 'Damaged / kept'){ err.textContent = 'Enter the price.'; return; }
  const btn = f.querySelector('button.pri'); btn.disabled = true;
  try{
    const r = await sb.from('sales').insert({ item_id: it.id, pallet_id: it.pallet_id, qty, price, fees: parseFloat($('#s_fees').value) || 0, channel: ch, sold_on: $('#s_date').value || today() }).select().single();
    if (r.error) throw r.error;
    S.sales.set(r.data.id, r.data); toast('Sale saved'); render(); openItem(it.id);
  }catch(e){ dbErr(e, err); btn.disabled = false; }
}

/* ---------- csv ---------- */
const csvCell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
function saveCsv(kind){
  const C = calc(); let rows;
  if (kind === 'items'){
    rows = [['Code','Item','Brand','Pallet','Units','Sold','Left','Cost each','Asking','Retail low','Retail high','Location','Notes','Photo URL']];
    for (const i of S.items.values()){ const s = C.itemSold[i.id] || 0; rows.push([i.code, i.name, i.brand || '', (S.pallets.get(i.pallet_id)||{}).code || '', i.qty, s, (+i.qty||0) - s, C.unitCost(i.pallet_id).toFixed(2), i.list_price || '', i.retail_low || '', i.retail_high || '', i.location || '', i.notes || '', i.image_url || '']); }
  } else {
    rows = [['Date','Item','Code','Pallet','Channel','Units','Price','Fees','Cost of units','Profit']];
    for (const s of [...S.sales.values()].sort((a,b) => (a.sold_on||'').localeCompare(b.sold_on||''))){ const i = S.items.get(s.item_id) || {}; const c = (+s.qty||0) * C.unitCost(s.pallet_id); rows.push([s.sold_on, i.name || '', i.code || '', (S.pallets.get(s.pallet_id)||{}).code || '', s.channel, s.qty, s.price, s.fees || 0, c.toFixed(2), ((+s.price||0) - (+s.fees||0) - c).toFixed(2)]); }
  }
  const csv = rows.map(r => r.map(csvCell).join(',')).join('\n');
  shareBlob(new Blob([csv], {type:'text/csv'}), `pallet-${kind}-${today()}.csv`, 'text/csv');
}

/* ---------- sign-in ---------- */
function setSync(cls, txt){ const s = $('#sync'); s.className = cls; s.querySelector('span').textContent = txt; }
function showLogin(msg){
  document.body.classList.add('out'); closeSheet();
  $('#view').innerHTML = `<form id="login">
    <h2>Sign in</h2>
    <p class="muted" style="margin:0">Use the email and password set up for you in Supabase.</p>
    <label class="field"><span>Email</span><input id="l_email" type="email" autocomplete="username" inputmode="email" required></label>
    <label class="field"><span>Password</span><input id="l_pass" type="password" autocomplete="current-password" required></label>
    <div id="l_err" class="err">${esc(msg || '')}</div>
    <button class="btn pri">Sign in</button>
  </form>`;
  setSync('', 'Signed out');
}
function onSignedIn(user){
  S.user = user; document.body.classList.remove('out');
  render(); loadEverything(); subscribe();
}

/* ---------- toast ---------- */
let tt; function toast(m){ const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => t.style.display = 'none', 2600); }

/* ---------- events ---------- */
let delArm = null;
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab){ if (scanner) await stopScan(); S.tab = d.tab; closeSheet(); render(); window.scrollTo(0,0); return; }
  if (d.act === 'close'){ closeSheet(); return; }
  if (d.act === 'scan'){ startScan(); return; }
  if (d.act === 'stopscan'){ await stopScan(); $('#scanmsg').textContent = ''; return; }
  if (d.act === 'nocode'){ openItemForm({generate:true}); return; }
  if (d.act === 'newpallet'){ openPalletForm({}); return; }
  if (d.act === 'csv-items'){ saveCsv('items'); return; }
  if (d.act === 'csv-sales'){ saveCsv('sales'); return; }
  if (d.act === 'refresh'){ loadEverything(); return; }
  if (d.act === 'relookup'){ relookup(b); return; }
  if (d.act === 'stockform'){ formStockSearch(); return; }
  if (d.act === 'pricecheck'){ priceCheck(false); return; }
  if (d.webpick !== undefined){ pickWeb(+d.webpick); return; }
  if (d.act === 'nopic'){ const box = b.closest('#f_pics, #d_pics'); if (box) box.innerHTML = ''; return; }
  if (d.stockitem){
    const it = S.items.get(d.stockitem); if (!it) return;
    findPhotos([it.brand, it.name].filter(Boolean).join(' ') || it.code, $('#d_pics'), async url => {
      const r = await sb.from('items').update({ image_url: url }).eq('id', it.id).select().single();
      if (r.error){ dbErr(r.error); return; }
      S.items.set(r.data.id, r.data);
      if (!/^P\d+-\d+$/.test(it.code)) { try { await sb.from('products').update({ image_url: url }).eq('upc', it.code); } catch(x){} }
      toast('Photo saved'); render();
    });
    return;
  }
  if (d.act === 'signout'){ await sb.auth.signOut(); return; }
  if (d.item){ openItem(d.item); return; }
  if (d.sale){ openSaleForm(d.sale); return; }
  if (d.label){ openLabel(d.label); return; }
  if (d.sharelabel){ shareLabel(d.sharelabel); return; }
  if (d.printlabel){ printLabel(d.printlabel); return; }
  if (d.edititem){ openItemForm({id:d.edititem}); return; }
  if (d.editpallet){ openPalletForm({id:d.editpallet}); return; }
  if (d.newwith){ openItemForm({code:d.newwith}); return; }
  if (d.viewpallet){ S.tab = 'items'; S.pf = d.viewpallet; S.filter = 'all'; render(); window.scrollTo(0,0); return; }
  if (d.filter){ S.filter = d.filter; render(); return; }
  if (d.ch){ b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (d.ch === 'Damaged / kept') $('#s_price').value = 0; salePreview(); return; }
  if (d.addunit){ const it = S.items.get(d.addunit); const r = await sb.from('items').update({ qty: (+it.qty||0) + 1 }).eq('id', it.id).select().single(); if (r.error) dbErr(r.error); else { S.items.set(r.data.id, r.data); toast('Now ' + r.data.qty + ' units'); render(); } return; }
  if (d.delsale){ if (delArm !== d.delsale){ delArm = d.delsale; b.textContent = 'Tap to confirm'; return; } delArm = null; const r = await sb.from('sales').delete().eq('id', d.delsale); if (r.error) dbErr(r.error); else { S.sales.delete(d.delsale); toast('Sale removed'); render(); } return; }
  if (d.delitem){ if (delArm !== d.delitem){ delArm = d.delitem; b.textContent = 'Tap again to delete for good'; return; } delArm = null; const r = await sb.from('items').delete().eq('id', d.delitem); if (r.error) dbErr(r.error); else { S.items.delete(d.delitem); closeSheet(); toast('Item deleted'); render(); } return; }
});
$('#scrim').addEventListener('click', closeSheet);
document.addEventListener('submit', async e => {
  e.preventDefault();
  const id = e.target.id;
  if (id === 'login'){
    const btn = e.target.querySelector('button'); btn.disabled = true; $('#l_err').textContent = '';
    const { error } = await sb.auth.signInWithPassword({ email: $('#l_email').value.trim(), password: $('#l_pass').value });
    if (error){ $('#l_err').textContent = 'Wrong email or password.'; btn.disabled = false; }
    return;
  }
  if (id === 'pctform'){ const v = parseFloat($('#pct').value); if (v > 0 && v <= 100){ ls.set('pt.pct', String(v)); toast('Suggested price set to ' + v + '% of retail'); } else toast('Enter 1 to 100'); return; }
  if (id === 'codeform'){ lookup($('#codein').value); $('#codein').value = ''; return; }
  if (id === 'itemform') submitItem(e.target);
  if (id === 'palletform') submitPallet(e.target);
  if (id === 'saleform') submitSale(e.target);
});
document.addEventListener('input', e => {
  if (e.target.id === 'q'){ S.q = e.target.value; render(); }
  if (/^s_(qty|price|fees)$/.test(e.target.id)) salePreview();
  if (e.target.id === 'f_code'){ const b = document.querySelector('[data-act=relookup]'); if (b) b.style.display = /^\d{8,14}$/.test(e.target.value.trim()) ? '' : 'none'; }
  if (e.target.id === 'f_code' || e.target.id === 'f_name'){ clearTimeout(window.__rs); window.__rs = setTimeout(renderSearch, 300); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'pf'){ S.pf = e.target.value; render(); return; }
  if (e.target.id === 'cam'){ const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) scanPhoto(f); }
  if (e.target.id === 'f_photo'){ const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) identifyPhoto(f); }
  if (e.target.id === 'snapcam'){ const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) snapBox(f); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet) closeSheet(); });

/* ---------- boot ---------- */
const cfg = window.PT_CONFIG || {};
if (!window.supabase || !cfg.supabaseUrl || /PASTE/.test(cfg.supabaseUrl + cfg.supabaseAnonKey)){
  $('#view').innerHTML = `<div class="card"><h3>Almost there</h3><p class="muted">${window.supabase ? 'Open config.js and paste your Supabase Project URL and anon key. Then reload.' : 'Could not load the database library. Check your connection and reload.'}</p></div>`;
  setSync('err', 'Not set up');
  return;
}
sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
sb.auth.onAuthStateChange((event, session) => {
  if (session && session.user){ if (!S.user || S.user.id !== session.user.id) onSignedIn(session.user); }
  else if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION'){ S.user = null; if (channel){ sb.removeChannel(channel); channel = null; } showLogin(); }
});
})();
