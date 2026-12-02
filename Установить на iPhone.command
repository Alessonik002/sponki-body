#!/bin/zsh
# Собирает Sponki.inc — BODY как нативное приложение и ставит на подключённый iPhone.
# Требования: Xcode, iPhone подключён кабелем, разблокирован.
# Перед первой сборкой: открой ios/App/App.xcodeproj в Xcode и выбери свой аккаунт в Signing & Capabilities.

cd "$(dirname "$0")" || exit 1
APP_BUNDLE="inc.sponki.body"

echo "1/4. Обновляем веб-часть в проекте..."
npx cap sync ios >/dev/null 2>&1 || { echo "Ошибка: не найден npm/Capacitor. Проверь, что node_modules на месте."; read -r "?Enter..."; exit 1; }

echo "2/4. Ищем iPhone по кабелю..."
UDID=$(xcrun devicectl list devices 2>/dev/null | grep -i "iPhone" | grep -i "connected" | sed -E 's/^[[:space:]]*([0-9A-F-]{36}).*/\1/' | head -1)
if [ -z "$UDID" ]; then
  UDID=$(xcrun devicectl list devices 2>/dev/null | grep -i "iPhone" | sed -E 's/^[[:space:]]*([0-9A-F-]{36}).*/\1/' | head -1)
fi
if [ -z "$UDID" ]; then
  echo "iPhone не найден. Подключи телефон кабелем, разблокируй и нажми «Доверять»."
  read -r "?Enter..."
  exit 1
fi
echo "   Найден: $UDID"

echo "3/4. Собираем приложение..."
if ! xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "id=$UDID" -allowProvisioningUpdates -derivedDataPath build/ios build >/tmp/sponki-build.log 2>&1; then
  echo "Сборка не удалась. Скорее всего, не выбрана подпись."
  echo "Сделай один раз в Xcode:"
  echo "  1. Открой ios/App/App.xcodeproj"
  echo "  2. Слева выбери App → Signing & Capabilities"
  echo "  3. В Team выбери свой Apple ID (Personal Team)"
  echo "  4. Запусти на своём iPhone (кнопка ▶) — после этого этот скрипт будет работать сам."
  echo "Полный лог: /tmp/sponki-build.log"
  read -r "?Enter..."
  exit 1
fi

echo "4/4. Ставим и запускаем..."
APP_PATH="build/ios/Build/Products/Debug-iphoneos/App.app"
xcrun devicectl device install app --device "$UDID" "$APP_PATH" >/dev/null 2>&1
xcrun devicectl device process launch --device "$UDID" "$APP_BUNDLE" >/dev/null 2>&1

echo
echo "Готово! Sponki.inc — BODY стоит на iPhone."
echo "Важно: бесплатная подпись живёт 7 дней. Через неделю просто запусти этот скрипт снова."
echo
read -r "?Enter, чтобы закрыть..."
