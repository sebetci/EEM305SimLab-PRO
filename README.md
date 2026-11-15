# EEM305SimLab - 8051 Simülasyon Laboratuvarı

Sakarya Üniversitesi, Mühendislik Fakültesi, Elektrik-Elektronik Mühendisliği Bölümünde verilen **EEM305 Mikroişlemciler** dersi (Prof. Dr. Şuayb Çağrı Yener) kapsamında **Sercan Sebetçi** tarafından hazırlanmış bir simülasyon aracıdır.

MCS-51 (8051) mimarisi için etkileşimli bir öğrenme ortamıdır. Komutları adım adım çalıştırarak PC (Program Counter), SP (Stack Pointer), yazmaçlar, dahili RAM ve flash bellekteki değişimleri izleyebilir, kendi assembly programınızı yazıp simüle edebilirsiniz.

## Çalıştırma

1. Klasörün tamamını bilgisayara kopyalayınız: index.html, src/ ve vendor/

2. index.html dosyasına çift tıklayarak programı çalıştırınız.

Kurulum, derleme ya da internet bağlantısı gerekmez.

Tarayıcı olarak Chrome veya Edge önerilir.

## Özellikler

- **Alt Program Çağrıları:** ACALL / LCALL / RET; PC, SP, stack, flash ve RAM (Mikro Adım Desteği)
- **Code Lab:** Syntax renklendirmeli editör, tarayıcıda çalışan 8051 assembler ve emülatör
- **Veri Akışı Diyagramı:** Flash - CPU (PC, SP) - RAM arasında hareket eden veri paketleri
- **Zaman Çizelgesi:** SP ve A yazmaçlarının adım adım çalışma grafiği
- **Register İzleme:** 38 register'dan istenenleri her adımda canlı izleme (Ayarlar › Yazmaçlar)
- **Komut Seti:** 8051 Mimarisi tarafıdan sunulan 111 komut desteklenir; opcode, byte, çevrim ve etkilenen bayraklarla

## Klasör Yapısı

```
index.html          Program Açılış Dosyası
src/css/            Stil Dosyaları
src/js/             Program Kodu (Assembler, Emülatör, Ekranlar)
vendor/             Hazır kütüphaneler
docs/               Belgeler
```

## İletişim

sercan.sebetci@ogr.sakarya.edu.tr
