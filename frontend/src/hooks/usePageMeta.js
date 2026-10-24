import { useEffect } from "react";
import { BRAND_NAME } from "../config.js";

const DEFAULT_DESCRIPTION = `Pide a los negocios locales de tu colonia y recibe en tu puerta con ${BRAND_NAME}.`;
const DEFAULT_IMAGE = "/images/aytencargo.jpg";

const ensureMeta = (attribute, key, content) => {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
};

const ensureCanonical = (href) => {
  let element = document.head.querySelector('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
};

export const usePageMeta = ({
  title,
  description = DEFAULT_DESCRIPTION,
  image = DEFAULT_IMAGE,
  type = "website",
  enabled = true,
} = {}) => {
  useEffect(() => {
    if (!enabled) return;

    const fullTitle = title ? `${title} · ${BRAND_NAME}` : BRAND_NAME;
    const absoluteImage = image?.startsWith("http")
      ? image
      : `${window.location.origin}${image || DEFAULT_IMAGE}`;
    const canonical = `${window.location.origin}${window.location.pathname}`;

    document.title = fullTitle;
    ensureMeta("name", "description", description);
    ensureMeta("property", "og:title", fullTitle);
    ensureMeta("property", "og:description", description);
    ensureMeta("property", "og:type", type);
    ensureMeta("property", "og:url", canonical);
    ensureMeta("property", "og:image", absoluteImage);
    ensureMeta("property", "og:site_name", BRAND_NAME);
    ensureMeta("name", "twitter:card", "summary_large_image");
    ensureMeta("name", "twitter:title", fullTitle);
    ensureMeta("name", "twitter:description", description);
    ensureMeta("name", "twitter:image", absoluteImage);
    ensureCanonical(canonical);
  }, [title, description, image, type, enabled]);
};

export default usePageMeta;
