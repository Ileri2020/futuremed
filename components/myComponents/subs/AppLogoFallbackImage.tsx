"use client";

import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { appLogoUrl } from "@/data/env";

interface AppLogoFallbackImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export function AppLogoFallbackImage({
  src,
  fallbackSrc = appLogoUrl,
  alt = "",
  onError,
  ...props
}: AppLogoFallbackImageProps) {
  const [imageSrc, setImageSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setImageSrc(src || fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      {...props}
      alt={alt}
      src={imageSrc}
      onError={(event) => {
        onError?.(event);
        if (imageSrc !== fallbackSrc) setImageSrc(fallbackSrc);
      }}
    />
  );
}
