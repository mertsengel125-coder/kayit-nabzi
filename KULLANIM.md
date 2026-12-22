# Kayıt Nabzı · Mac’te kullanım

**[Grafana panosunu aç](http://127.0.0.1:3233/d/kayit-nabzi/)** · **[Superset grafiğini aç](http://127.0.0.1:8088/explore/?slice_id=1)**

İlk açılışta ölçümler birkaç saniye içinde gelir. Tam çizgi için üç dakika bekle. Bu proje üniversitenin sistemine bağlanmaz. Yerel örnek uygulamanın yanıt sürelerini ölçer. Kayıt ve arama işlemlerinin gecikmeleri bilinçli olarak farklıdır.

## Başlatma ve durdurma

- Mac’inde asıl proje klasöründeki **Baslat.command** dosyasına çift tıkla. Konteynerler hazır olunca Grafana açılır. Superset imajı kuruluysa başlatıcı iki uygulamayı birlikte çalıştırır. Superset’in açılması biraz daha uzun sürebilir. Çalışırken yeniden başlatman gerekmez.
- İşin bitince **Durdur.command** ile proje servislerini durdurabilirsin. Ayrı Colima sanal makinesini de durdurmak için Terminal’de `colima stop mis233` çalıştır. Veriler korunur.
- Ayrı bir bilgisayarda veya temiz kurulumda [README](README.md) adımlarını uygula. Colima kullanıyorsan proje klasörünün sanal makineye paylaşıldığından emin ol. ZIP’i bu bilgisayarda başka bir konuma açıp asıl projeyle aynı anda çalıştırma.

## Düzenleme ve video provası

1. İzlemek için giriş gerekmez. Düzenlemek için sağ üstten **Sign in** seç. Kullanıcı adı **admin**. Parola bu klasördeki gizli `.env` dosyasında **GF_PASSWORD** satırında. Finder’da ⌘ + Shift + . tuşları gizli dosyaları gösterir. Parolayı ve giriş ekranını videoya alma.
2. Ders kayıt performansı panelinde üç nokta menüsünden **Edit** seç. Alttaki **İşlem** alanını “Ders arama”, **Zaman adımı** alanını “15 sn” yap. Grafikteki değişikliği göster. Kayıt ve 5 saniyeye geri dön.
3. Sağdaki **Kayıt Nabzı** bölümünde eşiği 300’den 220’ye indir. Sade ve ayrıntılı görünüm arasında geçiş yap. Tam görünüm için paneli yeterince büyüt.
4. Grafiğe tıkla. Bir aralığı sabitle, yön tuşlarıyla ilerle ve Escape ile serbest bırak. Alttaki “Developed by Arif Mert Şengel” yazısı kadrajda kalsın.
5. Ayrıntılı görünümde 5 saniyelik adımla, yaklaşık 35 saniye veri birikince k-NN satırı görünür. Geniş ekranda tamamlanmış bir dilime tıklayıp oyları, eşik kararını ve en yakın örneği göster. Üç oy modelin üç örneğinden gelir. Bunları olasılık yüzdesi olarak sunma.
6. Sağ üstten otomatik yenilemeyi kapat. Ana panelde WebSocket sayacının artmaya devam ettiğini göster. Ardından 30 saniyelik yenilemeyi geri aç. Alt panel bu yenilemeyle SQL verisini tekrar okur. Bir kutuyu seçip iki işlemin aynı andaki p95, istek ve hata oranlarını karşılaştır.
7. Superset’e **admin** ve yerel dosyadaki **SS_PASSWORD** değeriyle giriş yap. Girişten sonra yukarıdaki grafik bağlantısını aç. İki işlem için son üç dakikanın p95 değerini göster. **View all charts** ekranında “Arif Mert Şengel” adına kayıtlı grafik türünü göster. Grafik eskiyse sorguyu tekrar çalıştır.
8. Temel panoyu korumak için düzenlemeleri iptal et veya ayrı kaydet. Paylaşım için temiz ZIP’i kullan. Gizli ayarları, giriş ekranlarını veya çalışma klasörünü paylaşma.

## Dört kayıtlı örneği incele

İndirdiğin klasörde [deney ekranını](research/replay.html) tarayıcıda aç. Önce **Tek sıçrama**, sonra **Kalıcı gecikme** düğmesine bas. **Kısa toplu gecikme** düğmesi modelin hatasını gösterir. Sürgü ile aynı koşunun kararlarını inceleyebilirsin. Bunlar deneyde ölçülmüş kayıtlar. Ekrandaki 360 ms deney eşiği doğrulama kümesinde seçildi. Panonun 300 ms eşiğini kullanıcı değiştirebilir.

## Deney sonucunu nasıl anlatabilirsin?

“Tek bir yavaş istek p95’i yükseltebiliyor. Model son 30 saniyeye bakıyor. İlk testte iki kalıcı yavaşlamayı da buldu ve yanlış alarm vermedi. Daha zor deneyde sekiz kademeli yavaşlamayı yakaladı ama yedi kez yanlış alarm verdi.”

[Deney raporu](research/README.md) · [İki panel](docs/evidence/06-comparison.png) · [Superset](docs/evidence/09-explore.png) · [Test sonuçları](docs/evidence/results.txt)
