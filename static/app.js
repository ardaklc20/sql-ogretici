/* SQL Öğretici — oyun mantığı */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const SCHEMA_ORDER = ["company", "airline", "university", "library", "uni2", "teori"];

  /* ----------------------------------------------------- kalıcı durum */
  const KEY = "sql-ogretici-v1";
  const store = (() => {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (_) { s = {}; }
    return Object.assign({ ilerleme: {}, xp: 0, seri: 0, enIyiSeri: 0, taslak: {}, trAcik: false, son: null, filtre: "hepsi", kapali: {}, sekil: {}, kartlar: false }, s);
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (_) { /* gizli mod */ } };

  /* ----------------------------------------------------- uygulama durumu */
  let all = [], schemas = {}, current = null, detail = null, hintN = 0, showAllTables = false;
  const schemaCache = {};
  const openSamples = new Set();

  const api = async (path, body) => {
    const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    return r.json();
  };
  const getSchema = async name => schemaCache[name] || (schemaCache[name] = await api("/api/sema/" + name));

  const editor = new SqlEditor($("#editor"), {
    onRun: () => run(),
    onCheck: () => check(),
    onChange: v => { if (current) { store.taslak[current.id] = v; saveSoon(); } },
  });
  let t;
  const saveSoon = () => { clearTimeout(t); t = setTimeout(save, 400); };

  /* ----------------------------------------------------- başlangıç */
  async function init() {
    const data = await api("/api/sorular");
    all = data.sorular;
    schemas = data.semalar;
    renderTabs();
    renderList();
    updateStats();
    const start = (store.son && all.find(q => q.id === store.son)) || all[0];
    openQuestion(start.id);
  }

  /* ----------------------------------------------------- yan menü */
  function renderTabs() {
    const tabs = [["hepsi", "Hepsi"]].concat(SCHEMA_ORDER.filter(s => all.some(q => q.sema === s)).map(s => [s, schemas[s].ad.replace(" (Silberschatz)", "²")]));
    $("#schemaTabs").innerHTML = tabs.map(([k, ad]) => `<button data-s="${k}" class="${store.filtre === k ? "on" : ""}">${esc(ad)}</button>`).join("");
  }
  $("#schemaTabs").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    store.filtre = b.dataset.s;
    save();
    renderTabs();
    renderList();
  });
  $("#search").addEventListener("input", () => renderList());

  function status(id) { return (store.ilerleme[id] || {}).durum || ""; }
  const ICON = { cozuldu: "✓", denendi: "◐", goruldu: "◌" };

  function renderList() {
    const term = $("#search").value.trim().toLowerCase();
    const groups = new Map();
    for (const q of all) {
      if (store.filtre !== "hepsi" && q.sema !== store.filtre) continue;
      if (term && !(`${q.en} ${q.baslik_en} ${q.baslik_tr} ${q.bolum}`.toLowerCase().includes(term))) continue;
      if (!groups.has(q.bolum)) groups.set(q.bolum, []);
      groups.get(q.bolum).push(q);
    }
    let html = "";
    for (const [bolum, qs] of groups) {
      const done = qs.filter(q => status(q.id) === "cozuldu").length;
      const closed = store.kapali[bolum] && !term && !(current && qs.some(q => q.id === current.id));
      html += `<div class="group${closed ? " closed" : ""}" data-b="${esc(bolum)}">
        <button class="group-head"><span class="caret">▼</span><span>${esc(bolum)}</span><span class="count">${done}/${qs.length}</span></button>
        <div class="mini-bar"><div style="width:${(100 * done / qs.length).toFixed(1)}%"></div></div>
        <div class="items">${qs.map(q => {
          const st = status(q.id);
          const label = q.baslik_en || q.en;
          return `<button class="qitem${current && q.id === current.id ? " active" : ""}" data-id="${q.id}">
            <span class="no">${esc(q.no)}.</span><span class="txt">${esc(label)}</span><span class="st ${st}">${ICON[st] || ""}</span></button>`;
        }).join("")}</div></div>`;
    }
    $("#qlist").innerHTML = html || `<p style="padding:14px;color:var(--muted)">Sonuç yok.</p>`;
    const act = $("#qlist .qitem.active");
    if (act) act.scrollIntoView({ block: "nearest" });
  }
  $("#qlist").addEventListener("click", e => {
    const qi = e.target.closest(".qitem");
    if (qi) { openQuestion(qi.dataset.id); $("#sidebar").classList.remove("open"); return; }
    const gh = e.target.closest(".group-head");
    if (gh) {
      const g = gh.parentElement;
      g.classList.toggle("closed");
      store.kapali[g.dataset.b] = g.classList.contains("closed");
      save();
    }
  });
  $("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

  /* ----------------------------------------------------- soru açma */
  async function openQuestion(id) {
    current = all.find(q => q.id === id);
    store.son = id;
    save();
    hintN = 0;
    $("#hintBtn").disabled = false;
    showAllTables = false;
    openSamples.clear();
    $("#allTablesBtn").classList.remove("on");
    $("#feedback").hidden = true;
    $("#hints").innerHTML = "";
    $("#solution").hidden = true;
    $("#result").innerHTML = "";
    renderList();
    detail = await api("/api/soru/" + id);
    renderQuestion();
    const sc = detail.sema !== "teori" ? await getSchema(detail.sema) : { tablolar: [], gorsel: [] };
    editor.setSchema(sc.tablolar);
    renderTables(sc);
    const theory = detail.tur === "teori";
    editor.setPlaceholder(theory
      ? "Cevabını buraya yaz, sonra “Çözümü göster” ile karşılaştır…"
      : "SQL sorgunu buraya yaz… (s yaz, Tab'a bas → SELECT)");
    editor.value = store.taslak[id] || "";
    $("#runBtn").disabled = theory;
    $("#checkBtn").textContent = theory ? "✓ Kendimi değerlendir" : "✓ Kontrol et";
    const p = store.ilerleme[id];
    if (p && p.durum === "cozuldu") feedback("ok", `<span class="big">✓</span> Bu soruyu daha önce çözdün (+${p.puan} puan). İstersen tekrar dene.`);
    editor.focus();
    $("#main").scrollTop = 0;
  }

  function renderQuestion() {
    const d = detail;
    const sch = schemas[d.sema] ? schemas[d.sema].ad : d.sema;
    const turAd = { sorgu: "SELECT sorusu", degisiklik: "UPDATE / DELETE", ddl: "CREATE TABLE (DDL)", teori: "Teori" }[d.tur];
    $("#qMeta").innerHTML = `<span class="tag schema">${esc(sch)}</span><span class="tag">${esc(d.bolum)}</span><span class="tag">Soru ${esc(d.no)}</span><span class="tag">${turAd}</span>`;
    let title = d.baslik_en || "";
    let sub = d.baslik_tr && d.baslik_tr !== d.baslik_en ? d.baslik_tr : "";
    if (!title) { title = `Question ${d.no}`; }
    $("#qTitle").innerHTML = esc(title) + (sub && store.trAcik ? ` <span class="sub">· ${esc(sub)}</span>` : "");
    $("#qEn").textContent = d.en;
    $("#qTr").textContent = d.tr;
    $("#trBox").hidden = !store.trAcik;
    $("#trBtn").textContent = store.trAcik ? "🇬🇧 Türkçeyi gizle" : "🇹🇷 Türkçesini gör";
    const b = d.beklenen;
    let exp = "";
    if (b && b.tur === "sorgu") exp = `Beklenen sonuç: <b>${b.satir_sayisi}</b> satır${b.sirali ? " · <b>sıralı</b> (ORDER BY)" : ""}`;
    else if (b && b.tur === "degisiklik") exp = `Bu soru <b>${esc(b.tablo)}</b> tablosunu değiştirir; kontrol, tablonun son hâlini karşılaştırır.`;
    else if (d.tur === "ddl") exp = "Kontrol: kolonlar, PRIMARY KEY ve FOREIGN KEY (ON DELETE dahil) karşılaştırılır.";
    else if (d.tur === "teori") exp = "Otomatik kontrol yok: yaz, çözümle karşılaştır, kendini puanla.";
    $("#expected").innerHTML = exp;
  }

  $("#trBtn").addEventListener("click", () => {
    store.trAcik = !store.trAcik;
    save();
    renderQuestion();
  });

  /* ----------------------------------------------------- tablolar */
  function renderTables(sc) {
    const panel = $("#tablesPanel");
    const gorsel = sc.gorsel || [];
    if (!sc.tablolar.length && !gorsel.length) { panel.hidden = true; return; }
    panel.hidden = false;

    // 1) PDF'teki şema fotoğrafı — her sorunun üstünde doğrudan görünür
    const fig = $("#figure");
    if (gorsel.length) {
      const i = Math.min(store.sekil[detail.sema] || 0, gorsel.length - 1);
      fig.hidden = false;
      $("#figImg").src = gorsel[i].src;
      $("#figImg").alt = `${sc.ad} — ${gorsel[i].ad}`;
      $("#figTitle").textContent = `${sc.ad} — ${gorsel[i].ad}`;
      $("#figTabs").innerHTML = gorsel.length > 1
        ? gorsel.map((g, k) => `<button class="chip-btn${k === i ? " on" : ""}" data-fig="${k}">${esc(g.ad)}</button>`).join("")
        : "";
    } else {
      fig.hidden = true;
      $("#figTabs").innerHTML = "";
      $("#figTitle").textContent = `${sc.ad} şeması`;
    }

    // 2) Tablo kartları (örnek veri, PK/FK) — fotoğraf varsa açılır/kapanır
    const kartlarAcik = !gorsel.length || store.kartlar;
    $("#cardsBtn").hidden = !gorsel.length || !sc.tablolar.length;
    $("#cardsBtn").textContent = kartlarAcik ? "▾ Tablo kartlarını gizle" : "▸ Tablo kartları ve örnek veri";
    $("#allTablesBtn").hidden = !kartlarAcik || !sc.tablolar.length;
    if (!kartlarAcik || !sc.tablolar.length) { $("#tables").innerHTML = ""; return; }
    const used = detail.tablolar || [];
    const list = showAllTables || !used.length ? sc.tablolar : used.map(n => sc.tablolar.find(t => t.ad === n)).filter(Boolean);
    $("#tables").innerHTML = `<div class="tables-sub">${showAllTables || !used.length ? "Tüm tablolar" : "Bu soruda kullanılan tablolar"}</div>` + list.map(t => {
      const cols = t.kolonlar.map(c => {
        const tip = [c.tip, c.pk ? "PRIMARY KEY" : "", c.fk ? "→ " + c.fk : ""].filter(Boolean).join(" · ");
        return `<span class="col${c.pk ? " pk" : ""}${c.fk ? " fk" : ""}" data-tip="${esc(tip)}">${esc(c.ad)}</span>`;
      }).join("");
      const open = openSamples.has(t.ad);
      return `<div class="tcard"><div class="tname">${esc(t.ad)}
          <button class="rows-btn" data-t="${esc(t.ad)}">${open ? "▾ veriyi gizle" : "▸ örnek veri"} (${t.satir_sayisi} satır)</button></div>
        <div class="cols">${cols}</div>
        ${open ? `<div class="sample">${gridHtml(t.kolonlar.map(c => c.ad), t.satirlar, 220)}</div>` : ""}</div>`;
    }).join("") + `<div class="legend"><span><span class="pkx">Altı çizili</span> = birincil anahtar (PK)</span><span><span class="fkx">↗</span> = yabancı anahtar (FK) — üzerine gel, nereye bağlandığını gör</span></div>`;
  }
  $("#figTabs").addEventListener("click", async e => {
    const b = e.target.closest("[data-fig]");
    if (!b) return;
    store.sekil[detail.sema] = +b.dataset.fig;
    save();
    renderTables(await getSchema(detail.sema));
  });
  $("#figImg").addEventListener("click", () => {
    const img = $("#figImg");
    modal(img.alt, `<img src="${img.getAttribute("src")}" alt="${esc(img.alt)}">`);
  });
  $("#cardsBtn").addEventListener("click", async () => {
    store.kartlar = !store.kartlar;
    save();
    renderTables(await getSchema(detail.sema));
  });
  $("#tables").addEventListener("click", async e => {
    const b = e.target.closest(".rows-btn");
    if (!b) return;
    openSamples.has(b.dataset.t) ? openSamples.delete(b.dataset.t) : openSamples.add(b.dataset.t);
    renderTables(await getSchema(detail.sema));
  });
  $("#allTablesBtn").addEventListener("click", async () => {
    showAllTables = !showAllTables;
    $("#allTablesBtn").classList.toggle("on", showAllTables);
    $("#allTablesBtn").textContent = showAllTables ? "Sadece ilgili tablolar" : "Tüm şemayı göster";
    renderTables(await getSchema(detail.sema));
  });

  /* ----------------------------------------------------- sonuç tablosu */
  function cell(v) {
    if (v === null || v === undefined) return `<td class="null">NULL</td>`;
    if (typeof v === "number") return `<td class="num">${Number.isInteger(v) ? v : +v.toFixed(4)}</td>`;
    return `<td>${esc(v)}</td>`;
  }
  function gridHtml(cols, rows, maxH) {
    return `<div class="grid-wrap" style="${maxH ? `max-height:${maxH}px` : ""}"><table class="grid"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map(cell).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function showResult(res, title) {
    if (!res) { $("#result").innerHTML = ""; return; }
    if (!res.kolonlar || !res.kolonlar.length) {
      $("#result").innerHTML = `<div class="result-head">${res.etkilenen != null ? `${res.etkilenen} satır etkilendi.` : "Komut çalıştı."}</div>`;
      return;
    }
    const total = res.toplam != null ? res.toplam : res.satirlar.length;
    const more = total > res.satirlar.length ? ` (ilk ${res.satirlar.length} gösteriliyor)` : "";
    const head = title || (res.tablo ? `${res.tablo} tablosunun son hâli` : "Senin sonucun");
    const aff = res.etkilenen != null ? ` · ${res.etkilenen} satır etkilendi` : "";
    $("#result").innerHTML = `<div class="result-head">${esc(head)} · ${total} satır${more}${aff}</div>` + gridHtml(res.kolonlar, res.satirlar);
  }

  function feedback(kind, html) {
    const f = $("#feedback");
    f.className = "feedback " + kind;
    f.innerHTML = html;
    f.hidden = false;
    if (kind === "bad") { f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); }
  }

  /* ----------------------------------------------------- eylemler */
  async function run() {
    if (!current || detail.tur === "teori") return;
    if (!editor.value.trim()) return feedback("info", "Önce bir sorgu yaz. İpucu: <b>s</b> yazıp <kbd>Tab</kbd>'a bas.");
    const r = await api("/api/calistir", { id: current.id, sql: editor.value });
    if (r.hata) { feedback("bad", `<span class="err">${esc(r.hata)}</span>`); showResult(null); return; }
    $("#feedback").hidden = true;
    showResult(r);
  }

  function award() {
    const p = store.ilerleme[current.id] || {};
    if (p.durum === "cozuldu") return 0;
    let pts = { sorgu: 10, degisiklik: 12, ddl: 12, teori: 5 }[detail.tur] || 10;
    pts -= 2 * (p.ipucu || 0);
    pts -= Math.min(4, p.yanlis || 0);
    if (p.cozumGoruldu) pts = 0;
    pts = Math.max(p.cozumGoruldu ? 0 : 2, pts);
    store.ilerleme[current.id] = Object.assign(p, { durum: "cozuldu", puan: pts });
    store.xp += pts;
    return pts;
  }

  function markAttempt(wrong) {
    const p = store.ilerleme[current.id] || {};
    if (p.durum !== "cozuldu") p.durum = p.cozumGoruldu ? "goruldu" : "denendi";
    if (wrong) p.yanlis = (p.yanlis || 0) + 1;
    store.ilerleme[current.id] = p;
  }

  async function check() {
    if (!current) return;
    if (detail.tur === "teori") return showSolution(true);
    if (!editor.value.trim()) return feedback("info", "Önce bir sorgu yaz, sonra kontrol et.");
    const r = await api("/api/kontrol", { id: current.id, sql: editor.value });
    if (r.hata) {
      feedback("bad", `<span class="big">✗</span><span class="err">${esc(r.hata)}</span>`);
      markAttempt(true);
      store.seri = 0;
    } else if (r.dogru) {
      const already = (store.ilerleme[current.id] || {}).durum === "cozuldu";
      const pts = award();
      store.seri += 1;
      store.enIyiSeri = Math.max(store.enIyiSeri, store.seri);
      feedback("ok", `<span class="big">✓ ${already ? "Yine doğru!" : `+${pts} puan`}</span>${esc(r.mesaj)}` +
        ` <button class="btn" id="goNext" style="margin-left:8px">Sonraki soru →</button>`);
      $("#goNext").onclick = next;
      confetti();
    } else {
      feedback("bad", `<span class="big">✗</span>${esc(r.mesaj)}`);
      markAttempt(true);
      store.seri = 0;
    }
    save();
    updateStats();
    renderList();
    if (r.sonuc) showResult(r.sonuc);
  }

  async function hint() {
    if (!current) return;
    const r = await api("/api/ipucu", { id: current.id, n: hintN });
    if (r.hata) return feedback("bad", esc(r.hata));
    const p = store.ilerleme[current.id] || {};
    if (p.durum !== "cozuldu" && hintN + 1 > (p.ipucu || 0)) { p.ipucu = hintN + 1; store.ilerleme[current.id] = p; save(); }
    const multi = r.ipucu.includes("\n");
    $("#hints").insertAdjacentHTML("beforeend", `<div class="hint${multi ? " pre" : ""}"><b>İpucu ${r.n + 1}/${r.toplam}</b>${esc(r.ipucu)}</div>`);
    if (r.n >= r.toplam - 1) $("#hintBtn").disabled = true;
    else hintN = r.n + 1;
  }

  async function showSolution(selfGrade) {
    if (!current) return;
    const p = store.ilerleme[current.id] || {};
    if (!selfGrade && p.durum !== "cozuldu" && detail.tur !== "teori") {
      if (!confirm("Çözümü görürsen bu sorudan puan alamazsın. Yine de göster?")) return;
      p.cozumGoruldu = true;
      p.durum = "goruldu";
      store.ilerleme[current.id] = p;
      store.seri = 0;
      save();
      updateStats();
      renderList();
    }
    const r = await api("/api/cozum", { id: current.id });
    let html = `<h4>PDF'teki çözüm</h4><pre class="codeblock">${esc(r.cevap)}</pre>`;
    r.alternatifler.forEach((a, i) => { html += `<h4>Alternatif ${r.alternatifler.length > 1 ? i + 1 : ""}</h4><pre class="codeblock">${esc(a)}</pre>`; });
    r.notlar.forEach(n => { html += `<p class="note">📝 ${esc(n)}</p>`; });
    if (detail.tur === "teori" && p.durum !== "cozuldu") {
      html += `<div class="btn-row"><button class="btn primary" id="selfOk">✓ Bildim</button><button class="btn" id="selfBad">✗ Bilemedim</button></div>`;
    } else if (detail.tur !== "teori") {
      html += `<div class="btn-row"><button class="btn" id="copySol">Çözümü editöre kopyala</button></div>`;
    }
    $("#solution").innerHTML = html;
    $("#solution").hidden = false;
    const ok = $("#selfOk"), bad = $("#selfBad"), cp = $("#copySol");
    if (ok) ok.onclick = () => {
      const pts = award(); store.seri += 1; store.enIyiSeri = Math.max(store.enIyiSeri, store.seri); save(); updateStats(); renderList();
      feedback("ok", `<span class="big">✓ +${pts} puan</span> Harika! <button class="btn" id="goNext" style="margin-left:8px">Sonraki soru →</button>`);
      $("#goNext").onclick = next; $("#solution .btn-row").remove(); confetti();
    };
    if (bad) bad.onclick = () => {
      markAttempt(true); store.seri = 0; save(); updateStats(); renderList();
      feedback("bad", "Sorun değil — çözümü bir kez daha oku, sonra tekrar dene.");
    };
    if (cp) cp.onclick = () => { editor.value = r.cevap; store.taslak[current.id] = r.cevap; save(); editor.focus(); };
  }

  function step(d) {
    const visible = [...document.querySelectorAll("#qlist .qitem")].map(b => b.dataset.id);
    const list = visible.length ? visible : all.map(q => q.id);
    let i = list.indexOf(current.id);
    if (i < 0) i = 0;
    const j = Math.min(list.length - 1, Math.max(0, i + d));
    if (list[j] !== current.id) openQuestion(list[j]);
  }
  const next = () => step(1);

  $("#runBtn").addEventListener("click", run);
  $("#checkBtn").addEventListener("click", check);
  $("#hintBtn").addEventListener("click", hint);
  $("#solutionBtn").addEventListener("click", () => showSolution(false));
  $("#nextBtn").addEventListener("click", next);
  $("#prevBtn").addEventListener("click", () => step(-1));

  /* ----------------------------------------------------- istatistik */
  function updateStats() {
    const solved = Object.values(store.ilerleme).filter(p => p.durum === "cozuldu").length;
    const lvl = Math.floor(store.xp / 100) + 1;
    const prevXp = +$("#xp").textContent;
    $("#xp").textContent = store.xp;
    if (store.xp > prevXp) { $("#xp").classList.remove("bump"); void $("#xp").offsetWidth; $("#xp").classList.add("bump"); }
    $("#streak").textContent = store.seri + (store.seri >= 3 ? " 🔥" : "");
    $("#level").textContent = lvl;
    $("#levelBar").style.width = (store.xp % 100) + "%";
    $("#solved").textContent = `${solved}/${all.length}`;
  }

  /* ----------------------------------------------------- katalog */
  let katalog = null;
  async function katalogAc() {
    if (!katalog) katalog = await fetch("katalog.json").then(r => r.json());
    const en = (current && current.en) || (detail && detail.en) || "";
    const uyan = en ? katalog.kaliplar.filter(k => k.tetik && new RegExp(k.tetik, "i").test(en)) : [];
    const ornekler = k => !k.tetik ? [] : all.filter(q => q.tur !== "teori" && new RegExp(k.tetik, "i").test(q.en)).slice(0, 4);
    const kart = k => {
      const ex = ornekler(k);
      return `<article class="kcard" data-ara="${esc((k.baslik + " " + k.gorursen.join(" ") + " " + k.yaz + " " + k.aciklama + " " + k.tuzak).toLowerCase())}">
        <h4>${esc(k.baslik)}</h4>
        <div class="k-row"><span class="k-lbl">Soruda görürsen</span><span class="k-chips">${k.gorursen.map(g => `<code>${esc(g)}</code>`).join("")}</span></div>
        <div class="k-row"><span class="k-lbl">Yaz</span><code class="k-yaz">${esc(k.yaz)}</code></div>
        ${k.aciklama ? `<p class="k-acik">${esc(k.aciklama)}</p>` : ""}
        <pre class="codeblock">${esc(k.ornek)}</pre>
        ${k.tuzak ? `<p class="k-tuzak">⚠️ ${esc(k.tuzak)}</p>` : ""}
        ${ex.length ? `<div class="k-row"><span class="k-lbl">PDF'te</span><span class="k-chips">${ex.map(q => `<button class="chip-btn k-soru" data-id="${esc(q.id)}" title="${esc(q.en)}">${esc(q.id)} · ${esc(q.baslik_en || "")}</button>`).join("")}</span></div>` : ""}
      </article>`;
    };
    const gruplar = [...new Set(katalog.kaliplar.map(k => k.grup))];
    modal("📖 Katalog — sorudaki ifade → SQL", `
      <div class="k-top">
        <ol class="k-sira">${katalog.okuma_sirasi.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
        <input id="katalogAra" type="search" placeholder="Katalogda ara (ör. each, NULL, supervisor, hepsi)…" autocomplete="off">
      </div>
      ${uyan.length ? `<section class="k-grup k-uyan"><h3>Bu soruda işine yarayabilecekler</h3><p class="k-soru-en">${esc(en)}</p><div class="k-grid">${uyan.map(kart).join("")}</div></section>` : ""}
      ${gruplar.map(g => `<section class="k-grup k-hepsi"><h3>${esc(g)}</h3><div class="k-grid">${katalog.kaliplar.filter(k => k.grup === g).map(kart).join("")}</div></section>`).join("")}`);
    $("#modal").classList.add("wide");
    const ara = $("#katalogAra");
    ara.addEventListener("input", () => {
      const t = ara.value.trim().toLowerCase();
      document.querySelectorAll("#modalBody .k-uyan").forEach(x => x.hidden = !!t);
      document.querySelectorAll("#modalBody .k-hepsi").forEach(sec => {
        let n = 0;
        sec.querySelectorAll(".kcard").forEach(c => { const ok = !t || c.dataset.ara.includes(t); c.hidden = !ok; n += ok; });
        sec.hidden = !n;
      });
    });
  }
  $("#katalogBtn").addEventListener("click", katalogAc);
  $("#katalogTopBtn").addEventListener("click", katalogAc);
  $("#modalBody").addEventListener("click", e => {
    const b = e.target.closest(".k-soru");
    if (!b) return;
    $("#modal").hidden = true;
    openQuestion(b.dataset.id);
  });

  /* ----------------------------------------------------- modal & konfeti */
  function modal(title, html) {
    $("#modal").classList.remove("wide");
    $("#modalTitle").textContent = title;
    $("#modalBody").innerHTML = html;
    $("#modal").hidden = false;
  }
  $("#modalClose").addEventListener("click", () => $("#modal").hidden = true);
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") $("#modal").hidden = true; });

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = $("#confetti");
    const colors = ["#3b6cf6", "#17915a", "#f2b25c", "#c792ea", "#ff7a7d", "#4fd6be"];
    for (let i = 0; i < 70; i++) {
      const d = document.createElement("div");
      d.className = "cf";
      d.style.left = 30 + Math.random() * 40 + "vw";
      d.style.top = "-14px";
      d.style.background = colors[i % colors.length];
      d.style.setProperty("--dx", (Math.random() - .5) * 60 + "vw");
      d.style.setProperty("--rot", Math.random() * 720 + "deg");
      d.style.animationDelay = Math.random() * .25 + "s";
      box.appendChild(d);
      setTimeout(() => d.remove(), 1700);
    }
  }

  init().catch(err => {
    $("#qTitle").textContent = "Sunucuya bağlanılamadı";
    $("#qEn").textContent = "server.py çalışıyor mu? Terminalde: python3 server.py  (" + err + ")";
  });
})();
