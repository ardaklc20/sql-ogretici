#!/usr/bin/env python3
"""SQL Öğretici — yerel SQL oyunu sunucusu (PostgreSQL tabanlı).

Proje klasöründeki .pgdata içinde kendi PostgreSQL kümesini kurar ve başlatır;
şifre, sudo ya da internet gerekmez. Bilgisayarda PostgreSQL kurulu olmalı.
Çalıştır:  python3 server.py          → http://localhost:8765
"""
import argparse
import atexit
import glob
import hashlib
import json
import os
import re
import shutil
import sqlite3  # yalnızca ifade bölme (complete_statement) için
import subprocess
import threading
import webbrowser
from contextlib import contextmanager
from decimal import Decimal
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
QUESTIONS_FILE = ROOT / "sorular.json"
PGDATA = ROOT / ".pgdata"
PG_PORT = 54329
DB_NAME = "sql_ogretici"
OGRENCI = "ogrenci"          # kullanıcı sorgularını çalıştıran, süper yetkisi olmayan rol
YUKLEYICI_SURUM = "3"        # yükleme mantığı değişirse şemalar baştan kurulsun
MAX_ROWS_SHOWN = 300
MAX_ROWS_COMPARE = 20000
TIME_LIMIT = 3.0

SCHEMAS = {
    "company": {"ad": "COMPANY", "dosya": "veri/company.sql", "gorsel": [
        {"src": "img/company_sema.png", "ad": "Şema + yabancı anahtarlar (Fig. 5.7)"},
        {"src": "img/company_sema_5_5.png", "ad": "Şema diyagramı (Fig. 5.5)"},
        {"src": "img/company_er.png", "ad": "ER diyagramı"}]},
    "airline": {"ad": "AIRLINE", "dosya": "veri/airline.sql", "gorsel": [
        {"src": "img/airline_tam.png", "ad": "AIRLINE şeması (Fig. 5.8)"}]},
    "university": {"ad": "UNIVERSITY", "dosya": "veri/university.sql", "gorsel": [
        {"src": "img/university_sema.png", "ad": "Şema"},
        {"src": "img/university_veri.png", "ad": "Örnek veri (Fig. 1.2)"}]},
    "library": {"ad": "LIBRARY", "dosya": "veri/library.sql", "gorsel": [
        {"src": "img/library_sema.png", "ad": "LIBRARY şeması (Fig. 8.14)"}]},
    "uni2": {"ad": "UNIVERSITY (Silberschatz)", "dosya": "veri/uni_silberschatz.sql", "gorsel": []},
    "teori": {"ad": "TEORİ", "dosya": None, "gorsel": []},
}


class SqlHatasi(Exception):
    pass


