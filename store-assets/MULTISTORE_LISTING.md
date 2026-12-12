# BlurShield — Multi-Store Submission Kit (Microsoft Edge & Firefox AMO)

---

## 1. Microsoft Edge Add-ons (`https://partner.microsoft.com/dashboard/microsoftedge`)

### Package & Graphic Assets
- **Extension Package (`.zip`)**: `/Users/nag-ryo/my-project/blurshield/dist/blurshield-edge-v1.1.0.zip`
- **Extension Logo (`300x300` PNG, Required)**: `/Users/nag-ryo/my-project/blurshield/store-assets/edge-logo-300x300.png`
- **Screenshots (`1280x800` PNG)**:
  - `/Users/nag-ryo/my-project/blurshield/store-assets/screenshot-1-hero.png`
  - `/Users/nag-ryo/my-project/blurshield/store-assets/screenshot-2-autodetect.png`
- **Small Promotional Tile (`440x280` PNG, Optional)**: `/Users/nag-ryo/my-project/blurshield/store-assets/promo-tile-440x280.png`

### Store Listing Fields
- **Title**:
  `BlurShield — Screen Share Privacy & Auto-Blur`
- **Short description (<= 132 chars)**:
  `Hide emails, balances, API keys & sensitive page elements in 1 click before Microsoft Teams, Zoom, Meet, Loom, or screenshots.`
- **Category**: `Productivity`
- **Language**: `English (United States)`
- **Website URL**: `https://blurshield-site.pages.dev/`
- **Privacy policy URL**: `https://blurshield-site.pages.dev/privacy.html`
- **Support contact email**: `otiumlabs.dev@gmail.com`

### Detailed Description
```text
Never leak client emails, Stripe revenue, bank balances, or API keys during a screen share or screenshot again.

BlurShield lets you mask sensitive data on any webpage in one click—100% locally inside Microsoft Edge.

KEY FEATURES:
• Point-and-Click Element Picker: Hover over any element (sidebars, revenue cards, names, tables) and click to blur it instantly. Press Esc when done.
• 1-Click Auto-Detect & Blur: Automatically finds and blurs email addresses, currency amounts ($/€/£/¥), API keys & tokens (OpenAI, GitHub, Stripe, AWS, JWT), credit cards, and phone numbers.
• Custom Sensitive Keywords: Mask client names or internal project codenames on the active tab.
• Saved Site Rules: Save selected elements per domain locally and re-apply them cleanly when you open BlurShield on that site.
• Adjustable Blur Strength: Slide from subtle 4px privacy blur up to 24px heavy masking.
• Hover-to-Peek: Hover over any blurred item to verify it privately without unmasking it for everyone else (toggleable).
• Panic Shortcut (Alt+Shift+B): Instantly reveal or re-hide all blurred elements on the current tab.
• 100% Local Processing: Zero external servers, zero DOM uploads, and zero remote code.

Built for engineers, founders, consultants, recruiters, and support teams presenting on Microsoft Teams, Zoom, Google Meet, Loom, and OBS.

Pro Upgrade ($19 one-time): Includes 3 free Auto-Detect runs to try first. Optional Pro license unlocks unlimited Auto-Detect and saved rules across up to 5 devices.
```

### Certification Notes / Permission Justifications
- **Single Purpose**: `Mask sensitive text and visual elements on the active webpage via local CSS blur filters before screen sharing or taking screenshots.`
- **`activeTab`**: `Required to access and apply local CSS blur filters only to the currently active tab when the user clicks the BlurShield toolbar icon or uses a BlurShield shortcut.`
- **`scripting`**: `Required to inject BlurShield's bundled local files (content.css, lib/detector.js, content.js) on demand into the active tab.`
- **`storage`**: `Used solely to persist local preferences (blur radius, hover-to-peek, detection categories, custom keywords, saved CSS selector rules, and optional Pro license state) locally in browser storage.`
- **`host_permissions` (`https://api.polar.sh/*`)**: `Used strictly when a user voluntarily enters a Pro license key to activate, validate, or deactivate it via Polar.sh's public customer-portal API. No webpage content or browsing data is ever transmitted.`

---

## 2. Firefox Add-ons / AMO (`https://addons.mozilla.org/developers/`)

### Package & Graphic Assets
- **Add-on Package (`.zip`)**: `/Users/nag-ryo/my-project/blurshield/dist/blurshield-firefox-v1.1.0.zip`
- **Screenshots (`1280x800` PNG)**:
  - `/Users/nag-ryo/my-project/blurshield/store-assets/screenshot-1-hero.png`
  - `/Users/nag-ryo/my-project/blurshield/store-assets/screenshot-2-autodetect.png`

### AMO Listing Fields
- **Name**: `BlurShield — Screen Share Privacy & Auto-Blur`
- **Add-on URL / slug**: `blurshield-screen-share-privacy`
- **Summary (<= 250 chars)**:
  `Hide emails, balances, API keys, and sensitive elements on any webpage in 1 click before screen sharing or taking screenshots. 100% local processing.`
- **Categories**: `Privacy & Security`, `Other`
- **License**: `All Rights Reserved`
- **Homepage**: `https://blurshield-site.pages.dev/`
- **Support Email**: `otiumlabs.dev@gmail.com`
- **Support Site**: `https://blurshield-site.pages.dev/`
- **Privacy Policy**: `https://blurshield-site.pages.dev/privacy.html`

### Description
```text
Never leak client emails, Stripe revenue, bank balances, or API keys during a screen share or screenshot again.

BlurShield lets you mask sensitive data on any webpage in one click—100% locally inside Firefox with zero tracking and zero DOM uploads.

KEY FEATURES:
• Point-and-Click Element Picker: Hover over any element (sidebars, revenue cards, names, tables) and click to blur it instantly. Press Esc when done.
• 1-Click Auto-Detect & Blur: Automatically finds and blurs email addresses, currency amounts ($/€/£/¥), API keys & tokens (OpenAI, GitHub, Stripe, AWS, JWT), credit cards, and phone numbers.
• Custom Sensitive Keywords: Mask client names or internal project codenames on the active tab.
• Saved Site Rules: Save selected elements per domain locally and re-apply them cleanly when you open BlurShield on that site.
• Adjustable Blur Strength: Slide from subtle 4px privacy blur up to 24px heavy masking.
• Hover-to-Peek: Hover over any blurred item to verify it privately without unmasking it for everyone else (toggleable).
• Panic Shortcut (Alt+Shift+B): Instantly reveal or re-hide all blurred elements on the current tab.
• 100% Local Processing: Zero analytics servers, zero DOM uploads, and zero remote code.

Pro Upgrade ($19 one-time): Includes 3 free Auto-Detect runs to try first. Optional Pro license unlocks unlimited Auto-Detect and saved rules.
```

### Notes for Reviewers (AMO)
```text
1. All JavaScript, HTML, and CSS files in this package are unminified, plain source files with zero obfuscation or remote code execution.
2. All element picking, regex-based auto-detection (lib/detector.js), CSS blurring (content.js / content.css), and analytics counters run 100% locally in the browser and store data only in browser.storage.local.
3. The sole external network host permission (https://api.polar.sh/*) is optional and triggered only when a user manually submits or validates a paid Pro license key against Polar.sh's public customer-portal API (lib/license.js). No page contents, URLs, or personal telemetry are ever sent.
4. No build step or bundler is used; the uploaded files match the extension/ directory directly (with Firefox MV3 background.scripts and browser_specific_settings.gecko injected into manifest.json).
```
