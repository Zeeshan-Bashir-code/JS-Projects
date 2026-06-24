const STATE_KEY = "sai_fast_scrape_state";

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true
  }).catch(console.error);
});

chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true
  }).catch(console.error);
});

function createDefaultState() {
  return {
    running: false,
    stopped: false,
    lockedTabId: null,
    startUrl: "",
    baseUrl: "",
    domain: "",
    mode: "",
    queue: [],
    visited: [],
    products: [],
    processed: 0,
    success: 0,
    failed: 0,
    totalDiscovered: 0,
    startedAt: null,
    finishedAt: null,
    currentUrl: "",
    errors: []
  };
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.type === "startFastScrape") {
    startFastScrape(req.tabId).then(sendResponse);
    return true;
  }

  if (req.type === "stopFastScrape") {
    stopFastScrape().then(sendResponse);
    return true;
  }

  if (req.type === "getFastScrapeStatus") {
    getState().then(sendResponse);
    return true;
  }

  if (req.type === "getFastScrapeProducts") {
    getFastScrapeProducts().then(sendResponse);
    return true;
  }

  if (req.type === "extractCurrentProductBackground") {
    extractCurrentProductFromTab(req.tabId).then(sendResponse);
    return true;
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await getState();
  if (state.running && state.lockedTabId === tabId) {
    state.running = false;
    state.stopped = true;
    state.finishedAt = Date.now();
    state.errors.push({
      url: state.currentUrl || state.startUrl,
      error: "Scrape stopped because the original tab was closed."
    });
    await saveState(state);
    await disablePanelForTab(tabId);
  }
});

async function startFastScrape(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const url = new URL(tab.url);

  const state = createDefaultState();
  state.running = true;
  state.stopped = false;
  state.lockedTabId = tabId;
  state.startUrl = tab.url;
  state.baseUrl = url.origin;
  state.domain = url.hostname;
  state.startedAt = Date.now();
  await saveState(state);

  await enablePanelForTab(tabId);

  try {
    const shopify = await isLikelyShopify(url.origin);

    if (shopify) {
      state.mode = "shopify-json";
      await saveState(state);

      const products = await scrapeShopifyFast(url.origin);

      const fresh = await getState();
      fresh.products = dedupeProducts(products);
      fresh.totalDiscovered = fresh.products.length;
      fresh.processed = fresh.products.length;
      fresh.success = fresh.products.length;
      fresh.failed = 0;
      fresh.running = false;
      fresh.finishedAt = Date.now();
      fresh.currentUrl = "";
      await saveState(fresh);

      return {
        ok: true,
        mode: "shopify-json",
        total: fresh.totalDiscovered,
        processed: fresh.processed,
        success: fresh.success,
        failed: fresh.failed
      };
    }

    state.mode = "fallback-same-tab";
    await saveState(state);

    let urls = await discoverProductUrls(url.origin);
    urls = [...new Set(urls.map(normalizeUrl).filter(Boolean))];

    const latest = await getState();
    latest.queue = urls;
    latest.totalDiscovered = urls.length;
    await saveState(latest);

    for (const productUrl of urls) {
      let current = await getState();
      if (!current.running || current.stopped) break;

      await ensureLockedTabExists(current.lockedTabId);
      if (current.visited.includes(productUrl)) continue;

      current.currentUrl = productUrl;
      await saveState(current);

      try {
        await navigateLockedTab(current.lockedTabId, productUrl);
        await ensureContentScript(current.lockedTabId);
        await delay(250);

        const response = await chrome.tabs.sendMessage(current.lockedTabId, { type: "autoExtract" });
        const product = Array.isArray(response) ? response[0] : null;

        current = await getState();
        current.visited.push(productUrl);
        current.processed += 1;

        if (isValidProduct(product)) {
          current.products.push(cleanExtractedProduct(product, productUrl));
          current.success += 1;
        } else {
          current.failed += 1;
          current.errors.push({ url: productUrl, error: "No valid product detected" });
        }

        await saveState(current);
      } catch (err) {
        current = await getState();
        current.visited.push(productUrl);
        current.processed += 1;
        current.failed += 1;
        current.errors.push({ url: productUrl, error: err.message || String(err) });
        await saveState(current);
      }
    }

    const finalState = await getState();
    finalState.products = dedupeProducts(finalState.products);
    finalState.running = false;
    finalState.finishedAt = Date.now();
    finalState.currentUrl = "";
    await saveState(finalState);

    return {
      ok: true,
      mode: "fallback-same-tab",
      total: finalState.totalDiscovered,
      processed: finalState.processed,
      success: finalState.success,
      failed: finalState.failed
    };
  } catch (err) {
    const failedState = await getState();
    failedState.running = false;
    failedState.finishedAt = Date.now();
    failedState.errors.push({ url: url.origin, error: err.message || String(err) });
    await saveState(failedState);
    return { ok: false, error: err.message || String(err) };
  }
}