# ------------------------------------------------------- PostgreSQL kurulumu
def find_pg_bin():
    adaylar = []
    w = shutil.which("pg_ctl")
    if w:
        adaylar.append(Path(w).resolve().parent)
    for pat in ("/Library/PostgreSQL/*/bin", "/opt/homebrew/opt/postgresql@*/bin", "/opt/homebrew/opt/postgresql/bin",
                "/usr/local/opt/postgresql@*/bin", "/Applications/Postgres.app/Contents/Versions/*/bin",
                "/usr/lib/postgresql/*/bin"):
        adaylar += sorted((Path(p) for p in glob.glob(pat)), key=lambda p: [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", str(p))], reverse=True)
    for d in adaylar:
        if (d / "pg_ctl").exists() and (d / "initdb").exists():
            return d
    raise SystemExit("PostgreSQL bulunamadı. Kur:  brew install postgresql@17   (ya da postgresql.org'dan indir)")


PG_BIN = find_pg_bin()
# psycopg'nin saf Python sürümü libpq'yu bu klasörde bulsun
_lib = str(PG_BIN.parent / "lib")
os.environ["DYLD_FALLBACK_LIBRARY_PATH"] = _lib + (":" + os.environ["DYLD_FALLBACK_LIBRARY_PATH"] if os.environ.get("DYLD_FALLBACK_LIBRARY_PATH") else "")
os.environ.setdefault("LD_LIBRARY_PATH", _lib)
try:
    import psycopg
    from psycopg import errors as pg_errors
except ImportError as e:  # pragma: no cover
    raise SystemExit(f"psycopg yüklenemedi ({e}). Kur:  python3 -m pip install 'psycopg[binary]'")


def _pg(*args, **kw):
    return subprocess.run([str(PG_BIN / args[0]), *args[1:]], capture_output=True, text=True, **kw)


_biz_baslattik = False


def ensure_cluster():
    """Proje içindeki .pgdata kümesini (yoksa) kurar ve (kapalıysa) başlatır."""
    global _biz_baslattik
    if not (PGDATA / "PG_VERSION").exists():
        print("PostgreSQL kümesi ilk kez kuruluyor (.pgdata)…")
        r = _pg("initdb", "-D", str(PGDATA), "-U", "postgres", "--auth=trust", "--encoding=UTF8", "--locale=C")
        if r.returncode:
            raise SystemExit("initdb başarısız:\n" + r.stderr)
        with open(PGDATA / "postgresql.conf", "a") as f:
            f.write(f"\n# SQL Öğretici\nlisten_addresses = ''\nunix_socket_directories = '.'\nport = {PG_PORT}\n")
    if _pg("pg_ctl", "-D", str(PGDATA), "status").returncode != 0:
        r = _pg("pg_ctl", "-D", str(PGDATA), "-l", str(PGDATA / "sunucu.log"), "-w", "start")
        if r.returncode:
            raise SystemExit("PostgreSQL başlatılamadı:\n" + r.stdout + r.stderr + f"\nAyrıntı: {PGDATA / 'sunucu.log'}")
        _biz_baslattik = True


def stop_cluster():
    if _biz_baslattik:
        _pg("pg_ctl", "-D", str(PGDATA), "-m", "fast", "stop")


def connect(user=OGRENCI, dbname=DB_NAME, autocommit=False):
    return psycopg.connect(host=str(PGDATA), port=PG_PORT, user=user, dbname=dbname, autocommit=autocommit)


UYUM_SQL = r"""
CREATE SCHEMA IF NOT EXISTS uyum;
CREATE OR REPLACE FUNCTION uyum.year(date) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(year FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.year(timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(year FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.month(date) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(month FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.month(timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(month FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.day(date) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(day FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.day(timestamp) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT extract(day FROM $1)::int$$;
CREATE OR REPLACE FUNCTION uyum.datediff(date, date) RETURNS int LANGUAGE sql IMMUTABLE AS $$SELECT $1 - $2$$;
CREATE OR REPLACE FUNCTION uyum.getdate() RETURNS date LANGUAGE sql STABLE AS $$SELECT current_date$$;
CREATE OR REPLACE FUNCTION uyum.ifnull(anyelement, anyelement) RETURNS anyelement LANGUAGE sql IMMUTABLE AS $$SELECT coalesce($1, $2)$$;
CREATE OR REPLACE FUNCTION uyum.nvl(anyelement, anyelement) RETURNS anyelement LANGUAGE sql IMMUTABLE AS $$SELECT coalesce($1, $2)$$;
GRANT USAGE ON SCHEMA uyum TO PUBLIC;
"""

FK_RE = re.compile(
    r",\s*FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+(\w+)\s*\(([^)]*)\)"
    r"((?:\s+ON\s+(?:DELETE|UPDATE)\s+(?:CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION))*)", re.I)


def hazirla_seed(text):
    """Tabloları FK'sız kurar, verileri ekler, FK'ları sona ALTER TABLE olarak taşır.
    (Company'de EMPLOYEE ↔ DEPARTMENT birbirine bağlı; Postgres sırayı umursar.)"""
    creates, digerleri, alters = [], [], []
    for st in split_statements(text):
        st = _strip_comments(st).strip()
        m = re.match(r"CREATE\s+TABLE\s+(\w+)", st, re.I)
        if not m:
            digerleri.append(st)
            continue
        tablo = m.group(1)
        for fk in FK_RE.finditer(st):
            alters.append(f"ALTER TABLE {tablo} ADD FOREIGN KEY ({fk.group(1)}) REFERENCES {fk.group(2)} ({fk.group(3)}){fk.group(4)};")
        creates.append(FK_RE.sub("", st))
    return "\n".join(creates + digerleri + alters)


def seed_text(schema):
    return (ROOT / SCHEMAS[schema]["dosya"]).read_text(encoding="utf-8")


def ensure_database():
    with connect(user="postgres", dbname="postgres", autocommit=True) as c:
        if not c.execute("SELECT 1 FROM pg_roles WHERE rolname=%s", (OGRENCI,)).fetchone():
            c.execute(f"CREATE ROLE {OGRENCI} LOGIN")
        if not c.execute("SELECT 1 FROM pg_database WHERE datname=%s", (DB_NAME,)).fetchone():
            c.execute(f"CREATE DATABASE {DB_NAME}")
    with connect(user="postgres", autocommit=True) as c:
        c.execute(UYUM_SQL)
        c.execute("CREATE TABLE IF NOT EXISTS public._yukleme (sema text PRIMARY KEY, ozet text)")
        c.execute("REVOKE ALL ON public._yukleme FROM PUBLIC")
        for name, info in SCHEMAS.items():
            if not info["dosya"]:
                continue
            text = seed_text(name)
            ozet = hashlib.sha256((YUKLEYICI_SURUM + text).encode()).hexdigest()
            row = c.execute("SELECT ozet FROM public._yukleme WHERE sema=%s", (name,)).fetchone()
            if row and row[0] == ozet:
                continue
            print(f"  {info['ad']} verisi yükleniyor…")
            with c.transaction():
                c.execute(f"DROP SCHEMA IF EXISTS {name} CASCADE")
                c.execute(f"CREATE SCHEMA {name} AUTHORIZATION {OGRENCI}")
                c.execute(f"SET LOCAL ROLE {OGRENCI}")
                c.execute(f"SET LOCAL search_path TO {name}")
                c.execute(hazirla_seed(text))
                c.execute("RESET ROLE")
                c.execute("INSERT INTO public._yukleme VALUES (%s, %s) ON CONFLICT (sema) DO UPDATE SET ozet = EXCLUDED.ozet", (name, ozet))


def baslat_veritabani():
    ensure_cluster()
    ensure_database()


@contextmanager
def oturum(schema):
    """Kullanıcı sorgusu için tek kullanımlık işlem: sonunda her şey ROLLBACK edilir,
    böylece UPDATE/DELETE/CREATE TABLE kalıcı olmaz ve her deneme temiz veriyle başlar."""
    if schema not in SCHEMAS or not SCHEMAS[schema]["dosya"]:
        raise SqlHatasi("Bu sorunun bir veritabanı yok.")
    conn = connect()
    try:
        conn.execute(f"SET LOCAL search_path TO {schema}, uyum")
        conn.execute(f"SET LOCAL statement_timeout = {int(TIME_LIMIT * 1000)}")
        yield conn
    finally:
        try:
            conn.rollback()
        finally:
            conn.close()


# ---------------------------------------------------- dil uyum katmanı
def adapt(sql):
    """PDF'teki Oracle / MySQL / SQL Server sözdizimini PostgreSQL'e uyarlar.
    (FETCH FIRST, EXTRACT, || zaten Postgres'te var; YEAR(), DATEDIFF(), GETDATE(),
    IFNULL(), NVL() 'uyum' şemasında fonksiyon olarak tanımlı.)"""
    s = re.sub(r"\bSYSDATE\b(?!\s*\()", "CURRENT_DATE", sql, flags=re.I)
    s = re.sub(r"\bCURRENT_DATE\s*\(\s*\)", "CURRENT_DATE", s, flags=re.I)
    m = re.match(r"^\s*SELECT\s+TOP\s+(\d+)\s+", s, flags=re.I)  # SQL Server: SELECT TOP n
    if m:
        s = "SELECT " + s[m.end():].rstrip().rstrip(";") + f" LIMIT {m.group(1)};"
    return s


def split_statements(sql):
    stmts, buf = [], ""
    for ch in sql:
        buf += ch
        if ch == ";" and sqlite3.complete_statement(buf):
            if _has_code(buf):
                stmts.append(buf)
            buf = ""
    if _has_code(buf):
        stmts.append(buf)
    return stmts


def _strip_comments(s):
    s = re.sub(r"--[^\n]*", "", s)
    return re.sub(r"/\*.*?\*/", "", s, flags=re.S)


def _has_code(s):
    return bool(_strip_comments(s).strip().strip(";").strip())


IZINLI = {"SELECT", "WITH", "INSERT", "UPDATE", "DELETE", "CREATE", "DROP", "ALTER", "VALUES", "TABLE", "EXPLAIN", "TRUNCATE", "("}


def izin_kontrol(st):
    m = re.match(r"\s*(\(|[A-Za-z]+)", _strip_comments(st))
    kelime = m.group(1).upper() if m else ""
    if kelime not in IZINLI:
        raise SqlHatasi(f"{kelime or 'Bu'} komutu bu oyunda kapalı. SELECT, INSERT, UPDATE, DELETE, CREATE, DROP ve ALTER "
                        "çalıştırabilirsin; her deneme zaten otomatik geri alınır (COMMIT/BEGIN/SET gerekmez).")


HATA_CEVIRI = [
    (r'relation "(.+?)" does not exist', "Böyle bir tablo yok: {0}. Tablo adını şemadan kontrol et."),
    (r'missing FROM-clause entry for table "(.+?)"', "{0} takma adı (alias) FROM'da tanımlı değil. FROM/JOIN'de \"TABLO {0}\" diye yazdın mı?"),
    (r'column "(.+?)" does not exist', "Böyle bir kolon yok: {0}. Kolon adını ya da tablo takma adını kontrol et. (Tek tırnak 'metin', çift tırnak \"kolon\" demektir.)"),
    (r'column reference "(.+?)" is ambiguous', "Kolon adı belirsiz: {0} birden fazla tabloda var. Başına tablo/alias yaz (ör. E.{0})."),
    (r'column "(.+?)" must appear in the GROUP BY clause or be used in an aggregate function',
     "{0} kolonu SELECT'te ama GROUP BY'da yok. Ya GROUP BY'a ekle ya da COUNT/SUM/MAX gibi bir toplama fonksiyonuna sok."),
    (r"aggregate functions are not allowed in WHERE", "Toplama fonksiyonu (COUNT/SUM/AVG...) WHERE'de kullanılamaz. Grup koşulu için HAVING kullan."),
    (r"aggregate functions are not allowed in GROUP BY", "GROUP BY içinde toplama fonksiyonu kullanılamaz."),
    (r"aggregate function calls cannot be nested", "Toplama fonksiyonları iç içe yazılamaz (ör. MAX(COUNT(*))). Alt sorgu kullan."),
    (r"syntax error at end of input", "Sorgu yarım kalmış: eksik parantez, ifade ya da kelime olabilir."),
    (r'syntax error at or near "(.+?)"', '"{0}" civarında yazım hatası var.'),
    (r"unterminated quoted string", "Kapanmamış tırnak var: metinleri 'tek tırnak' ile aç ve kapat."),
    (r"function (.+?) does not exist", "Böyle bir fonksiyon yok ya da argüman tipleri uymuyor: {0}."),
    (r"operator does not exist: (.+)", "Tipler uyuşmuyor: {0}. Sayıyı metinle (ya da tarihi sayıyla) karşılaştırıyor olabilirsin."),
    (r'invalid input syntax for type (\w+): "(.*?)"', '"{1}" değeri {0} tipine çevrilemiyor. Tırnakları ve kolon tipini kontrol et.'),
    (r"subquery has too many columns", "Alt sorgu birden fazla kolon döndürüyor ama burada 1 kolon bekleniyor."),
    (r"more than one row returned by a subquery used as an expression",
     "Alt sorgu birden fazla satır döndürdü ama = ile karşılaştırılıyor. IN, ANY ya da ALL kullanmayı dene."),
    (r"each (UNION|INTERSECT|EXCEPT) query must have the same number of columns", "{0} ile birleştirilen SELECT'lerin kolon sayıları aynı olmalı."),
    (r"(UNION|INTERSECT|EXCEPT) types (.+?) and (.+?) cannot be matched", "{0}: aynı sıradaki kolonların tipleri uyuşmuyor ({1} / {2})."),
    (r'duplicate key value violates unique constraint "(.+?)"', "Aynı anahtarla kayıt zaten var (PRIMARY KEY/UNIQUE ihlali): {0}"),
    (r'null value in column "(.+?)"', "NOT NULL kolona boş değer verildi: {0}"),
    (r'violates foreign key constraint', "Yabancı anahtar (FOREIGN KEY) ihlali: başka tablo bu satıra bağlı ya da bağlanılan satır yok."),
    (r'relation "(.+?)" already exists', "{0} tablosu zaten var."),
    (r"division by zero", "Sıfıra bölme hatası."),
    (r"canceling statement due to (statement timeout|user request)", "Sorgu çok uzun sürdü ({t} sn). Koşulsuz bir JOIN (kartezyen çarpım) olabilir mi?"),
    (r"permission denied", "Bu işleme izin yok."),
    (r"cannot insert multiple commands into a prepared statement", "İfadeleri ; ile ayır."),
]


def translate_error(e):
    msg = getattr(getattr(e, "diag", None), "message_primary", None) or str(e).splitlines()[0]
    for pat, tr in HATA_CEVIRI:
        m = re.search(pat, msg, flags=re.I)
        if m:
            return tr.format(*m.groups(), t=int(TIME_LIMIT)) + f"  (PostgreSQL: {msg})"
    return f"SQL hatası (PostgreSQL): {msg}"


def run_sql(conn, sql, kontrol=True):
    """Tüm ifadeleri çalıştırır; son sonuç kümesini (ya da etkilenen satır sayısını) döner."""
    stmts = split_statements(adapt(sql))
    if not stmts:
        raise SqlHatasi("Çalıştırılacak bir SQL yazmadın.")
    if kontrol:
        for st in stmts:
            izin_kontrol(st)
    # statement_timeout'u set_config ile kapatsalar bile istemci tarafında iptal et
    bekci = threading.Timer(TIME_LIMIT + 1.0, conn.cancel_safe)
    bekci.start()
    result = None
    try:
        with conn.cursor() as cur:
            for st in stmts:
                cur.execute(st)
                if cur.description:
                    cols = [d.name for d in cur.description]
                    rows = cur.fetchmany(MAX_ROWS_COMPARE)
                    result = {"kolonlar": cols, "satirlar": [list(r) for r in rows]}
                else:
                    result = {"kolonlar": [], "satirlar": [], "etkilenen": cur.rowcount}
    except psycopg.Error as e:
        raise SqlHatasi(translate_error(e))
    finally:
        bekci.cancel()
    return result


# ------------------------------------------------------- karşılaştırma
def _norm(v):
    if isinstance(v, bool):
        return float(v)
    if isinstance(v, (int, float, Decimal)):
        return round(float(v), 4)
    if isinstance(v, (bytes, memoryview)):
        return bytes(v).hex()
    if isinstance(v, str):
        s = v.strip()
        # '5' ile 5'i eşit say (CHAR olarak saklanan sayılar için)
        if re.fullmatch(r"-?\d+(\.\d+)?", s):
            return round(float(s), 4)
        return s
    if v is None:
        return None
    return str(v)  # tarih / saat


def _key(v):
    if v is None:
        return (0, 0, "")
    if isinstance(v, float):
        return (1, v, "")
    return (2, 0, str(v))


def _rows(res):
    return [tuple(_norm(v) for v in r) for r in res["satirlar"]]


def _sorted(rows):
    return sorted(rows, key=lambda r: [_key(v) for v in r])


def top_level_order_by(sql):
    s = re.sub(r"--[^\n]*", "", sql)
    s = re.sub(r"'[^']*'", "''", s)
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r"\([^()]*\)", "", s)
    return bool(re.search(r"\border\s+by\b", s, flags=re.I))


def order_keys(sql, kolonlar):
    """Cevabın en dıştaki ORDER BY kolonlarının sonuçtaki indeksleri. Bulunamazsa None."""
    s = re.sub(r"--[^\n]*", "", sql)
    s = re.sub(r"'[^']*'", "''", s)
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r"\([^()]*\)", "", s)
    m = list(re.finditer(r"\border\s+by\b", s, flags=re.I))
    if not m:
        return None
    clause = re.split(r"\b(?:limit|fetch|offset)\b|;", s[m[-1].end():], flags=re.I)[0]
    adlar = [c.lower() for c in kolonlar]
    idx = []
    for item in clause.split(","):
        item = re.sub(r"\b(asc|desc|nulls\s+(first|last))\b", "", item, flags=re.I).strip()
        if re.fullmatch(r"\d+", item):
            i = int(item) - 1
        else:
            w = re.fullmatch(r"(?:\w+\.)?\"?(\w+)\"?", item)
            if not w or w.group(1).lower() not in adlar:
                return None
            i = adlar.index(w.group(1).lower())
        if not 0 <= i < len(kolonlar):
            return None
        idx.append(i)
    return idx or None


