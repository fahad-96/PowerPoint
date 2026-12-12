'use client';

import { BrowserMultiFormatReader } from '@zxing/browser';
import { NotFoundException } from '@zxing/library';

/** Starts a camera scanner that supports common 1D retail and 2D barcodes across modern browsers. */
export async function startBarcodeCameraScan(
  video: HTMLVideoElement,
  onDetected: (value: string) => void,
): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera access is unavailable. Use HTTPS or localhost, or connect a USB barcode scanner.');
  }
  const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 180, delayBetweenScanSuccess: 500 });
  const controls = await reader.decodeFromVideoDevice(undefined, video, (result, error) => {
    if (result?.getText()) onDetected(result.getText());
    else if (error && !(error instanceof NotFoundException)) {
      // Per-frame decode misses are normal; only camera setup errors are surfaced by the promise.
    }
  });
  return () => controls.stop();
}
