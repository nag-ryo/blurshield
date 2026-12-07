(function (globalScope) {
  "use strict";

  const config = {
    PRODUCT_NAME: "BlurShield",
    VERSION: "1.1.0",
    PRIVACY_URL: "https://blurshield-site.pages.dev/privacy.html",
    POLAR_ORG_ID: "033308bb-adee-45e5-99de-4b7a898a1c81",
    POLAR_CHECKOUT_URL:
      "https://buy.polar.sh/polar_cl_2pDoYAhgrHAgdAIJGlh1pZjkSzHGXphdV5PxI2INvJx",
    FREE_AUTO_BLUR_LIMIT: 3,
    LICENSE_REVALIDATE_MS: 24 * 60 * 60 * 1000,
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
