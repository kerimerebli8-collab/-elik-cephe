# Kızıl Yarık: Çelik Cephe — Güncel görevler

## Sis Hattı harita modu

- [x] Başlık ekranında yeni **SİS HATTI** seçeneği bulunacak; mod Kestrel Terminali'nin yoğun soğuk sisli gece varyantını açacak.
- [x] Sis Hattı, ölüm maçı kurallarını kullanacak ancak 4 dakika ve 15 imha hedefiyle daha hızlı oynanacak.
- [x] Mod, mevcut fizik/arena geometrisini yeniden kurmadan sis, arka plan ve güneş ışığı değerlerini değiştirerek çalışacak; standart moda dönüşte atmosfer geri yüklenecek.
- [x] Sis Hattı'nda Darbe Tüfeği ve mevcut silah/HUD akışı korunacak.

## Çok oyunculu altyapı

- [ ] Cloud Computer seçimi proje ayarlarında `pcId` ile kaydedilecek ve seçimin sunucu tarafından `ok: true` döndüğü doğrulanacak.
- [ ] 2–8 koltuklu oda sistemi, oda kodu, izleyici koltukları ve 60 saniyelik resume token akışı kurulacak.
- [x] Node.js + WebSocket sunucusunun ilk katmanı eklendi: oda fazları, koltuklar, raund geçişleri, poz relay, heartbeat cleanup ve temel referee sınırları.
- [ ] İstemci kendi oyuncusunu sabit adımda gecikmesiz simüle edecek; pozları yaklaşık 30 Hz'de sıra numarası ve latency ile yayınlayacak.
- [ ] Sunucu pozları boyut, hız, sınır, oda üyeliği, koltuk ve mesaj hızı açısından doğrulayacak; uzak oyuncular istemcide yaş/hız projeksiyonu ve küçük fark yumuşatmasıyla çizilecek.
- [ ] `public/multiplayer/bootstrap.json` yalnızca doğrulanmış `wss://` endpoint'i ve gerçek build/protokol işaretiyle yazılacak; loopback adresi yayınlanmayacak.
- [ ] İki ayrı tarayıcıda aynı oda, oda izolasyonu, üçüncü izleyici, kopma/yeniden bağlanma, sürüm uyuşmazlığı, hatalı mesaj ve gecikmeli düzeltme testleri tamamlanacak.
