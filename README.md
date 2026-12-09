# SQL Öğretici

`SQL_KOPYA_FINAL.pdf` içindeki SQL sorularını localhost'ta oynanan bir oyuna çeviren program.
Sorgular **PostgreSQL**'de çalışır.

Gerekenler:
- Python 3 ve `psycopg`
- Bilgisayarda kurulu bir PostgreSQL (şu an `/Library/PostgreSQL/18` kullanılıyor; Homebrew ya da Postgres.app da bulunur)

İnternet, şifre ya da sudo gerekmez.

## Çalıştırma

```bash
cd ~/Developer/sql-ogretici
python3 server.py
```

Tarayıcıda kendiliğinden http://127.0.0.1:8765 açılır.

Sunucu PostgreSQL'i kendisi yönetir:
- İlk açılışta proje klasöründe `.pgdata` adında ayrı bir küme kurar. Sistemdeki Postgres servisine ve şifresine dokunmaz.
- Küme yalnızca klasör içindeki sokete bağlanır (port 54329), dışarıdan erişilemez.
- Sunucu açılırken küme başlatılır, Ctrl+C ile kapatılır.
- `veri/*.sql` dosyaları değişirse, ilgili şema bir sonraki açılışta yeniden yüklenir.
- Her şeyi sıfırlamak için sunucuyu kapatıp `.pgdata` klasörünü silmek yeter.
- Başka port için: `python3 server.py --port 9000`
- Tarayıcı açılmasın istersen: `python3 server.py --no-browser`

## Ekran

- **Üstte PDF'teki şema fotoğrafı:** Her sorunun üstünde PDF'teki şekil olduğu gibi durur. Fotoğrafa tıklayınca tam boy açılır.
  - Company'nin üç şekli (Fig. 5.7, Fig. 5.5, ER) ve University'nin iki şekli (şema, Fig. 1.2 verisi) sekmelerle değiştirilir.
- **Tablo kartları:** Fotoğrafın altındaki "Tablo kartları ve örnek veri" ile açılır. Soruda kullanılan tablolar gösterilir; PK altı çizili, FK ↗ ile işaretli.
  - "örnek veri" ile tablonun içeriği açılır.
  - "Tüm şemayı göster" şemadaki bütün tabloları gösterir.
- **Soru:** PDF'teki İngilizce metin aynen gösterilir. 🇹🇷 butonu Türkçesini açar ve bu tercih hatırlanır.
- **Editör:**
  - Yazdıkça öneri çıkar: `s` + Tab → `SELECT`.
  - FROM'dan sonra tablo adları önerilir.
  - `E.` yazınca EMPLOYEE kolonları gelir; takma ad henüz yazılmadıysa baş harfi tutan tablonun kolonları öne çıkar.

| Kısayol | İş |
|---|---|
| Tab | Öneriyi kabul et |
| ↑ / ↓ | Öneri seç |
| Esc | Öneriyi kapat |
| Ctrl+Space | Öneriyi zorla aç |
| Cmd/Ctrl+Enter | Çalıştır (sadece sonucu gösterir) |
| Cmd/Ctrl+Shift+Enter | Kontrol et |

## Katalog

Üst çubuktaki **📖 Katalog** ya da editör altındaki **📖 Katalogu gör** butonu, soru ifadelerini SQL'e çeviren kataloğu açar (`static/katalog.json`, 35 kalıp).

- **Okuma sırası:** En üstte soruyu okuma sırası var: SELECT → JOIN → WHERE → GROUP BY → HAVING → ORDER BY.
- **Bu soruya uyanlar:** Açık sorunun İngilizce metnine uyan kalıplar en üstte çerçeveli gösterilir. Örneğin "working on" → WORKS_ON yolu.
- **Kalıp kartı:** Her kalıpta şunlar var:
  - soruda geçen ifadeler,
  - yazılacak SQL şablonu,
  - Company şemasında çalışan bir örnek,
  - sık yapılan hata (⚠️),
  - PDF'te o kalıbın geçtiği sorular. Tıklayınca soru açılır.
- **Arama:** Arama kutusu kalıpları süzer (ör. `each`, `NULL`, `supervisor`).
- **Gruplama tetikleyicisi:** "List" görünce gruplama yapılmaz. Gruplamayı "each / per" tetikler.

Örneklerin hepsi Postgres'te çalıştırılıp doğrulandı.

## Puanlama

- Doğru cevap: sorgu 10, UPDATE/DELETE ve CREATE TABLE 12, teori 5 puan.
- Her ipucu −2, her yanlış deneme −1 (en fazla −4). En az 2 puan kazanılır.
- "Çözümü göster" o soruyu 0 puanla kapatır.
- Her 100 puan 1 seviyedir. Seri, art arda doğru cevap sayısıdır.
- İlerleme tarayıcının localStorage'ında (`sql-ogretici-v1`) tutulur. Sıfırlamak için o anahtarı silmek yeter.

## Kontrol nasıl yapılıyor

