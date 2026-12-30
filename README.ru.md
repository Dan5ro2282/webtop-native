<p align="center" dir="ltr">
  <span dir="ltr"><a href="README.md">English</a></span> |
  <span dir="ltr">Русский</span> |
  <span dir="ltr"><a href="README.ar.md">العربية</a></span> |
  <span dir="ltr"><a href="README.he.md">עברית</a></span>
</p>

<p align="center">
  <img src="assets/banner.png" alt="WebTop Native" width="720">
</p>

<p align="center">
  WebTop в своём окне, а не в очередной вкладке браузера.
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest"><img src="https://img.shields.io/github/v/release/Dan5ro2282/webtop-native?label=release" alt="Последний релиз"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="Лицензия: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-0E7490" alt="Платформы: Windows | Linux">
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Windows-x64.zip"><img src="https://img.shields.io/badge/Download-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Скачать для Windows"></a>
  &nbsp;
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Скачать для Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-ru.mp4"><img src="assets/video/webtop-native-promo-ru.webp" alt="Превью промо-видео WebTop Native" width="720"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-ru.mp4">Смотреть полное видео со звуком</a>
</p>

## Зачем

WebTop работает только в браузере. Мне хотелось обычное приложение для себя и одноклассников, и оно бесплатное для каждого ученика в Израиле.

## Возможности

- Своё окно, а не вкладка браузера
- Вход сохраняется после закрытия
- Заголовок окна следует за страницей
- F5 или Ctrl+R обновляет страницу, Alt+Left / Alt+Right — назад и вперёд
- Ctrl+= / Ctrl+- / Ctrl+0 — увеличить, уменьшить и сбросить масштаб
- Ссылки и всплывающие окна открываются отдельно, страница WebTop остаётся на месте
- Если нет интернета, появляется экран Retry
- Оформление Normal или Glass. Glass ставит обои за WebTop и делает панели страницы полупрозрачными
- В Windows приложение может сидеть в трее и сообщать о новой почте и оповещениях
- В Windows в Settings можно проверить новый релиз и установить его
- По желанию в углу окна можно показать счётчики FPS и ping
- По желанию есть New GUI beta test. Он показывает ваше расписание, домашние задания, сообщения, оценки и события на отдельной странице. Обычный WebTop остаётся видом по умолчанию.

## Установка

### Windows

1. Скачайте `WebTopNative-Windows-x64.zip` и распакуйте его.
2. Запустите `WebTopNative.exe`.

В Windows 10 и 11 среда WebView2 уже есть на большинстве компьютеров. Если приложение пишет, что её нет, установите её со [страницы WebView2 Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).

### Linux

Установите пакеты GTK и WebKit, затем запустите установщик:

```bash
sudo apt install python3-gi gir1.2-webkit2-4.1
tar -xzf WebTopNative-Linux.tar.gz
cd WebTopNative-Linux
./install.sh
```

Он копирует приложение в `~/.local/bin` и добавляет пункт в меню. Можно также запустить `./webtop-native` из распакованной папки без установки.

## Темы

Приложение запускается в Normal. Нажмите кнопку с логотипом в углу страницы, чтобы открыть настройки. Там можно переключиться на Glass, выбрать обои и включить счётчик FPS или ping. Glass сохраняет раскладку WebTop и меняет только цвета. Размытие необязательно, потому что на некоторых ноутбуках оно тормозит.

В Windows в этом же окне, в разделе About, есть Copy debug log. Журнал лежит в `%LOCALAPPDATA%\WebTopNative\log.txt`. Он записывает только действия с настройками. Имена, оценки и текст страницы туда не попадают.

Если страница ещё не загрузилась, Settings в меню трея всё равно открывает обычное окно.

В Settings также есть Save page structure. В этом файле только теги, имена классов и размеры. Текста сообщений, имён и оценок там нет.

Если узкое окно заставляет WebTop переключиться на телефонную раскладку, приложение уменьшает масштаб страницы, чтобы снова поместилась компьютерная. Ctrl+0 возвращает этот автоматический масштаб.

## Сборка из исходников

Windows (нужен .NET SDK):

```bash
dotnet build windows/WebTopNative.csproj -c Release
```

Exe появляется в `windows/bin/Release/net48/`.

Linux: установите пакеты выше, затем выполните `python3 linux/webtop-native`.

## New GUI beta и школьные данные

Обычный вид — это Classic WebTop. New GUI beta test выключен, пока вы не включите его в настройках, в меню трея или сочетанием Ctrl+Shift+B. Бета-страница использует тот же вход, которым вы уже вошли. Пароль она не спрашивает и читает только ваши данные. Если карточка не загрузилась, эту часть можно открыть в обычном WebTop.

Бета-интерфейс можно показать на русском, английском или иврите.

## Планы

- Список домашних заданий без сети
- Интерфейс на иврите, русском и английском
- Приложение для macOS — скоро
- Приложение для Android (в планах)
- Тесты

## Участие

Пулреквесты приветствуются. Если что-то сломалось на WebTop вашей школы, откройте issue и напишите, что произошло.

## Примечание

Это неофициальный проект. Он не связан со SmartSchool и Министерством образования.

## Лицензия

[MIT](LICENSE)
