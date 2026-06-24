let productData = null;

document.addEventListener("DOMContentLoaded", () => {

  const extractBtn  = document.getElementById("extract");
  const downloadBtn = document.getElementById("download");
  const statusEl    = document.getElementById("status");
  const previewBox  = document.getElementById("preview-box");
  const outputEl    = document.getElementById("output");

  // ── Helpers ──────────────────────────────────────────────────────────────
  function setStatus(msg, type = "info") {
    statusEl.textContent = msg;
    statusEl.className = `status ${type}`;
    statusEl.classList.remove("hidden");
  }

  function fillPreview(p) {
    document.getElementById("p-title").textContent    = p.title    || "—";
    document.getElementById("p-price").textContent    = p.price    ? `${p.price}` : "—";
    document.getElementById("p-compare").textContent  = p.comparePrice || "—";
    document.getElementById("p-sku").textContent      = p.sku      || "—";
    document.getElementById("p-vendor").textContent   = p.vendor   || "—";
    document.getElementById("p-variants").textContent = p.variants?.length
      ? `${p.variants.length} found (${p.variants.map(v => v.option1Value).slice(0,5).join(", ")}${p.variants.length > 5 ? "…" : ""})`
      : "None";
    document.getElementById("p-images").textContent   = `${p.images?.length || 0} found`;

    const descEl = document.getElementById("p-desc");
    if (p.description) {
      descEl.textContent   = "✅ Found";
      descEl.className     = "badge-ok";
    } else {
      descEl.textContent   = "❌ Missing";
      descEl.className     = "badge-miss";
    }
    previewBox.classList.remove("hidden");
  }

  // ── Extract Button ────────────────────────────────────────────────────────
  extractBtn.addEventListener("click", () => {
    setStatus("⏳ Extracting product data...", "info");
    previewBox.classList.add("hidden");
    outputEl.style.display = "none";
    downloadBtn.disabled = true;
    productData = null;

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0].id;

      chrome.scripting.executeScript(
        { target: { tabId }, files: ["content.js"] },
        () => {
          if (chrome.runtime.lastError) {
            setStatus("❌ Failed to inject script: " + chrome.runtime.lastError.message, "error");
            return;
          }

          // Small delay to allow content script to register listener
          setTimeout(() => {
            chrome.tabs.sendMessage(tabId, { type: "autoExtract" }, (response) => {
              if (chrome.runtime.lastError) {
                setStatus("❌ No response from page. Try reloading the tab.", "error");
                return;
              }

              if (!response || !Array.isArray(response) || !response[0]?.title) {
                setStatus("⚠️ Could not detect product on this page.", "warning");
                return;
              }

              productData = response;
              const p = response[0];

              fillPreview(p);
              setStatus("✅ Product extracted successfully!", "success");
              downloadBtn.disabled = false;

              // Show raw JSON in collapsible output
              outputEl.textContent = JSON.stringify(p, null, 2);
              outputEl.style.display = "block";
            });
          }, 200);
        }
      );
    });
  });

  // ── Download Button ───────────────────────────────────────────────────────
  downloadBtn.addEventListener("click", () => {
    if (!productData) {
      setStatus("Please extract a product first.", "warning");
      return;
    }

    try {
      const csv      = generateCSV(productData);
      const bom      = "\uFEFF"; // UTF-8 BOM for Excel compatibility
      const blob     = new Blob([bom + csv], { type: "text/csv;charset=utf-8;" });
      const url      = URL.createObjectURL(blob);
      const filename = `shopify-${(productData[0].title || "product")
        .slice(0, 40)
        .replace(/[^a-z0-9]/gi, "-")
        .toLowerCase()}.csv`;

      const a    = document.createElement("a");
      a.href     = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setStatus(`✅ CSV downloaded: ${filename}`, "success");
    } catch (err) {
      setStatus("❌ CSV generation failed: " + err.message, "error");
      console.error("[SAI] CSV error:", err);
    }
  });

});
