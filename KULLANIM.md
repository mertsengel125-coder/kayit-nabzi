# Kayıt Nabzı · Mac’te kullanım

**[Grafana panosunu aç](http://127.0.0.1:3233/d/kayit-nabzi/)**

İlk açılışta ölçümler birkaç saniye içinde gelir. Tam çizgi için üç dakika bekle. Bu proje üniversitenin sistemine bağlanmaz. Yerel örnek uygulamanın yanıt sürelerini ölçer. Kayıt ve arama işlemlerinin gecikmeleri bilinçli olarak farklıdır.

## Başlatma ve durdurma

- Mac’inde asıl proje klasöründeki **Baslat.command** dosyasına çift tıkla. Konteynerler hazır olunca Grafana açılır. Çalışırken yeniden başlatman gerekmez.
- İşin bitince **Durdur.command** ile proje servislerini durdurabilirsin. Ayrı Colima sanal makinesini de durdurmak için Terminal’de `colima stop mis233` çalıştır. Veriler korunur.
- Ayrı bir bilgisayarda veya temiz kurulumda [README](README.md) adımlarını uygula. Bu Mac’teki özel Colima profili projenin bulunduğu outputs klasörünü paylaşıyor. ZIP’i bu bilgisayarda başka bir konuma açıp asıl projeyle aynı anda çalıştırma.

## Düzenleme ve video provası

1. İzlemek için giriş gerekmez. Düzenlemek için sağ üstten **Sign in** seç. Kullanıcı adı **admin**. Parola bu klasördeki gizli `.env` dosyasında **GF_PASSWORD** satırında. Finder’da ⌘ + Shift + . tuşları gizli dosyaları gösterir. Parolayı ve giriş ekranını videoya alma.
2. Ders kayıt performansı panelinde üç nokta menüsünden **Edit** seç. Alttaki **İşlem** alanını “Ders arama”, **Zaman adımı** alanını “15 sn” yap. Grafikteki değişikliği göster. Kayıt ve 5 saniyeye geri dön.
3. Sağdaki **Kayıt Nabzı** bölümünde eşiği 300’den 220’ye indir. Sade ve ayrıntılı görünüm arasında geçiş yap. Tam görünüm için paneli yeterince büyüt.
4. Grafiğe tıkla. Bir aralığı sabitle, yön tuşlarıyla ilerle ve Escape ile serbest bırak. Alttaki “Developed by Arif Mert Şengel” yazısı kadrajda kalsın.
5. Kaydın sonunda temel panoyu değiştirmemek için değişiklikleri iptal et veya ayrı kaydet. Tarayıcıda yenileme aralığı 5 saniye. Şu an veri REST üzerinden geliyor.
6. Teslim için yalnızca hazırlanmış temiz arşivi kullan. Çalışma klasörünü olduğu gibi paylaşma. Video ve yayın bağlantıları bu ara sürümde yok.
