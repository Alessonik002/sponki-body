#!/bin/zsh
# Запускает рабочую PWA на симуляторе iPhone.
# Двойной клик по файлу — приложение откроется в Safari симулятора.

cd "$(dirname "$0")" || exit 1
ROOT="$PWD"
PORT=8765

# 1. Локальный сервер отдаёт папку app, чтобы работали manifest и service worker.
lsof -ti tcp:$PORT >/dev/null 2>&1 && kill -9 $(lsof -ti tcp:$PORT) >/dev/null 2>&1
nohup python3 -m http.server $PORT --bind 127.0.0.1 --directory "$ROOT/app" >/tmp/sponki-body-server.log 2>&1 &
sleep 1

# 2. Симулятор: берём уже включённый iPhone или включаем первый доступный.
SIM=$(xcrun simctl list devices booted | grep -E "iPhone" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
if [ -z "$SIM" ]; then
  SIM=$(xcrun simctl list devices available | grep -E "iPhone" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
  [ -n "$SIM" ] && xcrun simctl boot "$SIM" >/dev/null 2>&1
fi

if [ -z "$SIM" ]; then
  echo "Не нашёл симулятор iPhone. Открой Xcode → DeviceHub и повтори."
  read -r "?Нажми Enter, чтобы закрыть..."
  exit 1
fi

open -a "/Applications/Xcode.app/Contents/Applications/DeviceHub.app" 2>/dev/null

# 3. Открываем PWA в Safari симулятора (с повторами: после загрузки iOS Safari не всегда готов сразу).
xcrun simctl bootstatus "$SIM" -b >/dev/null 2>&1
xcrun simctl launch "$SIM" com.apple.mobilesafari >/dev/null 2>&1
URL="http://127.0.0.1:$PORT/index.html"
ok=0
for i in 1 2 3 4 5; do
  sleep 3
  if xcrun simctl openurl "$SIM" "$URL" >/dev/null 2>&1; then ok=1; break; fi
done

if [ "$ok" = "1" ]; then
  echo "Готово: Sponki.inc — BODY открыт на симуляторе iPhone."
  echo "Установка: Поделиться → На экран Домой."
else
  echo "Симулятор включён, но Safari не принял ссылку. Открой в нём вручную:"
  echo "$URL"
fi
echo "Сервер: $URL"