Her şema Postgres'te ayrı bir schema'dır (`company`, `airline`, `university`, `library`, `uni2`).

Her deneme şöyle çalışır:
- Kendi işleminde (transaction) çalışır ve sonunda ROLLBACK edilir. UPDATE/DELETE/CREATE TABLE kalıcı olmaz; her deneme temiz veriyle başlar.
- Sorgular süper yetkisi olmayan `ogrenci` rolüyle çalışır.
- COMMIT, BEGIN ve SET kapalıdır.
- Sorgu 3 saniyeden uzun sürerse kesilir.

Senin sorgunun sonucu, PDF'teki cevabın sonucuyla karşılaştırılır:

- **Satırlar:** Sıra önemsizdir. Cevapta ORDER BY varsa sıra da kontrol edilir; ORDER BY'da eşit olan satırlar kendi aralarında serbesttir.
- **Kolonlar:** Adlar ve sıraları serbesttir.
- **Sayılar:** 4 basamağa yuvarlanarak karşılaştırılır.
- **UPDATE/DELETE:** Hedef tablonun son hâline bakılır.
- **CREATE TABLE:** Kolonlar, PK ve FK (ON DELETE dahil) kontrol edilir.
- **Teori soruları:** Otomatik kontrol edilmez; örnek çözümle karşılaştırıp kendin işaretlersin.
- **Oracle/MySQL/SQL Server sözdizimi:**
  - `FETCH FIRST` ve `EXTRACT` Postgres'te zaten var.
  - `TOP n` ve `SYSDATE` sorgu çalışmadan önce Postgres karşılıklarına çevrilir.
  - `YEAR()`, `MONTH()`, `DAY()`, `DATEDIFF`, `GETDATE()`, `IFNULL` ve `NVL` için `uyum` şemasında fonksiyonlar tanımlı.
- **Hatalar:** Postgres hataları Türkçe açıklanır, orijinal mesaj da yanında yazar.
  - Örnek: GROUP BY'da eksik kolon, FROM'da tanımlanmamış takma ad, çift tırnaklı metin.
- **Doğrulama:** PDF'teki 342 cevap ve tüm alternatifleri Postgres'te hatasız çalışıyor ve kendi kontrolünden geçiyor.

İpucu sırası: PDF'teki not → beklenen kolonlar ve satır sayısı → kullanılacak anahtar kelimeler → tablolar → cevabın ilk yarısı.

## Sorular (`sorular.json`)

- **Sayılar:** 342 soru.
  - Şemaya göre: Company 115, Airline 89, University 71, Library 42, Make-up (University²) 5, Teori 20.
  - Türe göre: 317 sorgu, 21 teori, 2 UPDATE/DELETE, 2 CREATE TABLE.
- **Tekrarlar:** PDF'te aynı şema ve aynı İngilizce metinle tekrar eden 23 soru bir kez alındı.
- **Elle eklenen İngilizce:** Make-up ve Normalizasyon/maliyet bölümlerinin İngilizcesi elle yazıldı, çünkü bu bölümler PDF'te Türkçe.
- **PDF yazım hataları:** Düzeltilen her hata, o sorunun notunda yazar.
  - u40-30: `SECTIONWHERE` boşluksuzdu.
  - son-10: eksik `);` eklendi.
  - c30-17: `P.Location` → `P.Plocation`.

## Örnek veri

PDF'te tablo içerikleri yok; yalnızca University (Şekil 1.2) verisi ve kitabın Company verisi var.
Diğer satırlar, soruların anlamlı sonuç vermesi için uyduruldu. Hepsi `veri/` altında:

| Dosya | İçerik |
|---|---|
| `company.sql` | Kitaptaki veri + birkaç ek çalışan, Marketing departmanı, ek bağımlılar |
| `airline.sql` | 12 havalimanı, 13 uçuş, hiç kullanılmayan uçak, fazla rezervasyonlu küçük uçak |
| `university.sql` | Şekil 1.2 + birkaç ek öğrenci, ders ve şube |
| `library.sql` | Yayınevleri, kitaplar, şubeler, ödünçler |
| `uni_silberschatz.sql` | Make-up sorularının instructor/student/takes şeması |

**Bilinen durum:** a20-17'nin beklenen sonucu boş.
Veriye uçak eklenirse "hiç kullanılmayan uçak" sorusunun sonucu bozulur, bu yüzden böyle bırakıldı.

## Dosyalar

| Dosya | İş |
|---|---|
| `server.py` | HTTP sunucusu, Postgres kümesini kurma ve yükleme, sorgu çalıştırma, karşılaştırma, ipuçları |
| `.pgdata/` | Projeye özel PostgreSQL kümesi (otomatik oluşur, silinebilir) |
| `static/index.html`, `style.css`, `app.js` | Arayüz ve oyun mantığı |
| `static/editor.js` | Tamamlamalı SQL editörü |
| `static/img/` | PDF'ten olduğu gibi alınan şema fotoğrafları |
