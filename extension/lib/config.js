(function (globalScope) {
  "use strict";

  const config = {
    PRODUCT_NAME: "BlurShield",
    VERSION: "1.0.0",
    PRIVACY_URL: "https://blurshield.nag-ryo.com/privacy.html",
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
