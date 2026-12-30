#!/usr/bin/env bash
# Build the offline Battle Draw APK without Gradle/Android Studio.
# Requires: bash, openjdk-17 (or newer), aapt2, d8, apksigner, zipalign, zip, python3
# (all available from Termux: pkg install openjdk-17 aapt2 d8 apksigner zipalign zip python3)
#
# The Android platform jar is not vendored: put android.jar from Android 14 (API 34)
# at .build/android.jar before running (see README).
#
# Signing key: created locally on first run under .build/ (git-ignored). The password
# is generated randomly into .build/keystore.pass, or you can supply your own via the
# BATTLEDRAW_KS_PASS environment variable. Never commit .build/ or any keystore.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

BUILD="$ROOT/.build"
ANDROID_JAR="$BUILD/android.jar"
OUT_APK="$ROOT/dist/BattleDraw.apk"
KS="$BUILD/battledraw.keystore"
KS_PASS_FILE="$BUILD/keystore.pass"
KS_ALIAS="battledraw"
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0.0}"

if [ ! -f "$ANDROID_JAR" ]; then
  echo "!! Missing $ANDROID_JAR" >&2
  echo "   Copy android.jar from Android 14 (API 34) platform there first (see README)." >&2
  exit 1
fi

mkdir -p "$BUILD"

# Resolve the keystore password without hard-coding any secret in this script.
if [ ! -f "$KS" ]; then
  if [ -z "${BATTLEDRAW_KS_PASS:-}" ]; then
    BATTLEDRAW_KS_PASS="$(python3 -c 'import secrets; print(secrets.token_hex(16))')"
    (umask 077; printf '%s' "$BATTLEDRAW_KS_PASS" > "$KS_PASS_FILE")
  fi
  keytool -genkeypair -keystore "$KS" -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass "$BATTLEDRAW_KS_PASS" -keypass "$BATTLEDRAW_KS_PASS" \
    -dname "CN=Battle Draw, O=Battle Draw, C=IN" >/dev/null 2>&1
  echo "==> Created new local signing key: $KS"
elif [ -z "${BATTLEDRAW_KS_PASS:-}" ]; then
  if [ -f "$KS_PASS_FILE" ]; then
    BATTLEDRAW_KS_PASS="$(cat "$KS_PASS_FILE")"
  else
    echo "!! Keystore exists but no password was found." >&2
    echo "   Set BATTLEDRAW_KS_PASS or write it to $KS_PASS_FILE" >&2
    exit 1
  fi
fi
KS_PASS="$BATTLEDRAW_KS_PASS"

echo "==> 1/8 Building self-contained HTML"
python3 build_web.py

echo "==> 2/8 Staging assets"
rm -rf "$BUILD/assets" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/res.zip" "$BUILD/base.apk" "$BUILD/aligned.apk"
mkdir -p "$BUILD/assets" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"
cp "$ROOT/build/index.html" "$BUILD/assets/index.html"

echo "==> 3/8 Compiling resources with aapt2"
aapt2 compile --dir "$ROOT/android/res" -o "$BUILD/res.zip"

echo "==> 4/8 Linking resources + manifest + assets"
aapt2 link -o "$BUILD/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$ROOT/android/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  --java "$BUILD/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$BUILD/res.zip"

echo "==> 5/8 Compiling Java"
javac -source 8 -target 8 -Xlint:-options -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" \
  -d "$BUILD/classes" \
  "$BUILD/gen/com/antigem/battledraw/R.java" \
  "$ROOT/android/src/com/antigem/battledraw/MainActivity.java"

echo "==> 6/8 Dexing with d8"
CLASS_FILES=$(find "$BUILD/classes" -name '*.class')
d8 --release --lib "$ANDROID_JAR" --min-api 24 --output "$BUILD/dex" $CLASS_FILES

echo "==> 7/8 Packaging + aligning"
if command -v zip >/dev/null 2>&1; then
  (cd "$BUILD/dex" && zip -q -j "$BUILD/base.apk" classes.dex)
else
  python3 - "$BUILD/base.apk" "$BUILD/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, 'classes.dex')
PY
fi
zipalign -f 4 "$BUILD/base.apk" "$BUILD/aligned.apk"

echo "==> 8/8 Signing"
mkdir -p "$ROOT/dist"
rm -f "$OUT_APK" "$OUT_APK.idsig"
apksigner sign --ks "$KS" --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out "$OUT_APK" "$BUILD/aligned.apk"
rm -f "$OUT_APK.idsig"

apksigner verify --verbose "$OUT_APK"
echo
echo "APK ready: $OUT_APK ($(du -h "$OUT_APK" | cut -f1))"
sha256sum "$OUT_APK"
aapt dump badging "$OUT_APK" 2>/dev/null | grep -E "^(package|sdkVersion|targetSdkVersion|application-label|launchable-activity|uses-permission)" || true
