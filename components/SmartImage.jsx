"use client";

import Image from "next/image";

function shouldBypassOptimization(src) {
  if (!src || typeof src !== "string") return true;
  if (src.startsWith("/")) return src.toLowerCase().endsWith(".svg");
  // Load remote assets (R2, Cloudinary, external hosts) directly to avoid /_next/image quota usage
  return true;
}

export default function SmartImage({
  src,
  alt = "",
  width = 800,
  height = 450,
  fill = false,
  loading = "lazy",
  decoding = "async",
  ...rest
}) {
  if (!src) return null;
  const unoptimized = shouldBypassOptimization(src);

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized={unoptimized}
        loading={rest.priority ? undefined : loading}
        decoding={decoding}
        {...rest}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized={unoptimized}
      loading={rest.priority ? undefined : loading}
      decoding={decoding}
      {...rest}
    />
  );
}