async function getFastScrapeProducts() {
  const state = await getState();
  return {
    ok: true,
    domain: state.domain,
    total: state.products.length,
    products: state.products || []
  };
}

async function stopFastScrape() {
  const state = await getState();
  state.running = false;
  state.stopped = true;
  state.finishedAt = Date.now();
  await saveState(state);

  if (state.lockedTabId) {
    await disablePanelForTab(state.lockedTabId);
  }

  return { ok: true };
}

async function enablePanelForTab(tabId) {
  await chrome.sidePanel.setOptions({
    tabId,
    path: "index.html",
    enabled: true
  }).catch(() => {});
}

async function disablePanelForTab(tabId) {
  await chrome.sidePanel.setOptions({
    tabId,
    enabled: false
  }).catch(() => {});
}

async function scrapeShopifyFast(origin) {
  const handles = await discoverShopifyHandles(origin);
  const state = await getState();
  state.totalDiscovered = handles.length;
  await saveState(state);

  const concurrency = 8;
  const results = [];
  let cursor = 0;

  async function worker() {
    while (true) {
      const currentState = await getState();
      if (!currentState.running || currentState.stopped) return;

      const index = cursor++;
      if (index >= handles.length) return;

      const handle = handles[index];
      const productUrl = `${origin}/products/${handle}`;

      currentState.currentUrl = productUrl;
      await saveState(currentState);

      try {
        const json = await fetchJson(`${productUrl}.json`);
        const mapped = mapShopifyProduct(json.product, origin);
        if (!isValidProduct(mapped)) throw new Error("Invalid Shopify product payload");

        const latest = await getState();
        latest.visited.push(productUrl);
        latest.processed += 1;
        latest.success += 1;
        latest.products.push(mapped);
        await saveState(latest);

        results.push(mapped);
      } catch (err) {
        const latest = await getState();
        latest.visited.push(productUrl);
        latest.processed += 1;
        latest.failed += 1;
        latest.errors.push({ url: productUrl, error: err.message || String(err) });
        await saveState(latest);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

async function discoverShopifyHandles(origin) {
  const handles = new Set();

  try {
    const sitemap = await fetchText(`${origin}/sitemap_products_1.xml`);
    extractUrlsFromXml(sitemap).forEach((url) => {
      const handle = extractHandleFromProductUrl(url, origin);
      if (handle) handles.add(handle);
    });
  } catch (_) {}

  if (handles.size) return [...handles];

  try {
    let page = 1;
    while (true) {
      const json = await fetchJson(`${origin}/products.json?limit=250&page=${page}`);
      const items = json.products || [];
      if (!items.length) break;

      for (const p of items) {
        if (p.handle) handles.add(p.handle);
      }

      if (items.length < 250) break;
      page += 1;
      if (page > 50) break;
    }
  } catch (_) {}

  return [...handles];
}

function mapShopifyProduct(p, origin) {
  const images = uniqueImages(
    (p?.images || [])
      .map(img => img?.src || img?.url || "")
      .filter(Boolean)
  );

  const variants = (p?.variants || []).map(v => ({
    option1Name: p?.options?.[0]?.name || "Title",
    option1Value: v?.option1 || "Default Title",
    option2Name: p?.options?.[1]?.name || "",
    option2Value: v?.option2 || "",
    option3Name: p?.options?.[2]?.name || "",
    option3Value: v?.option3 || "",
    price: normalizeShopifyPrice(v?.price),
    comparePrice: normalizeShopifyPrice(v?.compare_at_price),
    sku: v?.sku || "",
    available: v?.available !== false
  }));

  return {
    handle: p?.handle || "",
    title: p?.title || "",
    description: p?.body_html || "",
    price: normalizeShopifyPrice(p?.variants?.[0]?.price || ""),
    comparePrice: normalizeShopifyPrice(p?.variants?.[0]?.compare_at_price || ""),
    images,
    image: images[0] || "",
    variants,
    vendor: p?.vendor || "",
    productType: p?.product_type || "",
    category: "",
    categoryPath: "",
    collections: [],
    tags: Array.isArray(p?.tags) ? p.tags.join(",") : (p?.tags || ""),
    sku: p?.variants?.[0]?.sku || "",
    sourceUrl: `${origin}/products/${p?.handle || ""}`
  };
}

function cleanExtractedProduct(product, sourceUrl) {
  const images = uniqueImages([product.image, ...(product.images || [])].filter(Boolean));

  return {
    handle: product.handle || "",
    title: product.title || "",
    description: product.description || "",
    price: product.price || "",
    comparePrice: product.comparePrice || "",
    images,
    image: images[0] || "",
    variants: Array.isArray(product.variants) ? product.variants : [],
    vendor: product.vendor || "",
    productType: product.productType || "",
    category: product.category || "",
    categoryPath: product.categoryPath || "",
    collections: Array.isArray(product.collections) ? product.collections : [],
    tags: product.tags || "",
    sku: product.sku || "",
    sourceUrl: sourceUrl || product.sourceUrl || ""
  };
}

function uniqueImages(arr) {
  const seen = new Set();
  return (arr || []).filter(src => {
    if (!src) return false;
    const clean = String(src).split("?")[0].trim().toLowerCase();
    if (!clean) return false;
    if (seen.has(clean)) return false;
    seen.add(clean);
    return true;
  });
}

function isValidProduct(product) {
  return !!(
    product &&
    typeof product === "object" &&
    String(product.title || "").trim() &&
    (
      String(product.price || "").trim() ||
      (Array.isArray(product.variants) && product.variants.length > 0) ||
      (Array.isArray(product.images) && product.images.length > 0)
    )
  );
}

function dedupeProducts(products) {
  const map = new Map();

  for (const p of products || []) {
    const key =
      String(p.handle || "").trim().toLowerCase() ||
      String(p.sourceUrl || "").trim().toLowerCase() ||
      String(p.title || "").trim().toLowerCase();

    if (!key) continue;
    if (!map.has(key)) map.set(key, p);
  }

  return [...map.values()];
}

async function ensureLockedTabExists(tabId) {
  if (!tabId && tabId !== 0) throw new Error("No locked tab found.");
  try {
    await chrome.tabs.get(tabId);
  } catch {
    throw new Error("Original scraping tab no longer exists.");
  }
}

async function extractCurrentProductFromTab(tabId) {
  await ensureContentScript(tabId);
  return await chrome.tabs.sendMessage(tabId, { type: "autoExtract" });
}

async function ensureContentScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "ping" });
  } catch (_) {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  }
}

