# Sunday Prep: phone page for camera pairing

The page a phone opens when you use **Pair with camera** in Sunday Prep. It
receives the week's songs straight from the computer over Wi-Fi (WebRTC data
channel), after the two devices swap connection details by QR code. No server
sees the songs: this page is just static files.

Source of truth is `receiver/` in the (private) app repo. `sdpmini.js` is a
copy of `sundayprep/static/sdpmini.js`. Publish with `python receiver/publish.py`.

`qrcode.js` is QR Code Generator by Kazuhiko Arase (MIT licence).
