# Kızıl Yarık: Çelik Cephe — Multiplayer ve Harita Modu Planı

## Uygulama yaklaşımı

Mevcut Three.js/Vite FPS runtime korunacak. Yeni **Sis Hattı** modu aynı Kestrel Terminali fizik ve geometri katmanını yeniden kullanacak; yalnızca mod kuralları, atmosfer parametreleri ve menü girişini değiştirecek. Böylece yeni içerik eklenirken mevcut Onslaught ve Ölüm Maçı akışlarının riskli biçimde ayrışması önlenecek.

Multiplayer, generic Three.js multiplayer referansındaki client-owned player + relay/referee modeline uyarlanacak. İstemci yerel hareket ve görsel efektlerde gecikme beklemeyecek; Node.js/WebSocket sunucusu oda, koltuk, raund, skor ve doğrulama kararlarını yönetecek. Uzak oyuncular konum/hız/yaş projeksiyonu ve kısa düzeltme ofsetiyle çizilecek. Cloud Computer seçimi ve gerçek WSS endpoint doğrulanmadan yayın bootstrap'ı yazılmayacak.

## Tasarım

- **Design Movement:** Endüstriyel sci-fi HUD ile sisli liman gerilimi; kontrol odası arayüzü ritmi ve düşük görüş mesafesi.
- **Core Principles:** Anında oyuncu tepkisi, sunucuda tek sonuç otoritesi, oda içi okunabilirlik ve mevcut FPS kimliğini bozmayan modüler eklemeler.
- **Color Philosophy:** Standart modun sıcak pas/amber tonları korunur; Sis Hattı'nda soğuk mavi-gri sis ve cyan işaretleme görüş kaybını okunabilir bir taktik sinyale dönüştürür.
- **Layout Paradigm:** Oyuncu menüsü soldan akan görev seçenekleri olarak kalır; multiplayer oda durumu ekranın üst katmanında kısa, sabit durum şeridi olarak gösterilir.
- **Signature Elements:** Sis Hattı'nın yoğun volumetrik hissi, cyan bağlantı/poz sinyalleri ve keskin amber olay bildirimleri.
- **Interaction Philosophy:** Oyuncu hareketi hiçbir zaman round-trip beklemez; bağlantı/oda durumu açıkça gösterilir ve kopma sonrası yeniden bağlanma yolu sunulur.
- **Animation:** Uzak oyuncu hareketleri yaş/hız projeksiyonuyla akıcı; büyük ağ hataları yumuşatılmadan sıçrar. Oda fazları countdown ve kısa geçişlerle görünür olur.
- **Typography System:** Mevcut Chakra Petch display fontu başlık ve durumlarda, mevcut gövde fontu açıklamalarda kullanılmaya devam eder.
- **Brand Essence:** Kestrel Terminali'ni arkadaş grubuyla paylaşılabilir bir FPS çatışma alanına dönüştüren hızlı, sisli ve teknik bir deneyim.

## Proje yapısı

`src/game/game.ts` mod yaşam döngüsü, maç başlangıcı ve HUD durumunu taşır. `src/game/arena.ts` fizik yeniden inşası yapmadan harita atmosfer varyantını uygular. `src/ui/ui.ts` başlık ve oda durumunun giriş noktasıdır. `server/multiplayer/` oda/referee WebSocket servisinin, `src/net/` bağlantı ve protokolün sorumluluğunu taşıyacaktır. `public/multiplayer/bootstrap.json` yalnızca doğrulanmış dağıtım endpoint'ini yayınlar. `docs/multiplayer-architecture.md` protokol ve yetki sınırlarını açıklar.

## Mevcut sınır

Bu oturumun cihaz listesinde seçilebilir Cloud Computer ve proje için kaydedilmiş `pcId` görünmediği için kalıcı WSS servisi ve gerçek endpoint henüz çalıştırılamaz. Bağımsız Sis Hattı modu ve multiplayer mimari dokümantasyonu bu sınırdan etkilenmeden uygulanır; sunucu deployment'ı seçim doğrulandıktan sonra devam eder.
