<p align="center" dir="ltr">
  <span dir="ltr">English</span> |
  <span dir="ltr"><a href="README.ru.md">Русский</a></span> |
  <span dir="ltr"><a href="README.ar.md">العربية</a></span> |
  <span dir="ltr"><a href="README.he.md">עברית</a></span>
</p>

<p align="center">
  <img src="assets/banner.png" alt="WebTop Native" width="720">
</p>

<p align="center">
  WebTop in its own window, instead of another browser tab.
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest"><img src="https://img.shields.io/github/v/release/Dan5ro2282/webtop-native?label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-0E7490" alt="Platforms: Windows | Linux">
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Windows-x64.zip"><img src="https://img.shields.io/badge/Download-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows"></a>
  &nbsp;
  <a href="https://github.com/Dan5ro2282/webtop-native/releases/latest/download/WebTopNative-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-en.mp4"><img src="assets/video/webtop-native-promo-en.webp" alt="WebTop Native promo video preview" width="720"></a>
</p>

<p align="center">
  <a href="https://github.com/Dan5ro2282/webtop-native/raw/main/assets/video/webtop-native-promo-en.mp4">Watch the full video with sound</a>
</p>

## Why

WebTop only works in a browser. I wanted it as a normal app for me and my classmates, and this is free for every student in Israel.

## Features

- Own window, not a browser tab
- Stays logged in after you close it
- Window title follows the page
- F5 or Ctrl+R reloads, Alt+Left / Alt+Right goes back and forward
- Ctrl+= / Ctrl+- / Ctrl+0 zoom in, out, and reset
- Links and popups open in a separate window, so the WebTop page stays put
- If the internet is down, you get a Retry screen
- Normal or Glass design. Glass puts a wallpaper behind WebTop and makes the page panels see-through
- On Windows, the app can sit in the tray and notify you about new mail and alerts
- On Windows, Settings can check for a new release and install it
- Optional FPS and ping counters in the corner of the window
- An optional New GUI beta test. It shows your own schedule, homework, messages, grades, and events in a separate page. Classic WebTop stays the default.

## Install

### Windows

1. Download `WebTopNative-Windows-x64.zip` and unzip it.
2. Run `WebTopNative.exe`.

Windows 10 and 11 already include the WebView2 runtime on most machines. If the app says it is missing, install it from [Microsoft's WebView2 page](https://developer.microsoft.com/microsoft-edge/webview2/).

### Linux

Install the GTK and WebKit packages, then run the installer:

```bash
sudo apt install python3-gi gir1.2-webkit2-4.1
tar -xzf WebTopNative-Linux.tar.gz
cd WebTopNative-Linux
./install.sh
```

That copies the app to `~/.local/bin` and adds a menu entry. You can also run `./webtop-native` from the extracted folder without installing.

## Themes

The app starts in Normal. Click the logo button in the corner of the page to open settings. From there you can switch to Glass, pick a wallpaper, and turn on the FPS or ping counter. Glass keeps the WebTop layout and only changes colors. Blur is optional because it is slower on some laptops.

On Windows, About in that panel has Copy debug log. The log is stored at `%LOCALAPPDATA%\WebTopNative\log.txt`. It records setting actions only. It does not store names, grades, or page text.

If the page has not loaded, Settings in the tray menu still opens a normal window.

Settings also has Save page structure. That file lists tags, class names, and sizes only. It does not include message text, names, or grades.

If a narrow window makes WebTop switch to the phone layout, the app zooms the page so the desktop layout still fits. Ctrl+0 goes back to that automatic zoom.

## Build from source

Windows (needs the .NET SDK):

```bash
dotnet build windows/WebTopNative.csproj -c Release
```

The exe lands in `windows/bin/Release/net48/`.

Linux: install the packages above, then run `python3 linux/webtop-native`.

## New GUI beta and the school data

Classic WebTop is the normal view. New GUI beta test is off until you turn it on in settings, the tray menu, or with Ctrl+Shift+B. The beta page reads the same login you already used. It does not ask for a password, and it only reads your own data. If a card cannot load, you can open that part in classic WebTop.

The beta interface can be shown in Russian, English, or Hebrew.

## Roadmap

- Offline homework list
- Hebrew, Russian, and English UI
- macOS app — coming soon
- Android app (planned)
- Tests

## Contributing

PRs are welcome. If something is broken on your school's WebTop, open an issue and say what happened.

## Note

This is an unofficial project. It is not affiliated with SmartSchool or the Ministry of Education.

## License

[MIT](LICENSE)
