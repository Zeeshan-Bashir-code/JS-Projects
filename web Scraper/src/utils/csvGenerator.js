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
    const handle = (p.handle || p.title || "product")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    const allImages = [...new Set([p.image, ...(p.images || [])].filter(Boolean))];
    const plainDescription = (p.description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);

    const variantList = (p.variants && p.variants.length > 0)
      ? p.variants
      : [{
          option1Name: "Title",
          option1Value: "Default Title",
          option2Name: "",
          option2Value: "",
          option3Name: "",
          option3Value: "",
          price: p.price || "",
          comparePrice: p.comparePrice || "",
          sku: p.sku || "",
          available: true
        }];

    variantList.forEach((v, vIdx) => {
      const isFirst = vIdx === 0;
      const imgSrc = allImages[vIdx] || (isFirst ? allImages[0] : "") || "";
      const imgPos = imgSrc ? (allImages.indexOf(imgSrc) + 1) : "";

      const row = [
        esc(handle),
        isFirst ? esc(p.title) : "",
        isFirst ? esc(p.description) : "",
        isFirst ? esc(p.vendor) : "",
        isFirst ? esc(p.productType) : "",
        isFirst ? esc(p.tags) : "",
        isFirst ? "TRUE" : "",
        esc(v.option1Name || "Title"),
        esc(v.option1Value || "Default Title"),
        esc(v.option2Name || ""),
        esc(v.option2Value || ""),
        esc(v.option3Name || ""),
        esc(v.option3Value || ""),
        esc(v.sku || p.sku || ""),
        "0",
        "shopify",
        "100",
        "deny",
        "manual",
        esc(v.price || p.price || ""),
        esc(v.comparePrice || p.comparePrice || ""),
        "TRUE",
        "TRUE",
        "",
        esc(imgSrc),
        esc(imgPos),
        isFirst ? esc(p.title) : "",
        isFirst ? esc(p.title) : "",
        isFirst ? esc(plainDescription) : "",
        "active"
      ];

      rows.push(row.join(","));
    });

    if (allImages.length > variantList.length) {
      allImages.slice(variantList.length).forEach((imgSrc, idx) => {
        const imgPos = variantList.length + idx + 1;
        const emptyRow = new Array(HEADERS.length).fill("");
        emptyRow[0] = esc(handle);
        emptyRow[24] = esc(imgSrc);
        emptyRow[25] = esc(imgPos);
        emptyRow[26] = esc(p.title);
        rows.push(emptyRow.join(","));
      });
    }
  });

  return rows.join("\n");
}

function esc(val) {
  const str = String(val == null ? "" : val).replace(/"/g, '""');
  return `"${str}"`;
}
