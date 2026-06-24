document.addEventListener("DOMContentLoaded", async () => {
  const extractBtn = document.getElementById("extract");
  const scrapeStoreBtn = document.getElementById("scrape-store");
  const stopBtn = document.getElementById("stop-scrape");
  const downloadBtn = document.getElementById("download");
  const statusEl = document.getElementById("status");
  const previewBox = document.getElementById("preview-box");
  const outputEl = document.getElementById("output");

  function setStatus(msg, type = "info") {
    statusEl.textContent = msg;
    statusEl.className = `status ${type}`;
    statusEl.classList.remove("hidden");
  }

  function fillPreview(p) {
    document.getElementById("p-title").textContent = p.title || "—";
    document.getElementById("p-price").textContent = p.price || "—";
    document.getElementById("p-compare").textContent = p.comparePrice || "—";
    document.getElementById("p-sku").textContent = p.sku || "—";
    document.getElementById("p-vendor").textContent = p.vendor || "—";
    document.getElementById("p-variants").textContent = p.variants?.length ? `${p.variants.length} found` : "None";
    document.getElementById("p-images").textContent = `${p.images?.length || 0} found`;

    const descEl = document.getElementById("p-desc");
    if (p.description) {
      descEl.textContent = "✅ Found";
      descEl.className = "badge-ok";
    } else {
      descEl.textContent = "❌ Missing";
      descEl.className = "badge-miss";
    }

    previewBox.classList.remove("hidden");
  }

  extractBtn.addEventListener("click", async () => {
    previewBox.classList.add("hidden");
    outputEl.classList.add("hidden");
    downloadBtn.disabled = true;

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    setStatus("Extracting product from current page...", "info");

    try {
      const response = await chrome.runtime.sendMessage({
        type: "extractCurrentProductBackground",
        tabId: tab.id
      });

      if (!response || !Array.isArray(response) || !response[0]?.title) {
        setStatus("Could not detect a product on this page.", "warning");
        return;
      }

      await chrome.storage.local.set({ sai_single_product: response });

      fillPreview(response[0]);
      outputEl.textContent = JSON.stringify(response[0], null, 2);
      outputEl.classList.remove("hidden");

      downloadBtn.disabled = false;
      downloadBtn.dataset.mode = "single";
      setStatus("Product extracted successfully.", "success");
    } catch (err) {
      setStatus(err.message || "Extraction failed.", "error");
    }
  });

  scrapeStoreBtn.addEventListener("click", async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    previewBox.classList.add("hidden");
    outputEl.classList.remove("hidden");
    outputEl.textContent = "Preparing fast scrape...";
    downloadBtn.disabled = true;
    downloadBtn.dataset.mode = "store";

    setStatus(`Starting fast scrape on locked tab ${tab.id}...`, "info");

    chrome.runtime.sendMessage({
      type: "startFastScrape",
      tabId: tab.id
    });

    startPolling();
  });

  stopBtn.addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "stopFastScrape" });
    setStatus("Scrape stopped.", "warning");
    setTimeout(() => window.close(), 150);
  });

  downloadBtn.addEventListener("click", async () => {
    const mode = downloadBtn.dataset.mode || "single";

    if (mode === "single") {
      const data = await chrome.storage.local.get("sai_single_product");
      const products = data.sai_single_product || [];

      if (!products.length) {
        setStatus("No extracted product found.", "warning");
        return;
      }

      const csv = generateCSV(products);
      downloadBlobCsv(csv, products[0]?.title || "product");
      setStatus("Single product CSV downloaded.", "success");
      return;
    }

    const result = await chrome.runtime.sendMessage({ type: "getFastScrapeProducts" });

    if (!result?.ok || !result.products?.length) {
      setStatus("No scraped products available.", "warning");
      return;
    }

    const csv = generateCSV(result.products);
    downloadBlobCsv(csv, result.domain || "store");
    setStatus(`Store CSV downloaded: ${result.products.length} products`, "success");
  });

  function startPolling() {
    const interval = setInterval(async () => {
      const state = await chrome.runtime.sendMessage({ type: "getFastScrapeStatus" });
      if (!state) return;

      outputEl.textContent = JSON.stringify({
        lockedTabId: state.lockedTabId,
        mode: state.mode,
        currentUrl: state.currentUrl,
        discovered: state.totalDiscovered,
        processed: state.processed,
        success: state.success,
        failed: state.failed,
        running: state.running
      }, null, 2);

      setStatus(
        `Locked tab ${state.lockedTabId} | Processed ${state.processed}/${state.totalDiscovered} | success ${state.success} | failed ${state.failed}`,
        state.running ? "info" : "success"
      );

      if (!state.running) {
        clearInterval(interval);
        downloadBtn.disabled = !(state.products && state.products.length);
      }
    }, 800);
  }

  function downloadBlobCsv(csv, title) {
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const filename = `shopify-${String(title || "product")
      .slice(0, 60)
      .replace(/[^a-z0-9]/gi, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()}.csv`;

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
});
