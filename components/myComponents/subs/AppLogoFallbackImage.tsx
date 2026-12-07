"use client";

import { useEffect, useState, type ImgHTMLAttributes } from "react";

interface AppLogoFallbackImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export function AppLogoFallbackImage({
  src,
  fallbackSrc = "/futuremed-icon.svg",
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
      src={imageSrc}
      onError={(event) => {
        onError?.(event);
        if (imageSrc !== fallbackSrc) setImageSrc(fallbackSrc);
      }}
    />
  );
}
