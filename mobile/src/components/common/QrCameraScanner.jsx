import React, { useEffect, useRef, useState } from 'react';
import SvgIcon from './SvgIcon';

export default function QrCameraScanner({
  mode = 'SCAN_MEMBER',
  onDetected,
  disabled = false,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualValue, setManualValue] = useState('');

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Use the manual code input below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              stopCamera();
              if (onDetected) onDetected(codes[0].rawValue);
              return;
            }
          } catch {
            // Ignore transient frame decode errors
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setCameraError(
          'Live camera preview is active, but automatic QR decoding is unavailable in this browser. Enter or paste the QR code below.'
        );
      }
    } catch {
      setCameraError('Camera permission was denied or no camera was detected. Use the manual input below.');
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const cleaned = manualValue.trim();
    if (!cleaned || disabled) return;
    if (onDetected) onDetected(cleaned);
    setManualValue('');
  };

  const placeholder =
    mode === 'SCAN_VENUE'
      ? 'Paste or enter Venue QR token (e.g. GYM-VENUE-MM-2026-...)'
      : 'Scan QR or enter MEM-YYYY-XXXX / 4-digit ID / Phone';

  return (
    <div className="space-y-3">
      <div className="relative rounded-xl overflow-hidden bg-obsidian border border-gray-800 aspect-[16/10] flex flex-col items-center justify-center text-center p-4">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        />

        {cameraActive ? (
          <>
            <div className="relative z-10 w-44 h-44 border-2 border-royal rounded-xl shadow-[0_0_0_9999px_rgba(11,13,17,0.45)]" />
            <button
              type="button"
              onClick={stopCamera}
              className="relative z-10 mt-3 px-3 py-1.5 rounded-lg text-xs font-semibold bg-obsidian/80 text-white border border-white/20 hover:bg-obsidian"
            >
              Stop Camera
            </button>
          </>
        ) : (
          <div className="space-y-3">
            <div className="w-12 h-12 mx-auto rounded-xl bg-royal/20 text-blue-300 flex items-center justify-center">
              <SvgIcon name="qr" size={24} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">
                {mode === 'SCAN_VENUE' ? 'Scan Static Gym Venue QR' : 'Member QR Camera Scanner'}
              </p>
              <p className="text-xs text-gray-300 mt-1 max-w-xs mx-auto">
                {mode === 'SCAN_VENUE'
                  ? 'Point your camera at the official Mad Max Gym entrance QR poster.'
                  : 'Scan a member’s QR pass or use a USB barcode scanner in the input below.'}
              </p>
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={startCamera}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60"
            >
              <SvgIcon name="qr" size={15} />
              <span>Open Camera Scanner</span>
            </button>
          </div>
        )}
      </div>

      {cameraError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
          {cameraError}
        </p>
      )}

      <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={manualValue}
          onChange={(e) => setManualValue(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1 px-3.5 py-2.5 text-sm font-mono-num bg-white border border-gray-300 rounded-lg outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
        />
        <button
          type="submit"
          disabled={disabled || !manualValue.trim()}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-60 shrink-0"
        >
          {mode === 'SCAN_VENUE' ? 'Check In' : 'Verify & Check In'}
        </button>
      </form>
    </div>
  );
}