def _column_permutation(exp_rows, got_rows, ncols):
    """Kolonlar farklı sırada mı? Eşleme bulunursa got kolon indeksleri listesi döner."""
    def sig(rows, j):
        return sorted((r[j] for r in rows), key=_key)
    exp_sig = [sig(exp_rows, j) for j in range(ncols)]
    got_sig = [sig(got_rows, j) for j in range(ncols)]
    used, mapping = set(), []
    for j in range(ncols):
        cand = [k for k in range(ncols) if k not in used and got_sig[k] == exp_sig[j]]
        if not cand:
            return None
        mapping.append(cand[0])
        used.add(cand[0])
    return mapping


def compare(expected, got, ordered, keys=None):
    if not got["kolonlar"]:
        return False, "Sorgun bir tablo döndürmedi. Bu soru bir SELECT sonucu bekliyor."
    ne, ng = len(expected["kolonlar"]), len(got["kolonlar"])
    exp_rows, got_rows = _rows(expected), _rows(got)
    if ne != ng:
        ipucu = "Fazla kolon seçmiş olabilirsin." if ng > ne else "Eksik kolon var."
        return False, f"Kolon sayısı tutmuyor: beklenen {ne}, seninki {ng}. {ipucu}"
    note = ""
    if _sorted(exp_rows) != _sorted(got_rows):
        mapping = _column_permutation(exp_rows, got_rows, ne) if exp_rows and got_rows and len(exp_rows) == len(got_rows) else None
        if mapping and mapping != list(range(ne)):
            got_rows = [tuple(r[k] for k in mapping) for r in got_rows]
            note = " (Kolonların sırası cevaptakinden farklı ama sonuç aynı.)"
    if ordered:
        if exp_rows == got_rows:
            return True, "Doğru! Satırlar ve sıralama birebir tuttu." + note
        # ORDER BY'da eşit olan satırların kendi arasındaki sırası serbest
        if keys and _sorted(exp_rows) == _sorted(got_rows) and \
                [tuple(r[i] for i in keys) for r in exp_rows] == [tuple(r[i] for i in keys) for r in got_rows]:
            return True, "Doğru! Satırlar ve sıralama tuttu." + note
        if _sorted(exp_rows) == _sorted(got_rows):
            return False, "Satırlar doğru ama SIRALAMA farklı. ORDER BY yönünü (ASC/DESC) ya da kolonunu kontrol et."
    elif _sorted(exp_rows) == _sorted(got_rows):
        return True, "Doğru! Sonuç birebir tuttu." + note
    if set(exp_rows) == set(got_rows):
        if len(got_rows) > len(exp_rows):
            return False, f"Doğru satırlar var ama bazıları TEKRAR ediyor ({len(got_rows)} satır, beklenen {len(exp_rows)}). DISTINCT gerekebilir."
        return False, f"Doğru satırlar var ama tekrar sayıları eksik ({len(got_rows)} satır, beklenen {len(exp_rows)}). Gereksiz DISTINCT olabilir."
    if len(exp_rows) != len(got_rows):
        fazla = len(set(got_rows) - set(exp_rows))
        eksik = len(set(exp_rows) - set(got_rows))
        return False, (f"Satır sayısı tutmuyor: beklenen {len(exp_rows)}, seninki {len(got_rows)}. "
                       f"Fazladan {fazla} farklı satır, eksik {eksik} satır var — WHERE / JOIN / HAVING koşullarını gözden geçir.")
    return False, f"Satır sayısı doğru ({len(exp_rows)}) ama bazı değerler farklı. Seçtiğin kolonları ve hesaplamaları kontrol et."