async function navigateLockedTab(tabId, url) {
  await chrome.tabs.update(tabId, { url, active: false });
  await waitForTabComplete(tabId);
}

function waitForTabComplete(tabId) {
  return new Promise((resolve) => {
    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function isLikelyShopify(origin) {
  try {
    const res = await fetch(`${origin}/products.json?limit=1`, { credentials: "omit" });
    if (!res.ok) return false;
    const json = await res.json();
    return Array.isArray(json.products);
  } catch {
    return false;
  }
}

async function getState() {
  const data = await chrome.storage.local.get(STATE_KEY);
  return data[STATE_KEY] || createDefaultState();
}

async function saveState(state) {
  await chrome.storage.local.set({ [STATE_KEY]: state });
}

async function fetchText(url) {
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error(`Failed to fetch ${url}`);
  return await res.text();
}

async function fetchJson(url) {
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error(`Failed to fetch ${url}`);
  return await res.json();
}

async function discoverProductUrls(origin) {
  const found = new Set();
  const sitemapCandidates = [
    `${origin}/sitemap.xml`,
    `${origin}/sitemap_products_1.xml`,
    `${origin}/product-sitemap.xml`,
    `${origin}/sitemap_products.xml`
  ];

  for (const sitemapUrl of sitemapCandidates) {
    try {
      const text = await fetchText(sitemapUrl);
      const urls = extractUrlsFromXml(text);

      for (const u of urls) {
        if (/\.xml($|\?)/i.test(u)) {
          try {
            const nested = await fetchText(u);
            extractUrlsFromXml(nested).forEach(link => {
              if (looksLikeProductUrl(link, origin)) found.add(normalizeUrl(link));
            });
          } catch (_) {}
        } else if (looksLikeProductUrl(u, origin)) {
          found.add(normalizeUrl(u));
        }
      }
    } catch (_) {}
  }

  return [...found];
}

function extractUrlsFromXml(xmlText) {
  return [...String(xmlText).matchAll(/<loc>(.*?)<\/loc>/gi)]
    .map(match => decodeXml(match[1].trim()))
    .filter(Boolean);
}

function extractHandleFromProductUrl(url, origin) {
  try {
    const u = new URL(url, origin);
    const match = u.pathname.match(/\/products\/([^/?#]+)/i);
    return match ? match[1] : "";
  } catch {
    return "";
  }
}

function looksLikeProductUrl(url, origin) {
  try {
    const u = new URL(url, origin);
    const path = u.pathname.toLowerCase();
    if (!u.href.startsWith(origin)) return false;
    return path.includes("/products/") || path.includes("/product/");
  } catch {
    return false;
  }
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.hash = "";
    ["variant", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(k => {
      u.searchParams.delete(k);
    });
    return u.href.replace(/\/$/, "");
  } catch {
    return url;
  }
}

function decodeXml(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeShopifyPrice(v) {
  const num = parseFloat(v);
  if (Number.isNaN(num)) return "";
  return num > 999 ? (num / 100).toFixed(2) : num.toFixed(2);
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
