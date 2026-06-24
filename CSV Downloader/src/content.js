chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.type === "autoExtract") {
    extractProduct().then(data => sendResponse(data));
    return true;
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// PLATFORM DETECTION
// ═══════════════════════════════════════════════════════════════════════════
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

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════
async function extractProduct() {
  const platform = detectPlatform();
  console.log("[SAI] Platform:", platform);

  let data = {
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

  data = await tryShopifyAPI(data);
  data = tryGTMDataLayer(data);
  data = tryWindowObjects(data);
  data = tryJSONLD(data);
  data = tryMetaTags(data);
  data = tryPlatformDOM(data, platform);
  data = tryGenericDOM(data);
  data = extractImages(data, platform);
  data = extractVariants(data, platform);
  data = postProcess(data);

  return [data];
}

// ═══════════════════════════════════════════════════════════════════════════
// SHOPIFY .JSON API
// ═══════════════════════════════════════════════════════════════════════════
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

    if (!data.description && p.body_html) {
      data.description = getEditorReadyDescriptionHTML(p.body_html);
    }

    data.vendor = p.vendor || data.vendor || "";
    data.productType = p.product_type || data.productType || "";
    data.tags = Array.isArray(p.tags) ? p.tags.join(",") : (p.tags || data.tags || "");
    data = detectShopifyCategory(data, p);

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

    console.log("[SAI] ✅ Shopify API");
  } catch (e) {
    console.warn("[SAI] Shopify API failed:", e);
  }

  return data;
}

function normalizeShopifyPrice(v) {
  const num = parseFloat(v);
  if (Number.isNaN(num)) return "";
  return num > 999 ? (num / 100).toFixed(2) : num.toFixed(2);
}

