import React from 'react';

export function ResponsiveImage({
  src,
  entry,
  alt = '',
  sizes = '(max-width: 640px) 92vw, 480px',
  className,
  style,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  ariaHidden,
  width,
  height,
  onError,
}) {
  const imgProps = {
    src: entry?.fb || src,
    alt,
    className,
    style,
    loading,
    decoding,
    width: width || entry?.w,
    height: height || entry?.h,
    onError,
  };
  if (fetchPriority) {
    imgProps.fetchPriority = fetchPriority;
  }
  if (ariaHidden) {
    imgProps['aria-hidden'] = 'true';
  }

  if (!entry || (!entry.avif && !entry.webp)) {
    return <img {...imgProps} />;
  }

  return (
    <picture>
      {entry.avif && <source type="image/avif" srcSet={entry.avif} sizes={sizes} />}
      {entry.webp && <source type="image/webp" srcSet={entry.webp} sizes={sizes} />}
      <img {...imgProps} />
    </picture>
  );
}