def target_table(sql):
    m = re.search(r"\b(?:UPDATE|DELETE\s+FROM|INSERT\s+INTO|CREATE\s+TABLE)\s+([A-Za-z_][A-Za-z0-9_]*)", sql, flags=re.I)
    return m.group(1) if m else None


def table_snapshot(conn, table):
    if not re.fullmatch(r"[A-Za-z_]\w*", table or ""):
        raise SqlHatasi("Değiştirilen tablo bulunamadı.")
    try:
        with conn.cursor() as cur:
            cur.execute(f"SELECT * FROM {table} LIMIT 0")
            n = len(cur.description)
            cur.execute(f"SELECT * FROM {table} ORDER BY " + ", ".join(str(i) for i in range(1, n + 1)))
            return {"kolonlar": [d.name for d in cur.description], "satirlar": [list(r) for r in cur.fetchall()]}
    except psycopg.Error as e:
        raise SqlHatasi(translate_error(e))


FK_EYLEM = {"a": "NO ACTION", "r": "RESTRICT", "c": "CASCADE", "n": "SET NULL", "d": "SET DEFAULT"}


def ddl_shape(conn, table):
    rel = conn.execute("SELECT to_regclass(%s)::oid", (table,)).fetchone()[0]
    if rel is None:
        return None
    cols = sorted(r[0].lower() for r in conn.execute(
        "SELECT attname FROM pg_attribute WHERE attrelid=%s AND attnum>0 AND NOT attisdropped", (rel,)))
    pk = sorted(r[0].lower() for r in conn.execute(
        "SELECT a.attname FROM pg_constraint c, unnest(c.conkey) k(n), pg_attribute a "
        "WHERE c.conrelid=%s AND c.contype='p' AND a.attrelid=c.conrelid AND a.attnum=k.n", (rel,)))
    fks = sorted((a.lower(), b.lower(), c.lower(), FK_EYLEM.get(d, d)) for a, b, c, d in conn.execute(
        "SELECT (SELECT attname FROM pg_attribute WHERE attrelid=c.conrelid AND attnum=k.a), cf.relname, "
        "(SELECT attname FROM pg_attribute WHERE attrelid=c.confrelid AND attnum=k.b), c.confdeltype "
        "FROM pg_constraint c JOIN pg_class cf ON cf.oid=c.confrelid, unnest(c.conkey, c.confkey) k(a, b) "
        "WHERE c.conrelid=%s AND c.contype='f'", (rel,)))
    return {"kolonlar": cols, "pk": pk, "fk": fks}


