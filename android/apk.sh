#!/bin/sh
# Örs APK'sı. Önce: npm run build
# Gerekenler (Debian, Pardus, Ubuntu): sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
[ -f ../dist/index.html ] || { echo "Önce 'npm run build' çalıştır."; exit 1; }
OUT=build; rm -rf $OUT; mkdir -p $OUT/classes $OUT/gen $OUT/assets
cp -r ../dist $OUT/assets/www; rm -f $OUT/assets/www/sw.js $OUT/assets/www/assets/README.md
aapt package -f -m -J $OUT/gen -M AndroidManifest.xml -S res -I "$JAR"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -encoding UTF-8 -d $OUT/classes $(find src $OUT/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=$OUT/classes.dex $OUT/classes
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A $OUT/assets -I "$JAR" -F $OUT/raw.apk
(cd $OUT && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 $OUT/raw.apk $OUT/aligned.apk
# Bu anahtar kaybolursa yeni sürüm eskisinin üstüne kurulamaz. Sakla, herkese açık yere koyma.
[ -f anahtar.jks ] || keytool -genkeypair -keystore anahtar.jks -storepass orsanahtar -alias ors -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Ors" 2>/dev/null
apksigner sign --ks anahtar.jks --ks-pass pass:orsanahtar --out ../ors.apk $OUT/aligned.apk
rm -rf $OUT; echo "Hazır: ors.apk"
