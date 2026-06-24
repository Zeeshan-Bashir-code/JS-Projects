chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.type === "ping") {
    sendResponse({ ok: true });
    return;
  }

  if (req.type === "autoExtract") {
    extractProduct().then(data => sendResponse(data));
    return true;
  }
});

function detectPlatform() {
  if (window.Shopify || document.querySelector('meta[name="shopify-checkout-api-token"]')) return "shopify";
  if (window.dw || window.DWANALYTICS || document.documentElement.innerHTML.includes("demandware")) return "sfcc";
  if (window.wc_add_to_cart_params || document.querySelector(".woocommerce")) return "woocommerce";
  if (window.Magento) return "magento";
  if (window.BCData) return "bigcommerce";
  return "generic";
}

function isShopifyStore() {
  return !!(window.Shopify || document.querySelector('meta[name="shopify-checkout-api-token"]'));
}

function emptyProduct() {
  return {
    title: "",
    description: "",
    price: "",
    comparePrice: "",
    images: [],
    image: "",
    variants: [],
    vendor: "",
    productType: "",
    category: "",
    categoryPath: "",
    collections: [],
    tags: "",
    sku: ""
  };
}

function isLikelyProductPage() {
  const path = location.pathname.toLowerCase();
  if (/\/products?\//.test(path)) return true;
  if (document.querySelector('[itemtype*="schema.org/Product"]')) return true;
  if (document.querySelector("[data-product-id], [data-product-form], form[action*='/cart/add']")) return true;

  for (const script of document.querySelectorAll("script[type='application/ld+json']")) {
    try {
      const raw = JSON.parse(script.textContent);
      const items = Array.isArray(raw) ? raw : (raw["@graph"] ? raw["@graph"] : [raw]);
      if (items.some(x => x["@type"] === "Product")) return true;
    } catch (_) {}
  }

  return false;
}

function hasCoreProductData(data) {
  return !!(
    String(data.title || "").trim() &&
    (
      String(data.price || "").trim() ||
      (Array.isArray(data.images) && data.images.length > 0) ||
      (Array.isArray(data.variants) && data.variants.length > 0)
    )
  );
}

function isStrictValidProduct(data) {
  return !!(
    String(data.title || "").trim() &&
    !looksLikeSitePageTitle(data.title) &&
    (
      String(data.price || "").trim() ||
      (Array.isArray(data.variants) && data.variants.length > 0) ||
      (Array.isArray(data.images) && data.images.length > 0)
    )
  );
}

function looksLikeSitePageTitle(title) {
  const t = String(title || "").trim().toLowerCase();
  const blocked = [
    "home",
    "homepage",
    "contact us",
    "about us",
    "privacy policy",
    "terms of service",
    "refund policy",
    "shipping policy",
    "track order",
    "login",
    "register",
    "cart",
    "checkout",
    "search"
  ];
  return blocked.includes(t);
}

async function extractProduct() {
  if (!isLikelyProductPage()) {
    return [emptyProduct()];
  }

  const platform = detectPlatform();
  let data = emptyProduct();

  data = await tryShopifyAPI(data);
  if (!hasCoreProductData(data)) data = tryWindowObjects(data);
  if (!hasCoreProductData(data)) data = tryJSONLD(data);
  if (!hasCoreProductData(data)) data = tryGTMDataLayer(data);
  if (!hasCoreProductData(data)) data = tryPlatformDOM(data, platform);

  if (!hasCoreProductData(data)) return [emptyProduct()];

  if (!data.description) data = tryProductOnlyDescription(data, platform);
  if (!data.images.length) data = extractImages(data, platform);
  if (!data.variants.length) data = extractVariants(data, platform);

  data = postProcess(data);

  if (!isStrictValidProduct(data)) return [emptyProduct()];
  return [data];
}

async function tryShopifyAPI(data) {
  if (!isShopifyStore()) return data;

  try {
    const url = window.location.pathname.split("?")[0].replace(/\/$/, "") + ".json";
    const res = await fetch(url);
    if (!res.ok) return data;

    const json = await res.json();
    const p = json.product;
    if (!p) return data;

    data.title = p.title || data.title || "";
    if (!data.description && p.body_html) data.description = getEditorReadyDescriptionHTML(p.body_html);
    data.vendor = p.vendor || data.vendor || "";
    data.productType = p.product_type || data.productType || "";
    data.tags = Array.isArray(p.tags) ? p.tags.join(",") : (p.tags || data.tags || "");

    if (!data.images.length) {
      const seen = new Set();
      data.images = (p.images || [])
        .map(i => i.src || i.url || "")
        .map(makeAbsoluteUrl)
        .filter(isValidCsvImageUrl)
        .filter(src => {
          const key = normalizeImageKey(src);
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
    }

    if (!data.variants.length) {
      data.variants = (p.variants || []).map(v => ({
        option1Name: p.options?.[0]?.name || "Title",
        option1Value: v.option1 || "Default Title",
        option2Name: p.options?.[1]?.name || "",
        option2Value: v.option2 || "",
        option3Name: p.options?.[2]?.name || "",
        option3Value: v.option3 || "",
        price: v.price ? normalizeShopifyPrice(v.price) : "",
        comparePrice: v.compare_at_price ? normalizeShopifyPrice(v.compare_at_price) : "",
        sku: v.sku || "",
        available: v.available
      }));
    }

    if (!data.price && p.variants?.[0]?.price) data.price = normalizeShopifyPrice(p.variants[0].price);
    if (!data.comparePrice && p.variants?.[0]?.compare_at_price) data.comparePrice = normalizeShopifyPrice(p.variants[0].compare_at_price);
  } catch (_) {}

  return data;
}

function tryGTMDataLayer(data) {
  if (!Array.isArray(window.dataLayer)) return data;

  for (const layer of window.dataLayer) {
    const prod =
      layer?.ecommerce?.detail?.products?.[0] ||
      layer?.ecommerce?.items?.[0] ||
      layer?.ecommerce?.impressions?.[0];

    if (prod) {
      data.title = data.title || prod.name || prod.item_name || "";
      data.sku = data.sku || prod.id || prod.item_id || "";
      data.price = data.price || String(prod.price || "");
      data.comparePrice = data.comparePrice || String(prod.compare_price || "");
      data.vendor = data.vendor || prod.brand || prod.item_brand || "";
      data.productType = data.productType || prod.category || prod.item_category || "";
      if (data.title) break;
    }
  }

  return data;
}

function tryWindowObjects(data) {
  const sources = [
    window.__INITIAL_STATE__?.product,
    window.__NEXT_DATA__?.props?.pageProps?.product,
    window.__NUXT__?.data?.[0]?.product,
    window.product,
    window.currentProduct,
    window.ProductData,
    window.pdpData?.product,
    window.pageData?.product,
    window.digitalData?.product?.[0]?.productInfo
  ];

  for (const src of sources) {
    if (!src || typeof src !== "object") continue;

    const name = src.title || src.name || src.productName;
    if (!name) continue;

    data.title = data.title || name;
    data.description = data.description || extractDescriptionFromAnySource(src);
    data.price = data.price || String(src.price || src.salePrice || "");
    data.vendor = data.vendor || src.vendor || src.brand || "";
    data.sku = data.sku || src.sku || src.id || "";
    data.productType = data.productType || src.type || src.product_type || src.category || "";

    if (!data.images.length) {
      const imgs = src.images || src.media || src.photos || [];
      const seen = new Set();
      data.images = imgs
        .map(i => i.src || i.url || (typeof i === "string" ? i : ""))
        .map(makeAbsoluteUrl)
        .filter(isValidCsvImageUrl)
        .filter(src => {
          const key = normalizeImageKey(src);
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
    }

    if (!data.variants.length && src.variants) {
      data.variants = src.variants.map(v => ({
        option1Name: src.options?.[0] || "Option",
        option1Value: v.option1 || v.title || "",
        option2Name: src.options?.[1] || "",
        option2Value: v.option2 || "",
        option3Name: src.options?.[2] || "",
        option3Value: v.option3 || "",
        price: String(v.price || data.price || ""),
        comparePrice: String(v.comparePrice || v.compare_at_price || ""),
        sku: v.sku || "",
        available: v.available !== false
      }));
    }

    break;
  }

  return data;
}

function tryJSONLD(data) {
  document.querySelectorAll("script[type='application/ld+json']").forEach(script => {
    try {
      const raw = JSON.parse(script.textContent);
      const items = Array.isArray(raw) ? raw : (raw["@graph"] ? raw["@graph"] : [raw]);
      const p = items.find(x => x["@type"] === "Product");
      if (!p) return;

      data.title = data.title || p.name || "";
      if (!data.description && typeof p.description === "string" && hasMeaningfulHtml(p.description)) {
        data.description = getEditorReadyDescriptionHTML(p.description);
      }

      data.vendor = data.vendor || p.brand?.name || p.manufacturer?.name || "";
      data.sku = data.sku || p.sku || p.mpn || "";

      if (!data.price && p.offers) {
        const offer = Array.isArray(p.offers) ? p.offers[0] : p.offers;
        data.price = String(offer?.price || offer?.lowPrice || "");
        data.comparePrice = String(offer?.highPrice || "");
      }

      if (!data.images.length && p.image) {
        const imgs = Array.isArray(p.image) ? p.image : [p.image];
        const seen = new Set();
        data.images = imgs
          .map(i => typeof i === "string" ? i : (i.url || i.contentUrl || ""))
          .map(makeAbsoluteUrl)
          .filter(isValidCsvImageUrl)
          .filter(src => {
            const key = normalizeImageKey(src);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
      }
    } catch (_) {}
  });

  return data;
}

function tryPlatformDOM(data, platform) {
  if (!data.title) {
    const map = {
      sfcc: [".product-name", ".product-detail-name", "h1.product-name"],
      woocommerce: [".product_title", "h1.product_title"],
      magento: [".page-title .base"],
      bigcommerce: [".productView-title"],
      shopify: ["h1.product__title", ".product-single__title"]
    };

    data.title = getText([
      ...(map[platform] || []),
      "h1[itemprop='name']",
      "[data-testid='product-title']",
      "h1"
    ]);
  }

  if (!data.price) {
    const map = {
      sfcc: [".prices .price-sales", ".price-sales", ".sales .value"],
      woocommerce: [".woocommerce-Price-amount bdi", ".product-price ins .amount"],
      magento: [".price-wrapper .price", ".special-price .price"],
      bigcommerce: [".price--withoutTax"],
      shopify: ["[data-product-price]", ".product__price"]
    };

    data.price = cleanPrice(getText([
      ...(map[platform] || []),
      "[itemprop='price']",
      ".product-price",
      ".pdp-price",
      ".price"
    ]));
  }

  if (!data.sku) {
    data.sku = getText([
      "[itemprop='sku']",
      ".sku",
      ".product-sku",
      "[data-product-sku]"
    ]);
  }

  return data;
}

function tryProductOnlyDescription(data, platform) {
  const map = {
    sfcc: [".product-attributes", ".pdpTab__content", ".product-info-tabs .tab-pane"],
    woocommerce: [".woocommerce-product-details__short-description", "#tab-description"],
    magento: [".product.attribute.description .value"],
    bigcommerce: [".productView-description"],
    shopify: [".product__description", "[data-product-description]", ".product-single__description", ".rte"]
  };

  const node = getElement([
    ...(map[platform] || []),
    "[itemprop='description']",
    ".product-description",
    "#product-description"
  ]);

  if (node) data.description = extractRichDescriptionFromElement(node);
  return data;
}

function extractImages(data) {
  const scope = findBestProductScope();
  if (!scope) return data;

  const selectors = [
    ".product-gallery img",
    ".product-images img",
    ".product-thumbnails img",
    ".product-thumb img",
    ".product__media img",
    ".product__media-list img",
    ".product-single__photos img",
    ".pdp-gallery img",
    ".product-image-gallery img",
    ".productView-images img",
    ".woocommerce-product-gallery img",
    "[data-product-media] img",
    "[data-media-id] img",
    "[data-product-single-media-wrapper] img",
    "picture img"
  ];

  const collected = [];
  const seen = new Set();

  const pushImage = (img) => {
    if (!img || !scope.contains(img)) return;
    if (isIgnoredGalleryImage(img)) return;

    const src = getBestImageSrc(img);
    if (!src || !isValidCsvImageUrl(src)) return;

    const key = normalizeImageKey(src);
    if (!key || seen.has(key)) return;

    const rect = img.getBoundingClientRect();
    const w = img.naturalWidth || rect.width || 0;
    const h = img.naturalHeight || rect.height || 0;
    if (w < 120 || h < 120) return;

    seen.add(key);
    collected.push(src);
  };

  for (const sel of selectors) {
    scope.querySelectorAll(sel).forEach(pushImage);
  }

  if (collected.length) {
    const merged = [...collected, ...(data.images || [])];
    data.images = normalizeImagesForCsv(merged);
    data.image = data.images[0] || "";
  }

  return data;
}

function findBestProductScope() {
  const candidates = [
    "[itemtype*='schema.org/Product']",
    "[data-product-id]",
    "[data-product-form]",
    ".product-detail",
    ".pdp-container",
    ".product-detail-container",
    "#product-content",
    ".product-content",
    ".product.type-product",
    ".woocommerce-product",
    "div.product",
    ".product-info-main",
    ".productView",
    ".product__media-wrapper",
    ".product-single",
    ".product-section",
    ".product-page",
    ".pdp",
    "#product"
  ];

  let best = null;
  let bestScore = -1;

  for (const sel of candidates) {
    try {
      const el = document.querySelector(sel);
      if (!el) continue;

      let score = 0;
      if (el.querySelector("h1")) score += 4;
      if (el.querySelector("[itemprop='price'], .price, .product-price, [data-product-price]")) score += 4;
      if (el.querySelector("form[action*='/cart/add'], button[name='add'], [data-product-form]")) score += 5;
      if (el.querySelector(".product-gallery, .product-images, .product__media, .woocommerce-product-gallery, .productView-images")) score += 4;
      score += Math.min(el.querySelectorAll("img").length, 6);

      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    } catch (_) {}
  }

  return best;
}

function extractVariants(data) {
  if (data.variants.length > 0) return data;

  const variants = [];

  document.querySelectorAll("select[name*='attribute'], select[data-attribute_name], .variation select").forEach(select => {
    const name = (
      select.getAttribute("data-attribute_name") ||
      select.closest("tr, .form-row")?.querySelector("label, th")?.innerText ||
      select.name ||
      "Option"
    ).replace("attribute_pa_", "").replace(/_/g, " ").trim();

    select.querySelectorAll("option").forEach(opt => {
      if (!opt.value || opt.value === "") return;

      variants.push({
        option1Name: name,
        option1Value: opt.text.trim(),
        option2Name: "",
        option2Value: "",
        option3Name: "",
        option3Value: "",
        price: data.price || "",
        comparePrice: data.comparePrice || "",
        sku: "",
        available: true
      });
    });
  });

  if (variants.length) data.variants = variants;
  return data;
}

function postProcess(data) {
  data.price = cleanPrice(data.price);
  data.comparePrice = cleanPrice(data.comparePrice);
  if (data.comparePrice === data.price) data.comparePrice = "";
  data.description = getEditorReadyDescriptionHTML(data.description);
  data.images = normalizeImagesForCsv(data.images);
  data.image = data.images[0] || "";

  const seen = new Set();
  data.variants = (data.variants || []).filter(v => {
    const key = `${v.option1Value}|${v.option2Value}|${v.option3Value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(v => ({
    ...v,
    price: cleanPrice(v.price || data.price || ""),
    comparePrice: cleanPrice(v.comparePrice || data.comparePrice || "")
  }));

  return data;
}

function extractDescriptionFromAnySource(src) {
  const htmlCandidates = [
    src.body_html,
    src.descriptionHtml,
    src.descriptionhtml,
    src.longDescriptionHtml,
    src.longdescriptionhtml,
    src.content,
    src.html
  ];

  for (const candidate of htmlCandidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return getEditorReadyDescriptionHTML(candidate);
    }
  }

  return "";
}

function hasMeaningfulHtml(value) {
  if (typeof value !== "string") return false;
  const clean = value.trim();
  if (!clean) return false;
  return /<(p|br|ul|ol|li|strong|b|em|i|u|h1|h2|h3|div|span|a)/i.test(clean);
}

function extractRichDescriptionFromElement(el) {
  if (!el) return "";
  const clone = el.cloneNode(true);
  clone.querySelectorAll("script, style, noscript, iframe, svg, form, button").forEach(n => n.remove());
  return getEditorReadyDescriptionHTML(clone.innerHTML);
}

function getEditorReadyDescriptionHTML(html) {
  if (!html || typeof html !== "string") return "";
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html.trim();
  wrapper.querySelectorAll("script, style, noscript, iframe, svg, form, button").forEach(n => n.remove());
  return wrapper.innerHTML.trim();
}

function makeAbsoluteUrl(url) {
  if (!url) return "";
  try {
    return new URL(url, window.location.origin).href;
  } catch {
    return "";
  }
}

function isValidCsvImageUrl(url) {
  if (!url) return false;
  const absolute = makeAbsoluteUrl(url);
  if (!absolute) return false;
  if (!/^https?:/i.test(absolute)) return false;
  if (/^data:/i.test(absolute)) return false;
  if (/^blob:/i.test(absolute)) return false;

  const lower = absolute.toLowerCase();
  const blocked = [
    ".svg", "javascript:", "base64,", "icon", "logo", "banner", "sprite",
    "placeholder", "no-image", "noimage", "whatsapp", "facebook", "instagram",
    "twitter", "tiktok", "share", "social", "payment", "badge", "trust",
    "arrow", "close", "menu", "search", "cart", "wishlist", "loader",
    "loading", "spinner", "blank.gif", "transparent", "1x1", "ui"
  ];

  return !blocked.some(b => lower.includes(b));
}

function normalizeImagesForCsv(images) {
  const seen = new Set();
  return (images || [])
    .map(makeAbsoluteUrl)
    .filter(isValidCsvImageUrl)
    .filter(url => {
      const key = url.toLowerCase().split("?")[0];
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function getMeta(name) {
  return (
    document.querySelector(`meta[property="${name}"]`)?.content?.trim() ||
    document.querySelector(`meta[name="${name}"]`)?.content?.trim() ||
    ""
  );
}

function getText(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      const txt = el?.innerText?.trim() || el?.textContent?.trim();
      if (txt) return txt;
    } catch (_) {}
  }
  return "";
}

function getElement(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el) return el;
    } catch (_) {}
  }
  return null;
}

function getBestImageSrc(img) {
  if (!img) return "";

  const srcsetToBest = (value) => {
    if (!value) return "";
    const parts = value
      .split(",")
      .map(x => x.trim())
      .map(item => {
        const [url, size] = item.split(/\s+/);
        const width = parseInt((size || "").replace(/[^\d]/g, ""), 10) || 0;
        return { url, width };
      })
      .filter(x => x.url);

    if (!parts.length) return "";
    parts.sort((a, b) => b.width - a.width);
    return parts[0].url || "";
  };

  const candidates = [
    img.getAttribute("data-zoom-image"),
    img.getAttribute("data-large"),
    img.getAttribute("data-full"),
    img.getAttribute("data-original"),
    img.getAttribute("data-srcset") ? srcsetToBest(img.getAttribute("data-srcset")) : "",
    img.getAttribute("data-src"),
    img.getAttribute("data-lazy-src"),
    img.getAttribute("data-lazy"),
    img.getAttribute("data-image"),
    img.getAttribute("data-flickity-lazyload"),
    img.getAttribute("srcset") ? srcsetToBest(img.getAttribute("srcset")) : "",
    img.currentSrc,
    img.src
  ].filter(Boolean);

  for (const candidate of candidates) {
    const absolute = makeAbsoluteUrl(String(candidate).startsWith("//") ? "https:" + candidate : candidate);
    if (absolute && isValidCsvImageUrl(absolute)) return absolute;
  }

  return "";
}

function cleanPrice(raw) {
  if (!raw || raw === "undefined") return "";
  const stripped = String(raw).replace(/[^\d.,]/g, "");
  if (!stripped) return "";

  const commaIdx = stripped.lastIndexOf(",");
  const dotIdx = stripped.lastIndexOf(".");
  let normalized = stripped;

  if (commaIdx > -1 && dotIdx === -1) {
    const afterComma = stripped.length - commaIdx - 1;
    normalized = afterComma === 3 ? stripped.replace(/,/g, "") : stripped.replace(",", ".");
  } else {
    normalized = stripped.replace(/,(?=\d{3})/g, "");
  }

  const match = normalized.match(/\d+(\.\d+)?/);
  return match ? parseFloat(match[0]).toFixed(2) : "";
}

function normalizeShopifyPrice(v) {
  const num = parseFloat(v);
  if (Number.isNaN(num)) return "";
  return num > 999 ? (num / 100).toFixed(2) : num.toFixed(2);
}

function normalizeImageKey(src) {
  try {
    const url = new URL(src, location.origin);
    let pathname = url.pathname.toLowerCase();

    pathname = pathname
      .replace(/_(\d{2,4}x\d{2,4}|small|medium|large|grande|compact|master)(?=\.(jpg|jpeg|png|webp))/i, "")
      .replace(/-\d+x\d+(?=\.(jpg|jpeg|png|webp))/i, "");

    const filename = pathname.split("/").pop();
    return filename || pathname;
  } catch {
    return String(src).split("?")[0].toLowerCase();
  }
}

function isIgnoredGalleryImage(img) {
  if (!img) return true;
  if (img.closest(".slick-cloned, .swiper-slide-duplicate")) return true;

  const src = (getBestImageSrc(img) || "").toLowerCase();
  if (!src) return true;

  const rect = img.getBoundingClientRect();
  const width = img.naturalWidth || rect.width || 0;
  const height = img.naturalHeight || rect.height || 0;
  if (width < 40 || height < 40) return true;

  const alt = (img.getAttribute("alt") || "").toLowerCase();
  const cls = (img.className || "").toString().toLowerCase();

  const blocked = [
    "logo", "icon", "placeholder", "avatar", "payment", "trust", "badge", "social",
    "facebook", "instagram", "twitter", "whatsapp", "tiktok", "youtube",
    "arrow", "close", "search", "menu", "cart", "wishlist", "loader", "spinner", "blank.gif"
  ];

  return blocked.some(b => src.includes(b) || alt.includes(b) || cls.includes(b));
}
