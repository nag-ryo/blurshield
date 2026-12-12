# BlurShield — Chrome Web Store Submission Kit

## 1. Store Listing Copy

- **Extension Name (Max 75 chars)**:
  `BlurShield — Screen Share Privacy & Auto-Blur`
- **Short Description (Max 132 chars)**:
  `Hide emails, revenue figures, API keys, and sensitive DOM elements in 1 click before Zoom, Google Meet, Loom, or screenshots.`
- **Category**: `Productivity`
- **Language**: `English`
- **Official Homepage URL**: `https://blurshield-site.pages.dev/`
- **Privacy Policy URL**: `https://blurshield-site.pages.dev/privacy.html`

### Detailed Description
```text
Never leak client emails, Stripe revenue, bank balances, or API keys during a screen share or screenshot again.

BlurShield lets you mask sensitive data on any webpage in one click—100% locally inside your browser.

KEY FEATURES:
• Point-and-Click Element Picker: Hover over any element (sidebars, revenue cards, names, tables) and click to blur it instantly. Press Esc when done.
• 1-Click Auto-Detect & Blur: Automatically finds and blurs email addresses, currency amounts ($/€/£/¥), API keys & tokens (OpenAI, GitHub, Stripe, AWS, JWT), credit cards, and phone numbers.
• Custom Sensitive Keywords: Mask client names or internal project codenames on the active tab.
• Saved Site Rules: Save selected elements per domain locally and re-apply them cleanly when you open BlurShield on that site.
• Adjustable Blur Strength: Slide from subtle 4px privacy blur up to 24px heavy masking.
• Hover-to-Peek: Hover over any blurred item to verify it privately without unmasking it for everyone else (toggleable).
• Panic Shortcut (Alt+Shift+B): Instantly reveal or re-hide all blurred elements on the current tab.
• 100% Local Processing: Zero external servers, zero DOM uploads, and zero remote code.

Built for founders, engineers, recruiters, customer support teams, and content creators who share screens or record demos on Zoom, Google Meet, Microsoft Teams, Loom, and OBS.
```

---

## 2. Permission Justifications (For CWS Review Form)

- **`activeTab`**:
  `Required to access and apply local CSS blur filters only to the currently active browser tab when the user explicitly clicks the BlurShield toolbar icon or triggers a BlurShield keyboard shortcut.`
- **`scripting`**:
  `Required to inject BlurShield's bundled local files (content.css, lib/detector.js, and content.js) into the active tab on demand when the user activates element picking, auto-blur, or the panic toggle shortcut.`
- **`storage`**:
  `Used solely to persist user preferences (blur radius, hover-to-peek toggle, detection category checkboxes, custom keywords) and user-saved CSS selector rules in local chrome.storage.local on the user's device.`
- **`host_permissions` / Remote Code**:
  `None requested. All logic is bundled locally inside the extension package.`

---

## 3. Privacy Practice Disclosures
- **Trader / Non-Trader**: `Non-Trader` (for v1.0.0 free release; keeps personal residential address private)
- **Single Purpose**: `Mask sensitive text and visual elements on the active webpage via local CSS blur filters before screen sharing or taking screenshots.`
- **Does it collect user data?**: `No — BlurShield does not collect or transmit user data.`
- **Remote Code**: `No, I am not using Remote code.`
- **Limited Use Certification**: `Checked (all data stays local in the browser tab and chrome.storage.local).`
