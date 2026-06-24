chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === "DETECT_THEME") {

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {

      const tab = tabs[0];

      if (!tab || !tab.id) {
        sendResponse({ error: "No active tab" });
        return;
      }

      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        func: () => {

          // Detect Shopify theme object
          if (window.Shopify && window.Shopify.theme) {

            const theme = window.Shopify.theme;

            return {
              isShopify: true,
              name: theme.name || "Hidden Theme",
              id: theme.id || "N/A",
              schema: theme.schema_name || "Unknown",
              version: theme.schema_version || "N/A",
              themeStoreId: theme.theme_store_id || null,
              shop: window.Shopify.shop || window.location.hostname
            };

          }

          // fallback detection
          const isShopify =
            document.querySelector('link[href*="cdn.shopify.com"]') ||
            document.querySelector('script[src*="cdn.shopify.com"]') ||
            document.querySelector('meta[name="shopify-checkout-api-token"]');

          if (isShopify) {
            return {
              isShopify: true,
              name: "Theme Hidden",
              id: "N/A",
              schema: "Unknown",
              version: "N/A",
              themeStoreId: null,
              shop: window.location.hostname
            };
          }

          return { isShopify: false };

        }

      }, (results) => {

        if (chrome.runtime.lastError) {
          sendResponse({ error: chrome.runtime.lastError.message });
          return;
        }

        sendResponse(results[0].result);

      });

    });

    return true;
  }

});
