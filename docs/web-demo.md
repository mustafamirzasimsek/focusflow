# Gizli depo, açık demo

Kaynak kod bu depoda ve gizli. Web demosu herkese açık: <https://mustafamirzasimsek.github.io/focusflow/>

- **Yayımlama:** `main`'e giren her değişiklikte **Deploy Butino Web Demo to GitHub Pages** iş akışı testleri çalıştırır, siteyi derler ve aynı adrese koyar. Ek bir anahtar ya da şifre gerekmez.
- **Siteye ne girer:** yalnız derlenmiş dosyalar. `scripts/add-privacy-page.mjs` kaynak dosyası veya kaynak haritası görürse yayını durdurur.
- **Aydınlatma Metni:** <https://mustafamirzasimsek.github.io/focusflow/aydinlatma-metni/>. Aslı `docs/aydinlatma-metni.md`, sayfa her derlemede ondan üretilir. Uygulama bu adresi açar, adresi değiştirme.
- **GitHub Pro gerekir:** Gizli depodan site yayımlamak ücretli bir hesap özelliğidir. Pro biterse GitHub demoyu kapatır, kod gizli kalır. O zaman derlenmiş dosyalar `mustafamirzasimsek.github.io` adlı açık bir depoda `focusflow/` klasörüne konursa adres değişmez. Önce bu deponun Ayarlar > Pages bölümünde kaynak **None** yapılmalı, yoksa aynı adresi kaplayabilir.
- **Okunabilirlik:** Yayımlanan JavaScript küçültülmüştür ama her web sitesi gibi tarayıcıdan okunabilir. Gizli kalması gereken bir şey web sürümüne konmaz.
