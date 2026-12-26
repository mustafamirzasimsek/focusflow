# Butino

**Görevlerini düzenle, odaklan ve önemli tarihleri takip et.** Butino, telefon öncelikli ve açık kaynaklı bir odak uygulaması. Görev listesi, Pomodoro, kronometre ve geri sayımlar aynı yerde; temel özellikler hesap gerektirmez.

[**Türkçe**](README.md) · [**English**](README.en.md)

[![CI](https://github.com/mustafamirzasimsek/focusflow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mustafamirzasimsek/focusflow/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/Lisans-MIT-blue)](LICENSE) [![GitHub Release](https://img.shields.io/github/v/release/mustafamirzasimsek/focusflow)](https://github.com/mustafamirzasimsek/focusflow/releases/latest)

[**Web demosunu aç**](https://mustafamirzasimsek.github.io/focusflow/) · [**Butino 2.0 sürüm notları**](https://github.com/mustafamirzasimsek/focusflow/releases/tag/v2.0.0) · [Değişiklik geçmişi](CHANGELOG.md) · [Sorun bildir](https://github.com/mustafamirzasimsek/focusflow/issues)

## Neden Butino?

Görev takibi, odak sayacı ve önemli tarihler için ayrı araçlar arasında geçiş yapmak yerine günlük planını tek yerde tut. Bir görevi seçip Pomodoro'ya bağla, molanı takip et ve haftanın nasıl geçtiğine bak. Gündelik kullanım için sade, görünüşte retro donanımdan ilham alıyor.

## Öne çıkanlar

| Alan | Yenilikler |
| --- | --- |
| **Geri Sayım** | Sınav, teslim veya etkinlik için tarih ve saat seç. Kalan süreyi gün, saat ve dakika olarak gör. |
| **Görünüm** | Sekiz renk paletinde Mat ve Cam yüzeyler; ayrı Açık ve Koyu **Ultra Liquid Glass** temaları; Ayarlar’dan geçilen, gökyüzü ve su dolu **Açık Hava** modu. |
| **Maskot ve tanıtım** | Buti, Luma, Miso veya Orbit'i seç. İlk işini yazıp hemen başla; tanıtım ve beş adımlık kısa tur Ayarlar’da. |
| **Odak ve mola** | 24 dilimli Pomodoro ve turlu kronometre korunuyor. Erken bitirdiğin odağın dakikaları kaydediliyor. 2048 molada açılıyor. |
| **Profil** | Yedi günlük odak grafiği, haftanın görevlere dağılımı, dinlenmeye izin veren seri ve son oturumlar. |
| **Günlük kullanım** | Kaydırma hareketleri, daha yumuşak sekme geçişleri, görev geri bildirimi ve ayarlanabilir ses/titreşim. |

## Dört ekran

- **Liste:** Görev, not ve alt görev ekle; kategori, öncelik ve gün seç. Ara, filtrele, tamamla veya doğrudan Odak'a bağla. Hızlı not yakalama ile aklına geleni kaybetme.
- **Odak:** 24 dilimli Pomodoro, kısa/uzun mola, hazır ve özel süreler, turlu kronometre ve 2048. Desteklenen cihazlarda ses ve titreşimi ayrı ayarlayabilirsin.
- **Geri Sayım:** Takvimden etkinlik ekle, hedef tarih ve saati düzenle; geri sayımı cihaz saatine göre takip et.
- **Profil:** Haftalık odak, tamamlanan görevler, seri ve oturum geçmişi. Ayarlar'dan yerel verilerini JSON olarak yedekleyip geri yükleyebilirsin.

Arayüz Türkçe ve İngilizce. Dil değişimi kendi yazdığın görev/notları değiştirmez. Cam efektleri tarayıcı ve cihaza göre değişebilir; desteklenmeyen yerlerde sade yüzey kullanılır.

**Web Pomodoro uyarısı:** Çalışan süre tarayıcı sekmesinin başlığında görünür. Ayarlar → Deneyim → Pomodoro bitiş bildirimi bölümünden izin verirsen, tarayıcı çalışmaya devam ederken başka sekmede de bildirim alabilirsin. Tarayıcı kapalıysa veya işletim sistemi sekmeyi askıya alırsa zil ve bildirim zamanında çalışmayabilir. Web sürümü iPhone Dynamic Island veya Android sistem sayaçlarını kullanmaz.

## Ekran görüntüleri

| Görev listesi | 24 dilimli Pomodoro | Turlu kronometre | Geri sayım |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/2.0/list.png" width="145" alt="Görev listesi" /> | <img src="docs/screenshots/2.0/focus.png" width="145" alt="24 dilimli Pomodoro" /> | <img src="docs/screenshots/2.0/chron.png" width="145" alt="Turlu kronometre" /> | <img src="docs/screenshots/2.0/countdown.png" width="145" alt="Geri sayım" /> |

## Başlarken

**Web:** [Demoyu aç](https://mustafamirzasimsek.github.io/focusflow/). Temel özellikleri hesap açmadan kullan. Görevler ve odak kayıtları kullandığın tarayıcıda kalır; tarayıcı verilerini temizlemeden önce Ayarlar'dan yedek alabilir, sonra geri yükleyebilirsin. Butino’yu ana ekrana eklemek için iPhone’da **Safari → Paylaş → Ana Ekrana Ekle**, Android’de **Chrome → ⋮ → Yükle ve kısayol oluştur** yolunu kullan. Android’de Yükle görünmüyorsa Kısayol oluştur’u seç.

**Kaynak kod / Expo Go:** Node.js 22 ve npm ile:

```sh
git clone https://github.com/mustafamirzasimsek/focusflow.git
cd focusflow
npm ci
npx expo start
```

Web'i geliştirme sunucusunda açmak için `w` tuşuna bas. Telefonda uyumlu Expo Go uygulamasıyla terminaldeki QR kodu okut; aynı ağda bağlantı kurulamıyorsa `npx expo start --tunnel` komutunu dene.

## Hesap ve gizlilik

<!-- ACCOUNT_STATUS_START -->
E-posta ile hesap oluşturma, doğrulama, giriş ve şifre yenileme akışı kaynak kodda var. Yeni hesap kaydı şu anda kapalı. Butino’yu misafir olarak kullanabilir, mevcut hesabınla Profil’den giriş yapabilir veya şifreni yenileyebilirsin.
<!-- ACCOUNT_STATUS_END -->

Hesap kullanımı isteğe bağlıdır. Giriş yapmak tarayıcıdaki görevleri veya odak kayıtlarını otomatik olarak buluta yüklemez. Kendi dağıtımını hazırlıyorsan [Supabase kurulumu ve doğrulama adımlarına](docs/email-accounts-rollout.md) bak. SMTP parolasını ve sunucu yetkili anahtarları **istemci koduna koyma**. [Aydınlatma Metni](docs/aydinlatma-metni.md) · [Web hesapları gizlilik notu](docs/web-account-privacy.md)

## Teknik yapı

- React Native, Expo ve Expo Router: paylaşılan mobil/web deneyimi.
- TypeScript, Reanimated ve Gesture Handler: arayüz, geçişler ve dokunma hareketleri.
- AsyncStorage ve tarayıcı depolaması: cihazdaki görevler ve odak kayıtları.
- Supabase Auth ve satır düzeyi güvenlik: isteğe bağlı hesap akışı.

```text
src/app/          Ekranlar ve Expo Router rotaları
src/components/   Arayüz, tanıtım ve 2048
src/context/      Görevler, sayaç ve hesap durumu
src/theme/        Tema paletleri, hareket ve cam yüzeyler
src/storage/      Cihazda veri saklama
supabase/         Veritabanı şeması ve erişim kuralları
tests/            Otomatik testler
```

## Geliştirme ve katkı

```sh
npx tsc --noEmit
npx eslint . --max-warnings=0
npm test
```

Sonraki adımlar için [açık işlere](https://github.com/mustafamirzasimsek/focusflow/issues) bak. Hata veya öneri gönderirken cihazı, işletim sistemini ve tekrar üretme adımlarını eklemek yardımcı olur. Güvenlik bulgularında herkese açık Issue açmadan önce [güvenlik politikasına](SECURITY.md) bak.

[Katkı rehberi](CONTRIBUTING.md) · [MIT lisansı](LICENSE)
