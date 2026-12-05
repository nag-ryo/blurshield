# BlurShield — Chrome Web Store Submission Kit

## 1. Store Listing Copy

- **Extension Name (Max 75 chars)**:
  `BlurShield — Screen Share Privacy & Auto-Blur`
- **Short Description (Max 132 chars)**:
  `Hide emails, revenue figures, API keys, and sensitive DOM elements in 1 click before Zoom, Google Meet, Loom, or screenshots.`
- **Category**: `Productivity` (or `Workflow & Planning`)
- **Language**: `English`
- **Official Homepage URL**: `https://blurshield.nag-ryo.com/`
- **Privacy Policy URL**: `https://blurshield.nag-ryo.com/privacy.html`

### Detailed Description
```text
Never leak client emails, Stripe revenue, bank balances, or API keys during a screen share or screenshot again.

BlurShield lets you mask sensitive data on any webpage in one click—100% locally inside your browser.

KEY FEATURES (FREE FOREVER):
• Point-and-Click Element Picker: Hover over any element (sidebars, revenue cards, names, tables) and click to blur it instantly. Press Esc when done.
• Adjustable Blur Strength: Slide from subtle 4px privacy blur up to 24px heavy masking.
• Hover-to-Peek: Hover over any blurred item to verify it privately without unmasking it for everyone else (toggleable).
• Panic Shortcut (Alt+Shift+B): Instantly reveal or re-hide all blurred elements on the current tab.
• 100% Local Processing: Zero external servers, zero DOM uploads.

PRO LIFETIME ($19 ONE-TIME — NO SUBSCRIPTION):
• 1-Click Auto-Detect & Blur: Automatically finds and blurs email addresses, currency amounts ($/€/£/¥), API keys & tokens (OpenAI, GitHub, Stripe, AWS, JWT), credit cards, and phone numbers.
• Per-Domain Auto-Blur Rules: Save blurred elements per hostname and optionally auto-reapply on revisit.
• Custom Sensitive Keywords: Automatically mask client names or internal project codenames.

Built for founders, engineers, recruiters, customer support teams, and content creators who share screens or record demos on Zoom, Google Meet, Microsoft Teams, Loom, and OBS.
```

---

## 2. Permission Justifications (For CWS Review Form)

- **`activeTab`**: Required to inspect the current active tab and apply CSS blur filters only when the user clicks the BlurShield toolbar icon or presses a shortcut.
- **`scripting`**: Required to inject `content.css`, `lib/detector.js`, and `content.js` into the active tab on user command.
- **`storage`**: Used strictly to save local user preferences (blur radius, hover-to-peek, category toggles), optional per-domain CSS selector rules, and local usage/Pro activation state.
- **`optional_host_permissions` (`https://*/*`, `http://*/*`)**: Requested at runtime *only* if the user explicitly clicks "Save Site Rule" to auto-apply saved blur rules on that specific origin upon revisit.

---

## 3. Privacy Practice Disclosures
- **Does it collect user data?**: `No — Do not collect user data.`
- **Single Purpose**: `Screen-share and screenshot privacy masking via local CSS blur filters on the user's active tab.`
- **Remote Code**: `No remote code is loaded or executed.`
