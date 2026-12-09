/* SQL Öğretici — küçük, bağımlılıksız SQL editörü
   Renklendirme · satır numaraları · bağlama duyarlı otomatik tamamlama (Tab) */
(function () {
  // Sıra = öncelik ("s" yazınca SELECT ilk sırada gelsin diye)
  const KEYWORDS = [
    "SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "JOIN", "INNER JOIN", "LEFT JOIN", "ON", "AS",
    "AND", "OR", "NOT", "IN", "NOT IN", "EXISTS", "NOT EXISTS", "DISTINCT", "LIKE", "NOT LIKE", "BETWEEN",
    "IS NULL", "IS NOT NULL", "NULL", "ASC", "DESC", "LIMIT", "UNION", "UNION ALL", "INTERSECT", "EXCEPT",
    "CASE", "WHEN", "THEN", "ELSE", "END", "ALL", "ANY", "BY", "SET", "VALUES", "UPDATE", "DELETE FROM",
    "INSERT INTO", "CREATE TABLE", "PRIMARY KEY", "FOREIGN KEY", "REFERENCES", "ON DELETE CASCADE",
    "NOT NULL", "UNIQUE", "CHECK", "DEFAULT", "RIGHT JOIN", "FULL OUTER JOIN", "CROSS JOIN", "OFFSET",
    "FETCH FIRST 1 ROWS ONLY", "CURRENT_DATE", "CREATE ASSERTION", "CREATE VIEW", "DROP TABLE", "ALTER TABLE",
  ];
  const FUNCTIONS = ["COUNT", "SUM", "AVG", "MIN", "MAX", "COALESCE", "ROUND", "UPPER", "LOWER", "LENGTH",
    "SUBSTR", "IFNULL", "YEAR", "MONTH", "EXTRACT", "CAST", "ABS"];
  const TYPES = ["INT", "INTEGER", "VARCHAR", "CHAR", "DATE", "DECIMAL", "TEXT", "TIME"];
  const KW_WORDS = new Set();
  KEYWORDS.concat(TYPES).forEach(k => k.split(" ").forEach(w => KW_WORDS.add(w)));
  ["ROWS", "ROW", "ONLY", "FIRST", "NEXT", "FETCH", "TOP", "CASCADE", "DELETE", "INSERT", "INTO", "TABLE",
    "CREATE", "KEY", "PRIMARY", "FOREIGN", "OUTER", "FULL", "CROSS", "RIGHT", "INNER", "LEFT", "ASSERTION", "VIEW",
    "DROP", "ALTER", "CONSTRAINT", "TRUE", "FALSE", "WITH", "RECURSIVE"].forEach(w => KW_WORDS.add(w));
  const TABLE_CTX = new Set(["FROM", "JOIN", "UPDATE", "INTO", "TABLE", "REFERENCES"]);
  const COLUMN_CTX = new Set(["SELECT", "WHERE", "ON", "AND", "OR", "BY", "HAVING", "SET", "WHEN", "THEN", "ELSE",
    "NOT", "IN", "BETWEEN", "LIKE", "DISTINCT", "CASE", "EXISTS", "RETURN"]);

  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  class SqlEditor {
    constructor(host, opts = {}) {
      this.host = host;
      this.onRun = opts.onRun || (() => {});
      this.onCheck = opts.onCheck || (() => {});
      this.onChange = opts.onChange || (() => {});
      this.tables = [];          // [{ad, kolonlar:[{ad,tip}]}]
      this.tableNames = new Set();
      this.items = [];
      this.sel = 0;
      this.open = false;
      this.ghost = "";
      this.build();
    }

    build() {
      this.host.innerHTML = `
        <div class="ed-gutter" aria-hidden="true"></div>
        <div class="ed-area">
          <pre aria-hidden="true"></pre>
          <textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"
            aria-label="SQL editörü" placeholder="SQL sorgunu buraya yaz… (s yaz, Tab'a bas → SELECT)"></textarea>
        </div>
        <div class="ac" hidden></div>`;
      this.gutter = this.host.querySelector(".ed-gutter");
      this.area = this.host.querySelector(".ed-area");
      this.pre = this.host.querySelector("pre");
      this.ta = this.host.querySelector("textarea");
      this.ac = this.host.querySelector(".ac");
      this.measure();

      this.ta.addEventListener("input", e => {
        if (this.ta.value.includes("\t")) this.replaceAll(this.ta.value.replace(/\t/g, "    "));
        this.render();
        this.onChange(this.ta.value);
        const typing = e.inputType && (e.inputType.startsWith("insert") || e.inputType === "deleteContentBackward");
        if (typing) this.suggest(false); else this.close();
      });
      this.ta.addEventListener("keydown", e => this.keydown(e));
      this.ta.addEventListener("scroll", () => this.syncScroll());
      this.ta.addEventListener("click", () => { this.close(); this.render(); });
      this.ta.addEventListener("blur", () => setTimeout(() => { this.close(); this.render(); }, 150));
      this.ac.addEventListener("mousedown", e => {
        const it = e.target.closest(".ac-item");
        if (!it) return;
        e.preventDefault();
        this.sel = +it.dataset.i;
        this.accept();
      });
      new ResizeObserver(() => this.syncScroll()).observe(this.area);
      this.render();
    }

    measure() {
      const span = document.createElement("span");
      span.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:14px/22px var(--mono)";
      span.textContent = "M".repeat(100);
      this.area.appendChild(span);
      this.charW = span.getBoundingClientRect().width / 100 || 8.4;
      span.remove();
      this.lineH = 22;
      this.pad = { top: 12, left: 14 };
    }

    setSchema(tables) {
      this.tables = tables || [];
      this.tableNames = new Set(this.tables.map(t => t.ad.toUpperCase()));
      this.render();
    }

    get value() { return this.ta.value; }
    set value(v) { this.ta.value = v || ""; this.close(); this.render(); }
    focus() { this.ta.focus(); }
    setPlaceholder(p) { this.ta.placeholder = p; }

    replaceAll(v) {
      const pos = this.ta.selectionStart;
      this.ta.value = v;
      this.ta.selectionStart = this.ta.selectionEnd = Math.min(pos, v.length);
    }

    /* metni imleç konumuna ekle (geri al yığınını korur) */
    insert(text, from, to, caretOffset) {
      this.ta.focus();
      this.ta.setSelectionRange(from, to);
      let ok = false;
      try { ok = document.execCommand("insertText", false, text); } catch (_) { ok = false; }
      if (!ok) this.ta.setRangeText(text, from, to, "end");
      const caret = from + (caretOffset == null ? text.length : caretOffset);
      this.ta.setSelectionRange(caret, caret);
      this.render();
      this.onChange(this.ta.value);
    }

    keydown(e) {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "Enter") {
        e.preventDefault();
        this.close();
        (e.shiftKey ? this.onCheck : this.onRun)();
        return;
      }
      if (e.ctrlKey && (e.key === " " || e.code === "Space")) {
        e.preventDefault();
        this.suggest(true);
        return;
      }
      if (this.open) {
        if (e.key === "ArrowDown") { e.preventDefault(); this.move(1); return; }
        if (e.key === "ArrowUp") { e.preventDefault(); this.move(-1); return; }
        if (e.key === "Tab") { e.preventDefault(); this.accept(); return; }
        if (e.key === "Escape") { e.preventDefault(); this.close(); this.render(); return; }
        if (e.key === "Enter" || e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") {
          this.close();
        }
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const s = this.ta.selectionStart, en = this.ta.selectionEnd;
        if (e.shiftKey) {
          const ls = this.ta.value.lastIndexOf("\n", s - 1) + 1;
          const lead = this.ta.value.slice(ls, ls + 4).match(/^ {1,4}/);
          if (lead) this.insert("", ls, ls + lead[0].length, 0);
        } else {
          this.insert("    ", s, en);
        }
        return;
      }
      if (e.key === "Enter" && !mod) {
        // yeni satırda girintiyi koru
        e.preventDefault();
        const s = this.ta.selectionStart;
        const ls = this.ta.value.lastIndexOf("\n", s - 1) + 1;
        const indent = (this.ta.value.slice(ls, s).match(/^ */) || [""])[0];
        this.insert("\n" + indent, s, this.ta.selectionEnd);
        return;
      }
      if (e.key === "(" ) {
        // seçili metni parantez içine al
        const s = this.ta.selectionStart, en = this.ta.selectionEnd;
        if (en > s) { e.preventDefault(); this.insert("(" + this.ta.value.slice(s, en) + ")", s, en); }
      }
    }

    /* ---------------------------------------------- otomatik tamamlama */
    wordAt() {
      const pos = this.ta.selectionStart;
      const before = this.ta.value.slice(0, pos);
      const m = before.match(/([A-Za-z_][A-Za-z0-9_]*)?\.?([A-Za-z_çğıöşüÇĞİÖŞÜ][A-Za-z0-9_çğıöşüÇĞİÖŞÜ]*)?$/);
      let qual = null, word = "", start = pos;
      const dot = before.match(/([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z0-9_]*)$/);
      if (dot) { qual = dot[1]; word = dot[2]; start = pos - word.length; }
      else if (m && m[2]) { word = m[2]; start = pos - word.length; }
      else if (m && m[1] && !m[2]) { word = m[1]; start = pos - word.length; }
      return { qual, word, start, end: pos, before: this.ta.value.slice(0, start) };
    }

    inString(before) {
      const clean = before.replace(/--[^\n]*/g, "");
      return (clean.match(/'/g) || []).length % 2 === 1 || /--[^\n]*$/.test(before);
    }

    aliases() {
      const map = {};
      const text = this.ta.value;
      for (const t of this.tables) {
        map[t.ad.toUpperCase()] = t;
        const re = new RegExp("\\b" + t.ad + "\\b\\s+(?:AS\\s+)?([A-Za-z_][A-Za-z0-9_]*)", "gi");
        let m;
        while ((m = re.exec(text))) {
          const a = m[1].toUpperCase();
          if (!KW_WORDS.has(a) && !this.tableNames.has(a)) map[a] = t;
        }
      }
      return map;
    }

    tablesInQuery() {
      const up = this.ta.value.toUpperCase();
      return this.tables.filter(t => new RegExp("\\b" + t.ad.toUpperCase() + "\\b").test(up));
    }

    context(before) {
      const clean = before.replace(/--[^\n]*/g, " ").replace(/'[^']*'/g, "''");
      const toks = clean.match(/[A-Za-z_][A-Za-z0-9_]*|[(),.=<>*+\-/;]/g) || [];
      if (!toks.length || toks[toks.length - 1] === ";") return { kind: "start" };
      const last = toks[toks.length - 1];
      const lastUp = last.toUpperCase();
      let k = toks.length - 1;
      while (k >= 0 && !(TABLE_CTX.has(toks[k].toUpperCase()) || COLUMN_CTX.has(toks[k].toUpperCase()))) k--;
      const ctx = k >= 0 ? toks[k].toUpperCase() : null;
      const after = k >= 0 ? toks.slice(k + 1) : toks;
      const prevKwJoin = /JOIN$/.test(ctx || "") || ctx === "JOIN";
      if (ctx && TABLE_CTX.has(ctx)) {
        if (!after.length || last === ",") return { kind: "table" };
        return { kind: "after-table", join: prevKwJoin, ctx };
      }
      if (["(", ",", "=", "<", ">", "+", "-", "*", "/"].includes(last) || COLUMN_CTX.has(lastUp)) {
        if (last === "(" && /^(SELECT)$/i.test(toks[toks.length - 2] || "")) return { kind: "column" };
        return { kind: "column", ctx };
      }
      // tamamlanmış bir ifadeden sonra genelde anahtar kelime gelir (FROM, AS, AND, ...)
      return { kind: "after-expr", ctx };
    }

    candidates(info, force) {
      const { qual, word, before } = info;
      const up = word.toUpperCase();
      const out = [];
      const push = (label, kind, detail, rank, insert, caretBack) => {
        if (up && !label.toUpperCase().startsWith(up)) return;
        out.push({ label, kind, detail, rank, insert: insert || label, caretBack: caretBack || 0 });
      };
      if (qual) {
        const t = this.aliases()[qual.toUpperCase()];
        if (!t) {
          // takma ad henüz FROM'da yazılmadı → tüm tablolardaki kolonları öner
          const seen = new Set();
          this.tables.forEach((tb, ti) => tb.kolonlar.forEach((c, ci) => {
            if (seen.has(c.ad.toUpperCase())) return;
            seen.add(c.ad.toUpperCase());
            // takma adın harfiyle başlayan tablo (D. → DEPARTMENT) öne çıksın
            const onde = tb.ad.toUpperCase().startsWith(qual.toUpperCase()) ? 0 : 1000;
            push(c.ad, "kolon", tb.ad, onde + ti * 50 + ci);
          }));
          return out.filter(o => o.label.toUpperCase() !== up).sort((a, b) => a.rank - b.rank).slice(0, 9);
        }
        t.kolonlar.forEach((c, i) => push(c.ad, "kolon", t.ad + (c.pk ? " · PK" : ""), i));
        return out.filter(o => !(o.label.toUpperCase() === up && out.length === 1)).sort((a, b) => a.rank - b.rank);
      }
      const ctx = this.context(before);
      const inQuery = new Set(this.tablesInQuery().map(t => t.ad));
      const order = {
        start: { kw: 0, fn: 3, tbl: 4, col: 5 },
        table: { tbl: 0, kw: 2, fn: 4, col: 5 },
        "after-table": { kw: 0, tbl: 3, fn: 4, col: 5 },
        column: { col: 0, fn: 1, kw: 2, tbl: 3 },
        "after-expr": { kw: 0, col: 2, fn: 3, tbl: 4 },
      }[ctx.kind];
      KEYWORDS.forEach((k, i) => {
        let r = order.kw * 1000 + i;
        if (ctx.kind === "after-table" && ctx.join && k === "ON") r = -1;
        if (ctx.kind === "start" && k === "SELECT") r = -1;
        push(k, "anahtar", "", r, k + " ");
      });
      FUNCTIONS.forEach((f, i) => push(f + "()", "fonksiyon", "", order.fn * 1000 + i, f + "()", 1));
      if (/CREATE\s+TABLE/i.test(before)) TYPES.forEach((t, i) => push(t, "tip", "", 1500 + i, t + " "));
      this.tables.forEach((t, i) => push(t.ad, "tablo", t.kolonlar.length + " kolon", order.tbl * 1000 + i, t.ad + " "));
      const seen = new Set();
      this.tables.forEach((t, ti) => t.kolonlar.forEach((c, ci) => {
        const key = c.ad.toUpperCase();
        const boost = inQuery.has(t.ad) ? 0 : 500;
        if (seen.has(key)) return;
        seen.add(key);
        const owners = this.tables.filter(x => x.kolonlar.some(y => y.ad.toUpperCase() === key)).map(x => x.ad);
        push(c.ad, "kolon", owners.slice(0, 2).join(", ") + (owners.length > 2 ? "…" : ""), order.col * 1000 + boost + ti * 20 + ci);
      }));
      if (!force && !up) return [];
      // tam yazılmış tek kelimeyi önerme
      const filtered = out.filter(o => o.label.toUpperCase() !== up || o.insert.trim().toUpperCase() !== up);
      if (!force && filtered.length === 0) return [];
      return filtered.sort((a, b) => a.rank - b.rank).slice(0, 9);
    }

    suggest(force) {
      const info = this.wordAt();
      if (this.inString(info.before) && !force) { this.close(); this.render(); return; }
      if (!force && !info.word && !info.qual) { this.close(); this.render(); return; }
      if (!force && info.word && /^\d/.test(info.word)) { this.close(); this.render(); return; }
      const items = this.candidates(info, force);
      if (!items.length) { this.close(); this.render(); return; }
      this.items = items;
      this.info = info;
      this.sel = 0;
      this.open = true;
      this.drawPopup();
      this.render();
    }

    move(d) {
      this.sel = (this.sel + d + this.items.length) % this.items.length;
      this.drawPopup();
      this.render();
    }

    accept() {
      const it = this.items[this.sel];
      if (!it) return;
      const info = this.wordAt();
      let text = it.insert;
      // sonraki karakter zaten boşluk ise çift boşluk ekleme
      const nextCh = this.ta.value.charAt(info.end);
      if (text.endsWith(" ") && (nextCh === " " || nextCh === "\n" && false)) text = text.slice(0, -1);
      this.close();
      this.insert(text, info.start, info.end, text.length - it.caretBack);
    }

    close() {
      this.open = false;
      this.ac.hidden = true;
    }

    caretXY(pos) {
      const before = this.ta.value.slice(0, pos);
      const line = (before.match(/\n/g) || []).length;
      const col = pos - (before.lastIndexOf("\n") + 1);
      return {
        x: this.gutter.offsetWidth + this.pad.left + col * this.charW - this.ta.scrollLeft,
        y: this.pad.top + (line + 1) * this.lineH - this.ta.scrollTop,
      };
    }

    drawPopup() {
      const up = (this.info.word || "").length;
      this.ac.innerHTML = this.items.map((it, i) => {
        const lbl = `<b>${esc(it.label.slice(0, up))}</b>${esc(it.label.slice(up))}`;
        return `<div class="ac-item${i === this.sel ? " sel" : ""}" data-i="${i}">
          <span class="k">${it.kind}</span><span class="lbl">${lbl}</span><span class="d">${esc(it.detail || "")}</span></div>`;
      }).join("") + `<div class="ac-foot">Tab: tamamla · ↑↓: seç · Esc: kapat</div>`;
      const { x, y } = this.caretXY(this.info.start);
      this.ac.hidden = false;
      const maxX = this.host.clientWidth - this.ac.offsetWidth - 6;
      this.ac.style.left = Math.max(4, Math.min(x - 8, maxX)) + "px";
      const below = y + 4;
      const h = this.ac.offsetHeight;
      this.ac.style.top = (below + h > this.host.clientHeight + 120 && y - this.lineH - h > 0 ? y - this.lineH - h - 4 : below) + "px";
    }

    /* ---------------------------------------------- renklendirme */
    highlight(src) {
      const re = /(--[^\n]*)|('(?:[^']|'')*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|([A-Za-z_][A-Za-z0-9_]*)/g;
      let out = "", last = 0, m;
      while ((m = re.exec(src))) {
        out += esc(src.slice(last, m.index));
        const t = esc(m[0]);
        if (m[1]) out += `<span class="tk-com">${t}</span>`;
        else if (m[2]) out += `<span class="tk-str">${t}</span>`;
        else if (m[3]) out += `<span class="tk-num">${t}</span>`;
        else if (m[4]) {
          const U = m[4].toUpperCase();
          out += FUNCTIONS.includes(U) || !KW_WORDS.has(U) ? `<span class="tk-fn">${t}</span>` : `<span class="tk-kw">${t}</span>`;
        } else {
          const U = m[5].toUpperCase();
          if (KW_WORDS.has(U)) out += `<span class="tk-kw">${t}</span>`;
          else if (this.tableNames.has(U)) out += `<span class="tk-tbl">${t}</span>`;
          else out += t;
        }
        last = m.index + m[0].length;
      }
      return out + esc(src.slice(last));
    }

    render() {
      const v = this.ta.value;
      let html;
      const pos = this.ta.selectionStart;
      let ghost = "";
      if (this.open && this.items[this.sel] && document.activeElement === this.ta && pos === this.ta.selectionEnd) {
        const it = this.items[this.sel];
        const typed = (this.info.word || "");
        const rest = v.slice(pos);
        if (it.label.toUpperCase().startsWith(typed.toUpperCase()) && /^[ \t]*(\n|$)/.test(rest)) {
          ghost = it.label.slice(typed.length);
        }
      }
      if (ghost) html = this.highlight(v.slice(0, pos)) + `<span class="tk-ghost">${esc(ghost)}</span>` + this.highlight(v.slice(pos));
      else html = this.highlight(v);
      this.pre.innerHTML = html + "\n\n";
      const lines = (v.match(/\n/g) || []).length + 1;
      if (this._lines !== lines) {
        this._lines = lines;
        this.gutter.innerHTML = Array.from({ length: lines }, (_, i) => i + 1).join("<br>");
      }
      this.syncScroll();
    }

    syncScroll() {
      this.pre.scrollTop = this.ta.scrollTop;
      this.pre.scrollLeft = this.ta.scrollLeft;
      this.gutter.scrollTop = this.ta.scrollTop;
      this.gutter.style.height = this.area.offsetHeight + "px";
    }
  }

  window.SqlEditor = SqlEditor;
})();
