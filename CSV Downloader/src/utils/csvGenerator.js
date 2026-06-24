function generateCSV(products) {
  const HEADERS = [
    "Handle",
    "Title",
    "Body (HTML)",
    "Vendor",
    "Type",
    "Tags",
    "Published",
    "Option1 Name",
    "Option1 Value",
    "Option2 Name",
    "Option2 Value",
    "Option3 Name",
    "Option3 Value",
    "Variant SKU",
    "Variant Grams",
    "Variant Inventory Tracker",
    "Variant Inventory Qty",
    "Variant Inventory Policy",
    "Variant Fulfillment Service",
    "Variant Price",
    "Variant Compare At Price",
    "Variant Requires Shipping",
    "Variant Taxable",
    "Variant Barcode",
    "Image Src",
    "Image Position",
    "Image Alt Text",
    "SEO Title",
    "SEO Description",
    "Status"
  ];

  const rows = [HEADERS.join(",")];

  products.forEach(p => {
    // Build clean handle from title
    const handle = (p.title || "product")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")   // remove accents
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    // Collect all unique product images
    const allImages = [...new Set(
      [p.image, ...(p.images || [])].filter(Boolean)
    )];

    // Strip HTML from description for SEO meta
    const plainDescription = (p.description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);

    // Normalise variants — if none, create a default single variant
    const variantList = (p.variants && p.variants.length > 0)
      ? p.variants
      : [{
          option1Name:  "Title",
          option1Value: "Default Title",
          option2Name:  "",
          option2Value: "",
          option3Name:  "",
          option3Value: "",
          price:        p.price        || "",
          comparePrice: p.comparePrice || "",
          sku:          p.sku          || "",
          available:    true
        }];

    // ── Write one row per variant ──────────────────────────────────────────
    variantList.forEach((v, vIdx) => {
      const isFirst  = vIdx === 0;
      const imgSrc   = allImages[vIdx] || (isFirst ? allImages[0] : "") || "";
      const imgPos   = imgSrc ? (allImages.indexOf(imgSrc) + 1) : "";
      const varPrice = v.price || p.price || "";
      const varCmp   = v.comparePrice || p.comparePrice || "";

      const row = [
        esc(handle),
        isFirst ? esc(p.title)       : "",
        isFirst ? esc(p.description) : "",
        isFirst ? esc(p.vendor)      : "",
        isFirst ? esc(p.productType) : "",
        isFirst ? esc(p.tags)        : "",
        isFirst ? "TRUE"             : "",
        esc(v.option1Name  || "Title"),
        esc(v.option1Value || "Default Title"),
        esc(v.option2Name  || ""),
        esc(v.option2Value || ""),
        esc(v.option3Name  || ""),
        esc(v.option3Value || ""),
        esc(v.sku          || p.sku || ""),
        "0",              // Variant Grams
        "shopify",        // Variant Inventory Tracker
        "100",            // Variant Inventory Qty
        "deny",           // Variant Inventory Policy
        "manual",         // Variant Fulfillment Service
        esc(varPrice),
        esc(varCmp),
        "TRUE",           // Variant Requires Shipping
        "TRUE",           // Variant Taxable
        "",               // Variant Barcode
        esc(imgSrc),
        esc(imgPos),
        isFirst ? esc(p.title) : "",          // Image Alt Text
        isFirst ? esc(p.title) : "",          // SEO Title
        isFirst ? esc(plainDescription) : "", // SEO Description
        "active"
      ];

      rows.push(row.join(","));
    });

    // ── Extra image rows (beyond variant count) ────────────────────────────
    if (allImages.length > variantList.length) {
      allImages.slice(variantList.length).forEach((imgSrc, idx) => {
        const imgPos = variantList.length + idx + 1;
        const emptyRow = new Array(HEADERS.length).fill("");
        emptyRow[0]  = esc(handle);  // Handle (required to link image to product)
        emptyRow[24] = esc(imgSrc);  // Image Src
        emptyRow[25] = esc(imgPos);  // Image Position
        emptyRow[26] = esc(p.title); // Image Alt Text
        rows.push(emptyRow.join(","));
      });
    }
  });

  return rows.join("\n");
}

// Escape a CSV cell value — wraps in quotes and escapes inner quotes
function esc(val) {
  const str = String(val == null ? "" : val).replace(/"/g, '""');
  return `"${str}"`;
}