// ═══════════════════════════════════════════════════════════════════════════
// GTM DATALAYER
// ═══════════════════════════════════════════════════════════════════════════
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

      if (data.title) {
        console.log("[SAI] ✅ GTM dataLayer:", data.title);
        break;
      }
    }
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// WINDOW OBJECTS
// ═══════════════════════════════════════════════════════════════════════════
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
    window.digitalData?.product?.[0]?.productInfo,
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
    data = detectShopifyCategory(data, src);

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

    console.log("[SAI] ✅ Window object:", name);
    break;
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// JSON-LD
// ═══════════════════════════════════════════════════════════════════════════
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
    } catch (e) {}
  });

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// META TAGS
// ═══════════════════════════════════════════════════════════════════════════
function tryMetaTags(data) {
  if (!data.title)
    data.title = getMeta("og:title") || getMeta("twitter:title") || document.title || "";

  if (!data.description) {
    const metaDesc = getMeta("og:description") || getMeta("twitter:description") || "";
    if (metaDesc && hasMeaningfulHtml(metaDesc)) {
      data.description = getEditorReadyDescriptionHTML(metaDesc);
    }
  }

  if (!data.price)
    data.price = getMeta("product:price:amount") || getMeta("og:price:amount") || "";

  if (!data.vendor)
    data.vendor = getMeta("og:site_name") || getMeta("application-name") || "";

  const ogImg = makeAbsoluteUrl(getMeta("og:image"));
  if (ogImg && isValidCsvImageUrl(ogImg)) {
    const existing = new Set(data.images.map(normalizeImageKey));
    const key = normalizeImageKey(ogImg);
    if (key && !existing.has(key)) data.images.push(ogImg);
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// PLATFORM DOM
// ═══════════════════════════════════════════════════════════════════════════
function tryPlatformDOM(data, platform) {
  if (!data.title) {
    const map = {
      sfcc: [".product-name", ".product-detail-name", "h1.product-name"],
      woocommerce: [".product_title", "h1.product_title"],
      magento: [".page-title .base"],
      bigcommerce: [".productView-title"],
      shopify: ["h1.product__title", ".product-single__title"],
    };

    data.title = getText([
      ...(map[platform] || []),
      "h1[itemprop='name']",
      "[data-testid='product-title']",
      "h1"
    ]);
  }

  if (!data.description) {
    const map = {
      sfcc: [
        "[class*='description']",
        ".product-attributes",
        "#tab1 .tab-pane-content",
        ".description-and-detail .content",
        ".pdpTab__content",
        ".product-info-tabs .tab-pane",
      ],
      woocommerce: [
        ".woocommerce-product-details__short-description",
        "#tab-description"
      ],
      magento: [".product.attribute.description .value"],
      bigcommerce: [".productView-description"],
      shopify: [
        ".product__description",
        "[data-product-description]",
        ".rte",
        ".product-single__description",
        ".tabs__content",
        ".accordion__content"
      ],
    };

    const node = getElement([
      ...(map[platform] || []),
      "[itemprop='description']",
      ".product-description",
      ".product__description",
      "#product-description",
      ".description",
      ".rte",
      "[data-description]",
      "[data-product-description]",
      "[class*='product-description']"
    ]);

    if (node) {
      data.description = extractRichDescriptionFromElement(node);
    }
  }

  if (!data.price) {
    const map = {
      sfcc: [".prices .price-sales", ".prices .sales", ".price-sales", ".sales .value", ".prices"],
      woocommerce: [".woocommerce-Price-amount bdi", ".product-price ins .amount"],
      magento: [".price-wrapper .price", ".special-price .price"],
      bigcommerce: [".price--withoutTax"],
      shopify: ["[data-product-price]", ".product__price"],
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
    const map = {
      sfcc: [".product-id", ".product-number span", "#product-content .product-id"],
      woocommerce: [".sku", ".product_meta .sku"],
      magento: [".product.attribute.sku .value"],
      bigcommerce: ["[data-product-sku]"],
      shopify: [".product__sku", "[data-product-sku]"],
    };

    data.sku = getText([...(map[platform] || []), "[itemprop='sku']", ".product-sku"]);

    if (!data.sku) {
      const match = document.body.innerText.match(
        /(?:SKU|Item\s*#|Style\s*#|Product\s*Code)[:\s#]+([A-Z0-9_\-]{3,30})/i
      );
      if (match) data.sku = match[1].trim();
    }
  }

  if (!data.vendor) {
    data.vendor =
      getText(["[itemprop='brand']", ".product-brand", ".vendor", ".brand"]) ||
      (() => {
        try {
          const h = new URL(window.location.href).hostname.replace(/^www\./, "").split(".")[0];
          return h.charAt(0).toUpperCase() + h.slice(1);
        } catch {
          return "";
        }
      })();
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// GENERIC DOM
// ═══════════════════════════════════════════════════════════════════════════
function tryGenericDOM(data) {
  if (!data.title) data.title = getText(["h1", ".title", ".name"]);

  if (!data.description) {
    const node = getElement([
      "main .description",
      "main [class*='description']",
      "article .description",
      "main .product-description",
      "article",
      ".rte",
      "[data-description]",
      "[class*='product-description']",
      ".tabs__content",
      ".accordion__content"
    ]);

    if (node) {
      data.description = extractRichDescriptionFromElement(node);
    }
  }

  if (!data.price)
    data.price = cleanPrice(getText(["[class*='price']", "[id*='price']", "[data-price]"]));

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// IMAGE EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════
function extractImages(data, platform) {
  const scope = findBestProductScope();
  if (!scope) return data;

  const selectors = [
    ".product-gallery img",
    ".product-images img",
    ".product-thumbnails img",
    ".product-thumb img",
    ".thumbs img",
    ".thumbnails img",
    ".product__media img",
    ".product__media-list img",
    ".product__media-wrapper img",
    ".product-single__photos img",
    ".product-single__thumbnails img",
    ".pdp-gallery img",
    ".product-image-gallery img",
    ".productView-images img",
    ".woocommerce-product-gallery img",
    ".woocommerce-product-gallery__wrapper img",
    ".swiper-slide img",
    ".slick-slide img",
    ".splide__slide img",
    "[data-product-images] img",
    "[data-thumbnail] img",
    "[data-product-media] img",
    "[data-media-id] img",
    "[data-product-single-media-wrapper] img",
    "[data-product-single-thumbnail] img",
    "img.image-magnify-hover",
    "img.global-media-settings",
    "picture img"
  ];

  const collected = [];
  const seen = new Set();

  const pushImage = (img) => {
    if (!img || isIgnoredGalleryImage(img)) return;

    const src = getBestImageSrc(img);
    if (!src || !isValidCsvImageUrl(src)) return;

    const key = normalizeImageKey(src);
    if (!key || seen.has(key)) return;

    const rect = img.getBoundingClientRect();
    const w = img.naturalWidth || rect.width || 0;
    const h = img.naturalHeight || rect.height || 0;

    if (w < 80 || h < 80) return;

    seen.add(key);
    collected.push(src);
  };

  for (const sel of selectors) {
    scope.querySelectorAll(sel).forEach(pushImage);
  }

  if (!collected.length) {
    scope.querySelectorAll("img").forEach(pushImage);
  }

  if (!collected.length && data.images.length) {
    data.images = normalizeImagesForCsv(data.images);
    data.image = data.images[0] || "";
    return data;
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
    ".product-detail",
    ".pdp-container",
    ".product-detail-container",
    "#product-content",
    ".product-content",
    "[data-product-id]",
    ".product.type-product",
    ".woocommerce-product-gallery",
    ".woocommerce-product",
    "div.product",
    ".product-info-main",
    ".productView",
    ".product__media-wrapper",
    ".product-single",
    ".product-section",
    ".product-page",
    ".pdp",
    "#product",
    "[itemtype*='schema.org/Product']",
    "main .product",
    "main"
  ];

  let best = null;
  let bestScore = -1;

  for (const sel of candidates) {
    try {
      const el = document.querySelector(sel);
      if (!el) continue;

      let score = 0;
      if (el.querySelector("h1")) score += 3;
      if (el.querySelector(".product-gallery, .product-images, .product-thumbnails, .product__media, .swiper, .slick-slider, .splide, .woocommerce-product-gallery")) score += 5;
      score += Math.min(el.querySelectorAll("img").length, 10);
      if (el.querySelector("[data-product-media], [data-media-id], [data-product-single-media-wrapper]")) score += 4;

      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    } catch (e) {}
  }

  return best || document.querySelector("main") || document;
}

// ═══════════════════════════════════════════════════════════════════════════
// VARIANT EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════
function extractVariants(data, platform) {
  if (data.variants.length > 0) return data;

  const variants = [];

  if (platform === "sfcc") {
    const seen = new Set();

    document.querySelectorAll("input[data-attr-value]").forEach(input => {
      const attrCode = input.getAttribute("data-attr-value");
      const displayVal = input.id || attrCode;
      if (!attrCode || !displayVal) return;
      if (seen.has(displayVal)) return;
      seen.add(displayVal);

      variants.push({
        option1Name: "Size",
        option1Value: displayVal,
        option2Name: "",
        option2Value: "",
        option3Name: "",
        option3Value: "",
        price: data.price || "",
        comparePrice: data.comparePrice || "",
        sku: "",
        available: !input.classList.contains("not-available") && !input.disabled
      });
    });

    if (variants.length > 0) {
      data.variants = variants;
      return data;
    }
  }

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

  if (variants.length) {
    data.variants = variants;
    return data;
  }

  const swatchSelectors = [
    "[data-option-value]",
    "[data-variant-option]",
    ".swatch-element",
    ".variant-swatch",
    "ul.size li a",
    ".size-btn",
    ".size-option",
    ".product-variants button",
    "[data-size]",
    ".color-swatch",
    ".swatches li a"
  ];

  for (const sel of swatchSelectors) {
    const els = document.querySelectorAll(sel);
    if (!els.length) continue;

    els.forEach(el => {
      const container = el.closest("[class*='option'], [class*='variant'], fieldset, .attribute");
      const name = container?.querySelector("label, legend, [class*='title']")?.innerText?.split("\n")?.[0]?.trim() || "Option";

      const val =
        el.getAttribute("data-option-value") ||
        el.getAttribute("data-value") ||
        el.getAttribute("title") ||
        el.innerText?.trim();

      if (!val || val.length > 30) return;
      if (["select", "choose", "--"].some(s => val.toLowerCase().includes(s))) return;

      variants.push({
        option1Name: name,
        option1Value: val,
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

    if (variants.length > 1) break;
  }

  if (variants.length) {
    data.variants = variants;
    return data;
  }

  document.querySelectorAll("input[type='radio'][name*='size'], input[type='radio'][name*='color'], input[type='radio'][name*='variant']").forEach(input => {
    const label = document.querySelector(`label[for='${input.id}']`);
    const val = label?.innerText?.trim() || input.value;
    const name = input.name.replace(/attribute_|pa_/g, "").replace(/_/g, " ") || "Option";

    if (val) {
      variants.push({
        option1Name: name,
        option1Value: val,
        option2Name: "",
        option2Value: "",
        option3Name: "",
        option3Value: "",
        price: data.price || "",
        comparePrice: data.comparePrice || "",
        sku: "",
        available: true
      });
    }
  });

  data.variants = variants;
  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// POST PROCESS
// ═══════════════════════════════════════════════════════════════════════════
function postProcess(data) {
  if (data.title) {
    data.title = data.title
      .split(/\s*[\|–—]\s*/)[0]
      .replace(/\s+[A-Z]{2,4}\d{2}[A-Z]{2,}\d{3,}[A-Z]?\b.*/i, "")
      .replace(/\s+Sapphire\s+PK\s*$/i, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  data.price = cleanPrice(data.price);
  data.comparePrice = cleanPrice(data.comparePrice);
  if (data.comparePrice === data.price) data.comparePrice = "";

  data.description = getEditorReadyDescriptionHTML(data.description);
  data = tryCategoryFromBreadcrumbs(data);

  if (!data.category) {
    const mapped = mapToShopifyTaxonomy({
      title: data.title,
      productType: data.productType,
      tags: data.tags,
      collections: data.collections
    });
    data.category = mapped || "";
  }

  if (!data.categoryPath && data.category) {
    data.categoryPath = data.category;
  }

  data.images = normalizeImagesForCsv(data.images);
  data.image = data.images[0] || "";

  const seen = new Set();
  data.variants = data.variants
    .filter(v => {
      const key = `${v.option1Value}|${v.option2Value}|${v.option3Value}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(v => ({
      ...v,
      price: v.price || data.price || "",
      comparePrice: v.comparePrice || data.comparePrice || ""
    }));

  console.log("[SAI] ✅ Final:", {
    title: data.title,
    price: data.price,
    sku: data.sku,
    vendor: data.vendor,
    productType: data.productType,
    category: data.category,
    categoryPath: data.categoryPath,
    collections: data.collections,
    images: data.images.length,
    variants: data.variants.map(v => v.option1Value).join(", "),
    hasDesc: !!data.description,
    descriptionPreview: data.description.slice(0, 300)
  });

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// DESCRIPTION HELPERS
// ═══════════════════════════════════════════════════════════════════════════
function extractDescriptionFromAnySource(src) {
  const htmlCandidates = [
    src.body_html,
    src.descriptionHtml,
    src.description_html,
    src.longDescriptionHtml,
    src.long_description_html,
    src.content,
    src.html
  ];

  for (const candidate of htmlCandidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return getEditorReadyDescriptionHTML(candidate);
    }
  }

  const richCandidates = [
    src.richText,
    src.rich_text,
    src.descriptionRichText,
    src.metafield?.value,
    src.metafields?.description?.value
  ];

  for (const candidate of richCandidates) {
    if (typeof candidate === "string" && candidate.trim() && /<[a-z][\s\S]*>/i.test(candidate)) {
      return getEditorReadyDescriptionHTML(candidate);
    }

    const html = renderStructuredRichText(candidate);
    if (html && html.trim()) {
      return getEditorReadyDescriptionHTML(html);
    }
  }

  return "";
}

function hasMeaningfulHtml(value) {
  if (typeof value !== "string") return false;
  const clean = value.trim();
  if (!clean) return false;
  return /<(p|br|ul|ol|li|strong|b|em|i|u|h1|h2|h3|h4|h5|h6|div|span|a)\b/i.test(clean);
}

function extractRichDescriptionFromElement(el) {
  if (!el) return "";
  const clone = el.cloneNode(true);
  clone.querySelectorAll("script, style, noscript, iframe, svg, form, button").forEach(n => n.remove());
  return getEditorReadyDescriptionHTML(clone.innerHTML || "");
}

function getEditorReadyDescriptionHTML(html) {
  if (!html || typeof html !== "string") return "";

  const wrapper = document.createElement("div");
  wrapper.innerHTML = html.trim();

  wrapper.querySelectorAll("script, style, noscript, iframe, svg, form, button").forEach(n => n.remove());

  const allowedTags = new Set([
    "p", "br", "strong", "b", "em", "i", "u", "s", "sub", "sup",
    "ul", "ol", "li",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "blockquote", "pre", "code",
    "a",
    "span", "div"
  ]);

  wrapper.querySelectorAll("*").forEach(node => {
    const tag = node.tagName.toLowerCase();

    if (!allowedTags.has(tag)) {
      node.replaceWith(...Array.from(node.childNodes));
      return;
    }

    [...node.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();

      if (name.startsWith("on") || name === "style" || name === "class" || name.startsWith("data-")) {
        node.removeAttribute(attr.name);
        return;
      }

      if (tag === "a") {
        if (!["href", "title", "target", "rel"].includes(name)) {
          node.removeAttribute(attr.name);
        } else if (name === "href") {
          const href = (attr.value || "").trim();
          if (!/^(https?:|mailto:|tel:|\/|#)/i.test(href)) node.removeAttribute("href");
        }
      } else {
        node.removeAttribute(attr.name);
      }
    });
  });

  normalizeDescriptionTree(wrapper);
  removeEmptyDescriptionNodes(wrapper);

  return wrapper.innerHTML.trim();
}

function normalizeDescriptionTree(root) {
  const topNodes = Array.from(root.childNodes);

  for (const node of topNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.replace(/\s+/g, " ").trim();
      if (!text) {
        node.remove();
        continue;
      }
      const p = document.createElement("p");
      p.textContent = text;
      node.replaceWith(p);
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) continue;

    const tag = node.tagName.toLowerCase();

    if (tag === "div") {
      const hasBlockChild = Array.from(node.children).some(child =>
        ["p", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre"].includes(child.tagName.toLowerCase())
      );

      if (!hasBlockChild) {
        const html = node.innerHTML.trim();
        const p = document.createElement("p");
        p.innerHTML = html;
        node.replaceWith(p);
      }
    }

    if (tag === "span" && root === node.parentElement) {
      const p = document.createElement("p");
      p.innerHTML = node.innerHTML;
      node.replaceWith(p);
    }
  }

  root.querySelectorAll("div").forEach(div => {
    const parentTag = div.parentElement?.tagName?.toLowerCase() || "";
    if (["li", "blockquote"].includes(parentTag)) return;

    const hasBlockChild = Array.from(div.children).some(child =>
      ["p", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre"].includes(child.tagName.toLowerCase())
    );

    if (!hasBlockChild) {
      const p = document.createElement("p");
      p.innerHTML = div.innerHTML;
      div.replaceWith(p);
    }
  });

  root.querySelectorAll("p").forEach(p => {
    const html = p.innerHTML
      .replace(/(<br>\s*){3,}/gi, "<br><br>")
      .trim();
    p.innerHTML = html;
  });
}

function removeEmptyDescriptionNodes(root) {
  root.querySelectorAll("*").forEach(node => {
    const tag = node.tagName.toLowerCase();
    if (tag === "br") return;

    const text = node.textContent.replace(/\s+/g, " ").trim();
    const hasMeaningfulChildren = node.querySelector("br, ul, ol, li, table, blockquote, pre");

    if (!text && !hasMeaningfulChildren) {
      node.remove();
    }
  });
}

function textToParagraphHTML(text) {
  const clean = String(text || "").replace(/\r/g, "").trim();
  if (!clean) return "";

  const blocks = clean.split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
  if (!blocks.length) return "";

  return blocks.map(block => {
    const lines = block.split("\n").map(x => x.trim()).filter(Boolean);

    const isUl = lines.length > 1 && lines.every(line => /^[-*•]\s+/.test(line));
    if (isUl) {
      return `<ul>${lines.map(line => `<li>${escapeHtml(line.replace(/^[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
    }

    const isOl = lines.length > 1 && lines.every(line => /^\d+\.\s+/.test(line));
    if (isOl) {
      return `<ol>${lines.map(line => `<li>${escapeHtml(line.replace(/^\d+\.\s+/, ""))}</li>`).join("")}</ol>`;
    }

    return `<p>${lines.map(escapeHtml).join("<br>")}</p>`;
  }).join("");
}

function renderStructuredRichText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(renderStructuredRichText).join("");
  if (typeof node !== "object") return "";

  if (node.type === "root" && Array.isArray(node.children)) {
    return node.children.map(renderStructuredRichText).join("");
  }

  if (node.children && Array.isArray(node.children) && !node.type) {
    return node.children.map(renderStructuredRichText).join("");
  }

  if (node.type === "paragraph") return `<p>${renderStructuredRichText(node.children || [])}</p>`;

  if (node.type === "heading") {
    const level = Math.min(Math.max(Number(node.level || 2), 1), 6);
    return `<h${level}>${renderStructuredRichText(node.children || [])}</h${level}>`;
  }

  if (node.type === "list") {
    const tag = String(node.listType || "").toLowerCase() === "ordered" ? "ol" : "ul";
    return `<${tag}>${renderStructuredRichText(node.children || [])}</${tag}>`;
  }

  if (node.type === "list-item" || node.type === "list_item") {
    return `<li>${renderStructuredRichText(node.children || [])}</li>`;
  }

  if (node.type === "link") {
    const href = escapeHtml(node.url || node.href || "#");
    return `<a href="${href}">${renderStructuredRichText(node.children || [])}</a>`;
  }

  if (node.type === "text") {
    let value = escapeHtml(node.value ?? node.text ?? "");
    if (node.bold) value = `<strong>${value}</strong>`;
    if (node.italic) value = `<em>${value}</em>`;
    if (node.underline) value = `<u>${value}</u>`;
    return value;
  }

  if (Array.isArray(node.children)) {
    return node.children.map(renderStructuredRichText).join("");
  }

  return "";
}

// ═══════════════════════════════════════════════════════════════════════════
// SHOPIFY CATEGORY DETECTION
// ═══════════════════════════════════════════════════════════════════════════
function detectShopifyCategory(data, product = null) {
  if (!isShopifyStore()) return data;

  const taxonomyCandidates = [
    product?.category,
    product?.category_name,
    product?.categoryName,
    product?.taxonomy_category,
    product?.taxonomyCategory,
    product?.standardizedProductType,
    window.meta?.product?.category,
    window.meta?.product?.taxonomy_category,
    window.__NEXT_DATA__?.props?.pageProps?.product?.category,
    window.__INITIAL_STATE__?.product?.category
  ];

  for (const item of taxonomyCandidates) {
    const normalized = normalizeShopifyCategoryValue(item);
    if (normalized.name) {
      data.category = data.category || normalized.path || normalized.name;
      data.categoryPath = data.categoryPath || normalized.path || normalized.name;
      return data;
    }
  }

  const productTypeCandidates = [
    product?.product_type,
    product?.productType,
    product?.type,
    data.productType,
    window.meta?.product?.type,
    window.ShopifyAnalytics?.meta?.product?.productType
  ].filter(Boolean);

  if (!data.productType && productTypeCandidates.length) {
    data.productType = String(productTypeCandidates[0]).trim();
  }

  const collectionCandidates = [
    ...(Array.isArray(product?.collections) ? product.collections : []),
    ...(Array.isArray(window.meta?.product?.collections) ? window.meta.product.collections : [])
  ].map(c => typeof c === "string" ? c : (c?.title || c?.name || c?.handle || ""))
   .filter(Boolean);

  if (collectionCandidates.length) {
    data.collections = uniqueStrings([...(data.collections || []), ...collectionCandidates]);
  }

  const mapped = mapToShopifyTaxonomy({
    title: data.title,
    productType: data.productType,
    tags: data.tags,
    collections: data.collections
  });

  if (mapped) {
    data.category = mapped;
    data.categoryPath = mapped;
    return data;
  }

  return data;
}

function normalizeShopifyCategoryValue(value) {
  if (!value) return { name: "", path: "" };

  if (typeof value === "string") {
    const clean = value.trim();
    return {
      name: clean.split(">").pop()?.trim() || clean,
      path: clean
    };
  }

  if (typeof value === "object") {
    const path = value.full_name || value.fullName || value.path || value.breadcrumb || value.category || value.name || "";
    const name = value.name || value.label || (typeof path === "string" ? path.split(">").pop()?.trim() : "");
    return {
      name: String(name || "").trim(),
      path: String(path || name || "").trim()
    };
  }

  return { name: "", path: "" };
}

function mapToShopifyTaxonomy({ title = "", productType = "", tags = "", collections = [] }) {
  const haystack = [title, productType, tags, ...(collections || [])].join(" ").toLowerCase();

  const rules = [
    { match: ["co ord", "co-ord", "coord", "2 piece", "two piece", "matching set", "co ord set"], category: "Apparel & Accessories > Clothing > Clothing Sets" },
    { match: ["t shirt", "tee", "tees"], category: "Apparel & Accessories > Clothing > Shirts & Tops" },
    { match: ["shirt", "top", "tops", "blouse", "kurti", "kurta"], category: "Apparel & Accessories > Clothing > Shirts & Tops" },
    { match: ["hoodie", "sweatshirt"], category: "Apparel & Accessories > Clothing > Shirts & Tops" },
    { match: ["dress", "maxi", "midi dress", "gown"], category: "Apparel & Accessories > Clothing > Dresses" },
    { match: ["trouser", "trousers", "pants", "pant", "bottom"], category: "Apparel & Accessories > Clothing > Pants" },
    { match: ["jean", "jeans", "denim"], category: "Apparel & Accessories > Clothing > Pants" },
    { match: ["shorts"], category: "Apparel & Accessories > Clothing > Shorts" },
    { match: ["skirt"], category: "Apparel & Accessories > Clothing > Skirts" },
    { match: ["abaya", "kaftan"], category: "Apparel & Accessories > Clothing" },
    { match: ["dupatta", "shawl", "scarf", "stole"], category: "Apparel & Accessories > Clothing Accessories > Scarves & Shawls" },
    { match: ["jacket", "coat", "blazer"], category: "Apparel & Accessories > Clothing > Outerwear" },
    { match: ["suit", "3 piece", "three piece"], category: "Apparel & Accessories > Clothing" },
    { match: ["shoes", "sneakers", "heels", "sandals", "slippers", "loafer"], category: "Apparel & Accessories > Shoes" },
    { match: ["bag", "handbag", "purse", "wallet"], category: "Apparel & Accessories > Handbags, Wallets & Cases" },
    { match: ["ring", "necklace", "earring", "bracelet", "jewelry", "jewellery"], category: "Apparel & Accessories > Jewelry" },
    { match: ["perfume", "fragrance", "body mist"], category: "Health & Beauty > Personal Care > Cosmetics > Perfume & Cologne" },
    { match: ["serum", "cleanser", "moisturizer", "moisturiser", "face wash", "cream"], category: "Health & Beauty > Personal Care > Cosmetics > Skin Care" },
    { match: ["lipstick", "foundation", "makeup", "blush"], category: "Health & Beauty > Personal Care > Cosmetics" }
  ];

  for (const rule of rules) {
    if (rule.match.some(keyword => haystack.includes(keyword))) {
      return rule.category;
    }
  }

  return "";
}

function tryCategoryFromBreadcrumbs(data) {
  if (data.category) return data;

  const links = Array.from(document.querySelectorAll(".breadcrumb a, nav[aria-label='breadcrumb'] a, .breadcrumbs a, .breadcrumb-item a"));
  const names = links
    .map(a => a.textContent?.trim())
    .filter(Boolean)
    .filter(t => !/^home$/i.test(t));

  if (names.length) {
    data.collections = uniqueStrings([...(data.collections || []), ...names]);

    const mapped = mapToShopifyTaxonomy({
      title: data.title,
      productType: data.productType,
      tags: data.tags,
      collections: names
    });

    data.category = data.category || mapped || names[names.length - 1];
    data.categoryPath = data.categoryPath || mapped || names.join(" > ");
  }

  return data;
}

// ═══════════════════════════════════════════════════════════════════════════
// CSV SAFE IMAGE URL HELPERS
// ═══════════════════════════════════════════════════════════════════════════
function makeAbsoluteUrl(url) {
  if (!url) return "";
  try {
    return new URL(url, window.location.origin).href;
  } catch (e) {
    return "";
  }
}

function isValidCsvImageUrl(url) {
  if (!url) return false;

  const absolute = makeAbsoluteUrl(url);
  if (!absolute) return false;
  if (!/^https?:\/\//i.test(absolute)) return false;
  if (/^data:/i.test(absolute)) return false;
  if (/^blob:/i.test(absolute)) return false;

  const lower = absolute.toLowerCase();
  const blocked = [
    ".svg",
    "javascript:",
    "base64,",
    "/icon", "/icons/", "icon-", "-icon.",
    "/logo", "logo-", "-logo.", "logo.",
    "banner", "sprite", "placeholder", "no-image", "noimage",
    "whatsapp", "facebook", "instagram", "twitter", "tiktok",
    "share", "social", "payment", "badge", "trust",
    "flag-", "/flags/", "arrow", "close", "menu", "search",
    "cart", "wishlist",
    "loader", "loading", "spinner",
    "blank.gif", "transparent", "1x1",
    "/ui/", "/static/ui/", "/assets/icons"
  ];

  if (blocked.some(b => lower.includes(b))) return false;
  return true;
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

// ═══════════════════════════════════════════════════════════════════════════
// BASIC UTILITIES
// ═══════════════════════════════════════════════════════════════════════════
function getMeta(name) {
  return (
    document.querySelector(`meta[property='${name}']`)?.content?.trim() ||
    document.querySelector(`meta[name='${name}']`)?.content?.trim() ||
    ""
  );
}

function getText(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      const txt = el?.innerText?.trim() || el?.textContent?.trim();
      if (txt) return txt;
    } catch (e) {}
  }
  return "";
}

function getElement(selectors) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el) return el;
    } catch (e) {}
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
    if (absolute && isValidCsvImageUrl(absolute)) {
      return absolute;
    }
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

function normalizeImageKey(src) {
  try {
    const url = new URL(src, location.origin);
    let pathname = url.pathname.toLowerCase();

    pathname = pathname
      .replace(/_(\d{2,4}x\d{2,4}|small|medium|large|grande|compact|master)(?=\.(jpg|jpeg|png|webp))/i, "")
      .replace(/-\d+x\d+(?=\.(jpg|jpeg|png|webp))/i, "");

    const filename = pathname.split("/").pop();
    return filename || pathname;
  } catch (e) {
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
    "logo", "icon", "placeholder", "avatar",
    "payment", "trust", "badge", "social",
    "facebook", "instagram", "twitter", "whatsapp", "tiktok", "youtube",
    "arrow", "close", "search", "menu", "cart", "wishlist",
    "loader", "spinner", "blank.gif"
  ];

  if (blocked.some(b => src.includes(b) || alt.includes(b) || cls.includes(b))) return true;

  return false;
}

// ═══════════════════════════════════════════════════════════════════════════
// SHARED HELPERS
// ═══════════════════════════════════════════════════════════════════════════
function uniqueStrings(arr) {
  return [...new Set((arr || []).filter(Boolean).map(v => String(v).trim()))];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