def _ddl_calistir(schema, table, sql):
    with oturum(schema) as conn:
        conn.execute(f"DROP TABLE IF EXISTS {table} CASCADE")
        run_sql(conn, sql)
        return ddl_shape(conn, table)


def check_answer(q, user_sql):
    tur = q["tur"]
    if tur == "teori":
        return {"dogru": None, "mesaj": "Bu soru otomatik kontrol edilemez. Örnek çözümle karşılaştır ve kendini puanla."}

    if tur == "ddl":
        table = target_table(q["cevap"])
        exp = _ddl_calistir(q["sema"], table, q["cevap"])
        got = _ddl_calistir(q["sema"], table, user_sql)
        if got is None:
            return {"dogru": False, "mesaj": f"{table} tablosu oluşmadı. CREATE TABLE {table} ile başlamalısın."}
        sorunlar = []
        if exp["kolonlar"] != got["kolonlar"]:
            eksik = set(exp["kolonlar"]) - set(got["kolonlar"])
            fazla = set(got["kolonlar"]) - set(exp["kolonlar"])
            sorunlar.append("Kolonlar farklı" + (f"; eksik: {', '.join(sorted(eksik))}" if eksik else "") + (f"; fazla: {', '.join(sorted(fazla))}" if fazla else ""))
        if exp["pk"] != got["pk"]:
            sorunlar.append(f"PRIMARY KEY farklı: beklenen ({', '.join(exp['pk'])}), seninki ({', '.join(got['pk']) or 'yok'})")
        if exp["fk"] != got["fk"]:
            sorunlar.append("FOREIGN KEY farklı: beklenen " + "; ".join(f"{a} → {b}({c}) ON DELETE {d}" for a, b, c, d in exp["fk"]))
        if sorunlar:
            return {"dogru": False, "mesaj": " · ".join(sorunlar), "sonuc": None}
        return {"dogru": True, "mesaj": "Doğru! Tablo yapısı, birincil anahtar ve yabancı anahtar beklenenle aynı."}

    if tur == "degisiklik":
        table = target_table(q["cevap"])
        with oturum(q["sema"]) as conn:
            run_sql(conn, q["cevap"])
            exp = table_snapshot(conn, table)
        with oturum(q["sema"]) as conn:
            user_res = run_sql(conn, user_sql)
            got = table_snapshot(conn, table)
        ok, msg = compare(exp, got, ordered=False)
        if ok:
            msg = f"Doğru! {table} tablosunun son hâli beklenenle aynı."
        else:
            msg = f"{table} tablosunun son hâli beklenenden farklı. " + msg.replace("Doğru! ", "")
        return {"dogru": ok, "mesaj": msg, "sonuc": guzel_kolonlar(q["sema"], got), "etkilenen": user_res.get("etkilenen"), "tablo": table}

    exp = beklenen_sonuc(q)
    with oturum(q["sema"]) as conn:
        got = run_sql(conn, user_sql)
    ok, msg = compare(exp, got, ordered=top_level_order_by(q["cevap"]), keys=order_keys(q["cevap"], exp["kolonlar"]))
    return {"dogru": ok, "mesaj": msg, "sonuc": guzel_kolonlar(q["sema"], got)}


