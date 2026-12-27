# Web demosu nasıl yayımlanır

Bu depo gizli, demo herkese açık. İkisi ayrı yerde durur:

| | Nerede |
| --- | --- |
| Kaynak kod | bu depo, `mustafamirzasimsek/focusflow` (gizli) |
| Yayımlanan dosyalar | `mustafamirzasimsek/mustafamirzasimsek.github.io` (açık) |
| Demo | <https://mustafamirzasimsek.github.io/focusflow/> |
| Aydınlatma Metni | <https://mustafamirzasimsek.github.io/butino/aydinlatma-metni/> |

Adres eskisiyle aynı. Tarayıcıda saklanan görevler, ana ekrandaki simge, çevrimdışı kopya, e-posta ve şifre bağlantıları bu yüzden çalışmaya devam eder.

## Demoyu güncellemek

1. Değişiklik `main`'e girince **Build Butino Web Demo** iş akışı testleri çalıştırır, siteyi derler ve `butino-public-site` adıyla 7 gün saklar.
2. Bu paketi indir, açık deponun içeriğini tamamen bununla değiştir ve `main` dalına gönder. GitHub birkaç dakikada yayımlar.
3. Demoyu, `/focusflow/profile` adresini ve Aydınlatma Metni'ni açıp bak.

İkinci adım otomatik değil: gizli depodan açık depoya kendiliğinden yazmak bir erişim anahtarı ister. Anahtar tutmamak için bu adımı Claude yapar; "demoyu güncelle" demek yeter.

## Kurallar

- Açık depoya **asla** kaynak kod gönderme. Oraya yalnız `butino-public-site` paketinin içeriği girer. `scripts/assemble-public-site.mjs` kaynak dosyası ya da kaynak haritası görürse durur.
- Bu deponun Ayarlar > Pages bölümünde kaynak **None** kalmalı. Açılırsa aynı adresi kaplar ve açık depodaki demoyu gizler.
- Aydınlatma Metni'nin aslı `docs/aydinlatma-metni.md`. Sayfa her derlemede ondan üretilir.
- Yayımlanan JavaScript küçültülmüştür ama her web sitesi gibi tarayıcıdan okunabilir. Gizli kalması gereken bir şey web sürümüne konmaz.
