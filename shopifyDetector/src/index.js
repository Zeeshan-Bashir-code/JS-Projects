document.addEventListener("DOMContentLoaded", () => {
  const loader    = document.getElementById("loader");
  const content   = document.getElementById("content");
  const badgeEl   = document.getElementById("badge");
  const nameEl    = document.getElementById("theme-name");
  const schemaEl  = document.getElementById("schema-name");
  const shopEl    = document.getElementById("shop");
  const idEl      = document.getElementById("theme-id");
  const storeEl   = document.getElementById("theme-store");

  function showContent() {
    loader.classList.add("hidden");
    content.classList.remove("hidden");
  }

  function renderError(msg) {
    showContent();
    badgeEl.textContent = "❌ Not Detected";
    badgeEl.className   = "badge error";
    nameEl.textContent  = msg || "Could not detect. Reload the page and try again.";
    nameEl.className    = "value muted";
    schemaEl.textContent = "—";
    shopEl.textContent  = "—";
    idEl.textContent    = "—";
    storeEl.textContent = "—";
  }

  function renderNotShopify() {
    showContent();
    badgeEl.textContent = "❌ Not a Shopify Store";
    badgeEl.className   = "badge error";
    nameEl.textContent  = "This page is not a Shopify store.";
    nameEl.className    = "value muted";
    schemaEl.textContent = "—";
    shopEl.textContent  = "—";
    idEl.textContent    = "—";
    storeEl.textContent = "—";
  }

  function renderTheme(data) {
    showContent();

    badgeEl.innerHTML = "✅ Shopify Store";
    badgeEl.className = "badge success";

    nameEl.textContent = data.name;
    nameEl.className   = "value highlight";

    schemaEl.textContent = data.schema || "Unknown";
    schemaEl.className   = "value";

    shopEl.textContent = data.shop || "—";
    shopEl.className   = "value";

    idEl.textContent = data.id || "N/A";
    idEl.className   = "value";

    if (data.themeStoreId) {
      storeEl.innerHTML =
        `Shopify Theme Store <br>
         <span class="tag premium">⭐ Premium — Store ID #${data.themeStoreId}</span>`;
    } else {
      storeEl.innerHTML =
        `<span class="tag custom">🔧 Custom / Private Theme</span>`;
    }
  }

  // Request detection from background
  chrome.runtime.sendMessage({ type: "DETECT_THEME" }, (response) => {
    if (chrome.runtime.lastError || !response) {
      renderError("Extension error. Try reloading the tab.");
      return;
    }
    if (response.error)       return renderError(response.error);
    if (!response.isShopify)  return renderNotShopify();
    renderTheme(response);
  });

});