_beklenen_cache = {}


def beklenen_sonuc(q):
    key = (q["id"], q["cevap"])
    if key not in _beklenen_cache:
        with oturum(q["sema"]) as conn:
            _beklenen_cache[key] = run_sql(conn, q["cevap"], kontrol=False)
    return _beklenen_cache[key]


# --------------------------------------------------------- şema bilgisi
_schema_cache = {}
_harf_cache = {}


def harf_haritasi(schema):
    """Postgres adları küçük harfe çevirir; ekranda veri dosyasındaki yazımı (Fname, EMPLOYEE) göster."""
    if schema not in _harf_cache:
        harita = {}
        if SCHEMAS.get(schema, {}).get("dosya"):
            for st in split_statements(seed_text(schema)):
                m = re.match(r"\s*CREATE\s+TABLE\s+(\w+)\s*\((.*)\)", _strip_comments(st), re.I | re.S)
                if not m:
                    continue
                harita[m.group(1).lower()] = m.group(1)
                for satir in m.group(2).split("\n"):
                    w = re.match(r"\s*([A-Za-z_]\w*)\s", satir)
                    if w and w.group(1).upper() not in ("PRIMARY", "FOREIGN", "UNIQUE", "CONSTRAINT", "CHECK"):
                        harita.setdefault(w.group(1).lower(), w.group(1))
        _harf_cache[schema] = harita
    return _harf_cache[schema]


def guzel_kolonlar(schema, res):
    if res and res.get("kolonlar"):
        h = harf_haritasi(schema)
        res = dict(res, kolonlar=[h.get(c, c) for c in res["kolonlar"]])
    return res


def _tip(t):
    t = re.sub(r"^character varying", "VARCHAR", t)
    t = re.sub(r"^character", "CHAR", t)
    t = re.sub(r"^numeric", "DECIMAL", t)
    t = re.sub(r" without time zone$", "", t)
    return {"integer": "INT"}.get(t, t).upper()


