#!/bin/zsh
# Запускает Sponki.inc — BODY на компьютере и показывает адрес для телефона.
# Двойной клик по файлу — приложение откроется в браузере.

cd "$(dirname "$0")" || exit 1
PORT=8765

# 1. Сервер отдаёт папку app (manifest и service worker работают только отсюда).
lsof -ti tcp:$PORT >/dev/null 2>&1 && kill -9 $(lsof -ti tcp:$PORT) >/dev/null 2>&1
nohup python3 -m http.server $PORT --bind 0.0.0.0 --directory "$PWD/app" >/tmp/sponki-body-server.log 2>&1 &
sleep 1

# 2. Открываем приложение в браузере на компьютере.
open "http://127.0.0.1:$PORT/index.html"

# 3. Адрес для телефона (нужен общий Wi-Fi).
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)

clear
echo "Sponki.inc — BODY запущен."
echo
echo "На компьютере:  http://127.0.0.1:$PORT/"
if [ -n "$IP" ]; then
  echo "На телефоне:    http://$IP:$PORT/   (телефон в той же Wi-Fi сети)"
else
  echo "IP не найден: телефон увидит приложение, только если компьютер в той же Wi-Fi сети."
fi
echo
echo "На телефоне: открой адрес в Safari → «Поделиться» → «На экран Домой»."
echo "Данные хранятся на устройстве. Раз в неделю делай «Профиль → Экспорт»."
echo
echo "Окно можно закрыть — приложение продолжит работать."
read -r "?Нажми Enter, чтобы закрыть..."
