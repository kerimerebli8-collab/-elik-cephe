# Kızıl Yarık: Çelik Cephe — Çok Oyunculu Mimari

## Hedef

Çok oyunculu mod, mevcut FPS oynanışını koruyan oda tabanlı bir takım/serbest maç altyapısı olarak kurulacaktır. İlk sürüm 2–8 oyuncu ve oda kodu ile davet üzerine çalışır. Sunucu Node.js + WebSocket olarak ayrı bir servis halinde çalışır; statik oyun istemcisi yalnızca bağlantı keşif dosyasını ve istemci kodunu taşır.

## Oda akışı

1. Oyuncu başlık ekranından **ÇOK OYUNCULU** modunu açar.
2. İstemci mevcut oda kodunu URL'deki `?room=` değerinden alır; yoksa 6 karakterli yeni bir oda üretir.
3. İstemci `public/multiplayer/bootstrap.json` üzerinden yayınlanmış `wss://.../ws` adresini keşfeder.
4. Sunucu oda kodunu doğrular, boş bir koltuk ayırır ve oda snapshot'ını gönderir. İlk dört oyuncu oynar; sonraki bağlantılar izleyici olur.
5. İki oyuncu bağlanınca sunucu geri sayımı başlatır. Yeni katılan oyuncu devam eden raunda değil, sonraki raunda alınır.
6. Bağlantı koparsa koltuk 60 saniye tutulur. Sekme yenilendiğinde tab kapsamlı resume token ile aynı koltuk geri alınır; başka bir sekme aynı koltuğu alırsa eski soket anında düşürülür.

## Yetki sınırları

- İstemci kendi oyuncusunun hareketini sabit adımda anında simüle eder; tuş tepkisi sunucu turunu beklemez.
- İstemci kendi pozunu yaklaşık 30 Hz'de `pose` mesajı olarak gönderir. Poz; sıra numarası, konum, hız ve ölçülen tek yön gecikmesini taşır.
- Sunucu oda, koltuklar, raund fazları, zamanlayıcılar, oyuncu katılımı, skor, eliminasyon ve sonuç kararlarının tek otoritesidir.
- Sunucu gelen pozları oda üyeliği, koltuk, sıra numarası, boyut, hız, konum ve mesaj hızı açısından doğrular; geçerli pozları diğer istemcilere iletir.
- Uzak oyuncular son pozlarını hız ve yaş ile ileri projekte eder. Normal farklar kısa bir düzeltme ofseti ile yumuşatılır; büyük farklar anında sıçratılır.
- Hasar/öldürme ve puan olayları ilk aşamada sunucuya referee mesajı olarak gider. İstemci kendi ateş ve efekt tepkisini anında gösterir; skor/öldürme ekranı sunucu olayından sonra güncellenir.
- Bu model arkadaş grupları için uygundur. Dereceli veya yüksek rekabetli FPS için daha sonra sunucu tarafı input simülasyonu ve isabet doğrulaması gerekir.

## Protokol v1

`welcome`, `room`, `pose`, `hit`, `ping`, `pong` ve `error` mesajları kullanılır. Her mesajda gerçek build/protokol işareti bulunur; istemci ve sunucu farklı sürümdeyse bağlantı oyuna alınmaz. Snapshot ve event sıra numaraları eski mesajların uygulanmasını engeller.

## Yayın yapılandırması

Üretim istemcisi yalnızca şu biçimde bir dosya okuyacaktır:

```json
{"version":1,"build":"iron-rift-fps-mp-v1","signalingUrl":"wss://HOST/ws"}
```

Gerçek Cloud Computer ve doğrulanmış HTTPS/WSS endpoint seçilmeden örnek veya loopback adresi yayın yapılandırmasına yazılmayacaktır. Sunucu tarafında `ALLOWED_ORIGINS`, istemcinin Preview ve yayınlanmış oyun origin'lerini açıkça içerecek; oda kodu davet kimliği olacak, authentication yerine kullanılmayacaktır.

## Dağıtım ve test sırası

Cloud Computer seçimi proje ayarlarında kaydedildikten sonra multiplayer servisi ayrı proje dizininde kurulacak, sağlık endpoint'i ve WebSocket upgrade doğrulanacak, ardından istemci bootstrap dosyası yazılacaktır. Son kabul testleri iki ayrı tarayıcıda aynı oda, oda izolasyonu, üçüncü oyuncunun izleyici oluşu, kopma/yeniden bağlanma, eski protokol, hatalı mesaj ve 100–200 ms gecikme altında poz düzeltmelerini kapsar.