def schema_info(schema):
    if schema in _schema_cache:
        return _schema_cache[schema]
    if SCHEMAS[schema]["dosya"] is None:
        _schema_cache[schema] = []
        return []
    h = harf_haritasi(schema)
    tables = []
    with oturum(schema) as conn:
        names = [r[0] for r in conn.execute(
            "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace "
            "WHERE n.nspname=%s AND c.relkind='r' ORDER BY c.oid", (schema,))]
        for t in names:
            rel = conn.execute("SELECT to_regclass(%s)::oid", (f"{schema}.{t}",)).fetchone()[0]
            info = conn.execute(
                "SELECT attname, format_type(atttypid, atttypmod) FROM pg_attribute "
                "WHERE attrelid=%s AND attnum>0 AND NOT attisdropped ORDER BY attnum", (rel,)).fetchall()
            pk = {r[0] for r in conn.execute(
                "SELECT a.attname FROM pg_constraint c, unnest(c.conkey) k(n), pg_attribute a "
                "WHERE c.conrelid=%s AND c.contype='p' AND a.attrelid=c.conrelid AND a.attnum=k.n", (rel,))}
            fks = {a: f"{h.get(b, b)}.{h.get(c, c)}" for a, b, c in conn.execute(
                "SELECT (SELECT attname FROM pg_attribute WHERE attrelid=c.conrelid AND attnum=k.a), cf.relname, "
                "(SELECT attname FROM pg_attribute WHERE attrelid=c.confrelid AND attnum=k.b) "
                "FROM pg_constraint c JOIN pg_class cf ON cf.oid=c.confrelid, unnest(c.conkey, c.confkey) k(a, b) "
                "WHERE c.conrelid=%s AND c.contype='f'", (rel,))}
            rows = [list(r) for r in conn.execute(f"SELECT * FROM {schema}.{t}").fetchall()]
            tables.append({
                "ad": h.get(t, t),
                "kolonlar": [{"ad": h.get(c, c), "tip": _tip(tp), "pk": c in pk, "fk": fks.get(c)} for c, tp in info],
                "satir_sayisi": len(rows),
                "satirlar": rows,
            })
    _schema_cache[schema] = tables
    return tables


def used_tables(q):
    names = {t["ad"].lower(): t["ad"] for t in schema_info(q["sema"])}
    found = []
    for word in re.findall(r"[A-Za-z_][A-Za-z0-9_]*", q.get("cevap", "")):
        n = names.get(word.lower())
        if n and n not in found:
            found.append(n)
    return found


def expected_shape(q):
    if q["tur"] in ("teori", "ddl"):
        return None
    try:
        if q["tur"] == "degisiklik":
            table = target_table(q["cevap"])
            with oturum(q["sema"]) as conn:
                res = run_sql(conn, q["cevap"], kontrol=False)
                snap = table_snapshot(conn, table)
            return {"tur": "degisiklik", "tablo": table, "etkilenen": res.get("etkilenen"), "satir_sayisi": len(snap["satirlar"])}
        res = guzel_kolonlar(q["sema"], beklenen_sonuc(q))
        return {"tur": "sorgu", "kolon_sayisi": len(res["kolonlar"]), "kolonlar": res["kolonlar"],
                "satir_sayisi": len(res["satirlar"]), "sirali": top_level_order_by(q["cevap"])}
    except SqlHatasi as e:
        return {"tur": "hata", "mesaj": str(e)}


def public_question(q):
    shape = expected_shape(q)
    out = {k: q.get(k) for k in ("id", "no", "sema", "bolum", "baslik_en", "baslik_tr", "en", "tr", "tur")}
    out["tablolar"] = used_tables(q) if q["tur"] != "teori" else []
    out["beklenen"] = None if shape is None else {k: v for k, v in shape.items() if k != "kolonlar"}
    out["ipucu_sayisi"] = len(build_hints(q, shape))
    return out


SQL_WORDS = ["SELECT", "DISTINCT", "FROM", "JOIN", "LEFT JOIN", "INNER JOIN", "WHERE", "GROUP BY", "HAVING", "ORDER BY",
             "LIMIT", "FETCH FIRST", "UNION", "INTERSECT", "EXCEPT", "NOT EXISTS", "EXISTS", "NOT IN", "IN", "LIKE", "BETWEEN",
             "IS NULL", "IS NOT NULL", "CASE", "COUNT", "SUM", "AVG", "MIN", "MAX", "COALESCE",
             "UPDATE", "DELETE", "INSERT", "CREATE TABLE", "PRIMARY KEY", "FOREIGN KEY", "ON DELETE CASCADE"]


