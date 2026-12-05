(function (globalScope) {
  "use strict";

  const config = {
    PRODUCT_NAME: "BlurShield",
    VERSION: "1.0.0",
    PRO_PRICE_LABEL: "$19",
    PRO_CHECKOUT_URL: "https://blurshield.nag-ryo.com/#pricing",
    PRIVACY_URL: "https://blurshield.nag-ryo.com/privacy.html",
    FREE_AUTO_BLUR_LIMIT: 3,
    DEMO_PRO_CODE: "PREVIEW-PRO",
    DEFAULT_OPTIONS: {
      blurRadius: 10,
      hoverPeek: true,
      categories: {
        email: true,
        currency: true,
        apiKey: true,
        creditCard: true,
        phone: true
      },
      customKeywords: []
    }
  };

  globalScope.BlurShieldConfig = config;
})(typeof globalThis !== "undefined" ? globalThis : self);
