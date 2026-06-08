import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { Camera, X } from "lucide-react";

/**
 * Scans QR/Barcode using device camera. Calls onScan(text) once per successful read.
 * The parent should pause/stop scanning logic by toggling `active`.
 */
export default function BarcodeScanner({ onScan, onClose }) {
  const [error, setError] = useState("");
  const scannerRef = useRef(null);
  const containerId = "qr-reader";
  const lastScanRef = useRef({ text: "", time: 0 });

  useEffect(() => {
    let scanner;
    let cancelled = false;

    const start = async () => {
      try {
        const cams = await Html5Qrcode.getCameras();
        if (!cams || cams.length === 0) {
          setError("No se detectó cámara en el dispositivo.");
          return;
        }
        scanner = new Html5Qrcode(containerId);
        scannerRef.current = scanner;
        const cameraId = cams.find((c) => /back|trasera|rear|environment/i.test(c.label))?.id || cams[0].id;
        if (cancelled) return;
        await scanner.start(
          cameraId,
          { fps: 10, qrbox: { width: 280, height: 160 } },
          (decoded) => {
            const now = Date.now();
            if (decoded === lastScanRef.current.text && now - lastScanRef.current.time < 1500) return;
            lastScanRef.current = { text: decoded, time: now };
            onScan?.(decoded);
          },
          () => {},
        );
      } catch (e) {
        setError(e?.message || "No fue posible iniciar la cámara.");
      }
    };

    start();
    return () => {
      cancelled = true;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {}).finally(() => {
          scannerRef.current?.clear?.();
        });
      }
    };
  }, [onScan]);

  return (
    <div className="bg-white border border-zinc-200 rounded-md p-4" data-testid="barcode-scanner">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Camera className="h-4 w-4 text-[#0047FF]" />
          Escaneando con cámara…
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          data-testid="close-scanner-btn"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div id={containerId} className="w-full" />
      {error && (
        <p className="text-sm text-red-600 mt-2" data-testid="scanner-error">{error}</p>
      )}
      <p className="text-xs text-zinc-500 mt-2">
        Apunta la cámara al código QR o de barras. La lectura es automática.
      </p>
    </div>
  );
}
