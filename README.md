# BlurShield — Screen Share Privacy & Auto-Blur for Chrome

Auto-blur emails, revenue figures, API keys, card numbers, phone numbers, and any sensitive DOM element in one click before screen sharing on **Zoom, Google Meet, Loom, Slack Huddles, or OBS**, or taking screenshots.

- **Chrome Web Store**: [Install BlurShield — Free](https://chromewebstore.google.com/detail/opjdkghnnojpfmnnpajhmhafpppojfef)
- **Live Interactive Demo & Landing Page**: [https://blurshield-site.pages.dev/](https://blurshield-site.pages.dev/)
- **Privacy Policy**: [https://blurshield-site.pages.dev/privacy.html](https://blurshield-site.pages.dev/privacy.html)

![BlurShield Hero Screenshot](store-assets/screenshot-1-hero.png)

---

## Key Features

- **Click-to-Blur**: Hover and click any element on any webpage to mask it instantly with customizable blur intensity (`4px–24px`).
- **1-Click Auto-Detect**: Automatically find and blur emails, currency balances (`$`, `€`, `¥`), API keys/tokens, credit card numbers, phone numbers, and custom keywords (3 free detections included; unlimited with a `$19` one-time Pro lifetime license).
- **Hover-to-Peek & Panic Shortcut**: Temporarily peek beneath a blurred element on hover, or toggle all masks instantly with `Alt+Shift+B`.
- **100% Local Processing**: All DOM scanning, pattern detection, and CSS blurring run strictly inside your browser tab. Zero page content or screenshots ever leave your device.

---

## Local Development & Verification

```bash
npm install
npm run test:unit
npm run test:e2e
npm run package
```

---

Built by **Otium Labs**.