def build_hints(q, shape=None):
    hints = []
    for n in q.get("notlar", []):
        hints.append(n)
    if q["tur"] == "teori":
        hints.append("Önce kavramı tanımla, sonra adım adım hesapla/uygula.")
        return hints
    if shape and shape.get("tur") == "sorgu":
        k = ", ".join(shape["kolonlar"])
        hints.append(f"Beklenen sonuç {shape['satir_sayisi']} satır; kolonlar: {k}")
    up = re.sub(r"\s+", " ", re.sub(r"--[^\n]*", "", q["cevap"])).upper()
    used = [w for w in SQL_WORDS if re.search(r"\b" + w.replace(" ", r"\s+") + r"\b", up)]
    # "LEFT JOIN" varsa düz "JOIN"'i tekrar söyleme
    if "LEFT JOIN" in used or "INNER JOIN" in used:
        used = [w for w in used if w != "JOIN"]
    if "NOT EXISTS" in used:
        used = [w for w in used if w != "EXISTS"]
    if "NOT IN" in used and not re.search(r"(?<!NOT)\s\bIN\b\s*\(", up):
        used = [w for w in used if w != "IN"]
    if used:
        hints.append("Çözümde kullanılan anahtar kelimeler: " + ", ".join(used))
    tabs = used_tables(q)
    if tabs:
        hints.append("Kullanman gereken tablolar: " + ", ".join(tabs))
    lines = [l for l in q["cevap"].splitlines() if l.strip()]
    if len(lines) >= 2:
        hints.append("Çözümün başlangıcı:\n" + "\n".join(lines[: max(1, len(lines) // 2)]) + "\n...")
    return hints


# ------------------------------------------------------------ HTTP katmanı
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(STATIC), **kw)

    def log_message(self, fmt, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False, default=str).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}") if n else {}

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/sorular":
            bank = load_bank()["data"]
            liste = [{k: q.get(k) for k in ("id", "no", "sema", "bolum", "baslik_en", "baslik_tr", "en", "tur")} for q in bank]
            semalar = {k: {"ad": v["ad"], "gorsel": v["gorsel"]} for k, v in SCHEMAS.items()}
            return self._json({"sorular": liste, "semalar": semalar, "motor": "PostgreSQL"})
        if path.startswith("/api/soru/"):
            try:
                q = find_question(path.rsplit("/", 1)[1])
            except KeyError:
                return self._json({"hata": "Soru bulunamadı"}, 404)
            return self._json(public_question(q))
        if path.startswith("/api/sema/"):
            name = path.rsplit("/", 1)[1]
            if name not in SCHEMAS:
                return self._json({"hata": "Şema yok"}, 404)
            return self._json({"ad": SCHEMAS[name]["ad"], "gorsel": SCHEMAS[name]["gorsel"], "tablolar": schema_info(name)})
        return super().do_GET()

    def do_POST(self):
        path = self.path.split("?")[0]
        try:
            data = self._body()
            q = find_question(data.get("id", ""))
        except KeyError:
            return self._json({"hata": "Soru bulunamadı"}, 404)
        except json.JSONDecodeError:
            return self._json({"hata": "Geçersiz istek"}, 400)
        sql = data.get("sql", "")
        try:
            if path == "/api/calistir":
                if q["tur"] == "teori":
                    return self._json({"hata": "Bu teori sorusu; çalıştırılacak tablo yok."})
                with oturum(q["sema"]) as conn:
                    if q["tur"] == "ddl":
                        conn.execute(f'DROP TABLE IF EXISTS {target_table(q["cevap"])} CASCADE')
                    res = run_sql(conn, sql)
                    if q["tur"] == "degisiklik" and not res["kolonlar"]:
                        table = target_table(sql) or target_table(q["cevap"])
                        try:
                            res.update(table_snapshot(conn, table), tablo=table)
                        except SqlHatasi:
                            pass
                res = guzel_kolonlar(q["sema"], res)
                res["toplam"] = len(res["satirlar"])
                res["satirlar"] = res["satirlar"][:MAX_ROWS_SHOWN]
                return self._json(res)
            if path == "/api/kontrol":
                res = check_answer(q, sql)
                if res.get("sonuc"):
                    res["sonuc"]["toplam"] = len(res["sonuc"]["satirlar"])
                    res["sonuc"]["satirlar"] = res["sonuc"]["satirlar"][:MAX_ROWS_SHOWN]
                return self._json(res)
            if path == "/api/ipucu":
                hints = build_hints(q, expected_shape(q))
                n = max(0, min(int(data.get("n", 0)), len(hints) - 1))
                return self._json({"ipucu": hints[n] if hints else "Bu soru için ipucu yok.", "n": n, "toplam": len(hints)})
            if path == "/api/cozum":
                return self._json({"cevap": q["cevap"], "alternatifler": q.get("alternatifler", []), "notlar": q.get("notlar", [])})
        except SqlHatasi as e:
            return self._json({"hata": str(e)})
        except psycopg.OperationalError as e:
            return self._json({"hata": f"PostgreSQL'e bağlanılamadı: {e}"})
        return self._json({"hata": "Bilinmeyen istek"}, 404)


# ---------------------------------------------------------------- soru bankası
_bank_cache = {"mtime": None, "data": None}


def load_bank():
    mtime = QUESTIONS_FILE.stat().st_mtime
    if _bank_cache["mtime"] != mtime:
        data = json.loads(QUESTIONS_FILE.read_text(encoding="utf-8"))
        _bank_cache.update(mtime=mtime, data=data, index={q["id"]: q for q in data})
        _beklenen_cache.clear()
    return _bank_cache


def find_question(qid):
    q = load_bank()["index"].get(qid)
    if q is None:
        raise KeyError(qid)
    return q


def main():
    ap = argparse.ArgumentParser(description="SQL Öğretici yerel sunucusu (PostgreSQL)")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-browser", action="store_true", help="Tarayıcıyı otomatik açma")
    args = ap.parse_args()
    print(f"PostgreSQL: {PG_BIN}")
    baslat_veritabani()
    atexit.register(stop_cluster)
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    url = f"http://localhost:{args.port}"
    print(f"SQL Öğretici çalışıyor → {url}   (durdurmak için Ctrl+C)")
    if not args.no_browser:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nKapatıldı.")


if __name__ == "__main__":
    main()
