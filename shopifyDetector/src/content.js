// function detectShopifyTheme() {
//   if (window.Shopify && window.Shopify.theme) {
//     return window.Shopify.theme.name || "Custom Shopify Theme";
//   }
//   if (document.querySelector('link[href*="cdn.shopify.com"]')) {
//     return "Shopify Store (Theme Hidden)";
//   }
//   return null;
// }

// const theme = detectShopifyTheme();
// if (theme) {
//   chrome.runtime.sendMessage({ type: "SHOPIFY_THEME", theme });
// }