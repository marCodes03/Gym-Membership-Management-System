import React, { useMemo } from 'react';
import { generateQrMatrix } from '../../utils/qrCode';

export default function QrCodeSvg({
  value,
  size = 200,
  title = 'QR Code',
  className = '',
}) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const modules = matrix.length;
  const quietZone = 4;
  const total = modules + quietZone * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={title}
      shapeRendering="crispEdges"
      className={`bg-white rounded-lg ${className}`}
    >
      <rect width={total} height={total} fill="#FFFFFF" />
      {matrix.map((row, r) =>
        Array.from(row).map((cell, c) =>
          cell ? (
            <rect
              key={`${r}-${c}`}
              x={c + quietZone}
              y={r + quietZone}
              width={1}
              height={1}
              fill="#0B0D11"
            />
          ) : null
        )
      )}
    </svg>
  );
}
