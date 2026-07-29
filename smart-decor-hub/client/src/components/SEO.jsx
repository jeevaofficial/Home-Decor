import { useEffect } from "react";

const SEO = ({ title, description, keywords, canonical, ogImage, type = "website", schema }) => {
  useEffect(() => {
    // 1. Title tag update
    if (title) {
      document.title = title;
    }

    // 2. Helper to insert or modify meta descriptors
    const updateMetaTag = (name, property, value) => {
      if (!value) return;
      let tag = name
        ? document.querySelector(`meta[name="${name}"]`)
        : document.querySelector(`meta[property="${property}"]`);

      if (!tag) {
        tag = document.createElement("meta");
        if (name) tag.setAttribute("name", name);
        if (property) tag.setAttribute("property", property);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", value);
    };

    updateMetaTag("description", null, description);
    updateMetaTag("keywords", null, keywords);

    // 3. Open Graph Tags (Facebook / WhatsApp preview cards)
    updateMetaTag(null, "og:title", title);
    updateMetaTag(null, "og:description", description);
    updateMetaTag(null, "og:type", type);
    updateMetaTag(null, "og:image", ogImage || "https://images.unsplash.com/photo-1629851179768-3069b165b4ec?w=600&q=80");
    updateMetaTag(null, "og:url", window.location.href);

    // 4. Twitter Card Tags
    updateMetaTag("twitter:card", null, "summary_large_image");
    updateMetaTag("twitter:title", null, title);
    updateMetaTag("twitter:description", null, description);
    updateMetaTag("twitter:image", null, ogImage || "https://images.unsplash.com/photo-1629851179768-3069b165b4ec?w=600&q=80");

    // 5. Canonical link tag configuration
    let linkCanonical = document.querySelector("link[rel='canonical']");
    if (!linkCanonical) {
      linkCanonical = document.createElement("link");
      linkCanonical.setAttribute("rel", "canonical");
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute("href", canonical || window.location.href);

    // 6. Schema.org Structured Data integration (JSON-LD scripts injection)
    let schemaScript = document.getElementById("structured-data-schema");
    if (schema) {
      if (!schemaScript) {
        schemaScript = document.createElement("script");
        schemaScript.setAttribute("id", "structured-data-schema");
        schemaScript.setAttribute("type", "application/ld+json");
        document.head.appendChild(schemaScript);
      }
      schemaScript.textContent = JSON.stringify(schema);
    } else {
      if (schemaScript) {
        schemaScript.remove();
      }
    }
  }, [title, description, keywords, canonical, ogImage, type, schema]);

  return null;
};

export default SEO;
