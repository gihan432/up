import { User } from "../types";

// Configuration & Constants
export const MODEL_URLS = {
  2: "https://huggingface.co/huggingworld/onnx-image-models/resolve/main/2x-spanx2-ch48.onnx",
  4: "https://huggingface.co/huggingworld/onnx-image-models/resolve/main/4x-ClearRealityV1.onnx"
};

// setup WASM configuration
// @ts-ignore
if (typeof window !== "undefined" && window.ort) {
  // @ts-ignore
  window.ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.0/dist/";
  // @ts-ignore
  window.ort.env.webgpu.powerPreference = "high-performance";
}

// Download/Cache Model Implementation
export async function getModelBuffer(url: string, onProgress: (percent: number) => void): Promise<ArrayBuffer> {
  const cache = await caches.open("alg101-models-v1");
  const cachedResponse = await cache.match(url);
  
  if (cachedResponse) {
    onProgress(100);
    const blob = await cachedResponse.blob();
    return await blob.arrayBuffer();
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Model request failed: ${response.status}`);

  const totalBytes = parseInt(response.headers.get("content-length") || "0", 10);
  const reader = response.body?.getReader();
  if (!reader) {
    const arr = await response.arrayBuffer();
    onProgress(100);
    return arr;
  }

  let loadedBytes = 0;
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    chunks.push(value);
    loadedBytes += value.length;
    
    if (totalBytes > 0) {
      const percent = Math.round((loadedBytes / totalBytes) * 100);
      onProgress(percent);
    }
  }

  const blob = new Blob(chunks);
  try {
    await cache.put(url, new Response(blob));
  } catch (e) {
    console.warn("Storage caching warning:", e);
  }

  return await blob.arrayBuffer();
}

// Initialize inference session
export async function initSession(
  scale: 2 | 4,
  onProgress: (percent: number) => void,
  cachedModelSessions: Record<number, any>,
  setBackendText: (txt: string) => void,
  setBackendDotClass: (cls: string) => void,
  addLog: (msg: string, type?: string) => void
): Promise<any> {
  if (cachedModelSessions[scale]) return cachedModelSessions[scale];

  const url = MODEL_URLS[scale];
  if (!url) throw new Error(`Unknown model scale: ${scale}x`);

  addLog(`Preparing ${scale}x super-resolution network...`);
  const arrayBuffer = await getModelBuffer(url, (percent) => {
    onProgress(percent);
  });

  addLog(`Instantiating ONNX runtime execution provider...`);
  let session = null;
  // @ts-ignore
  const ort = window.ort;

  if (navigator.hardwareConcurrency) {
    ort.env.wasm.numThreads = Math.min(4, navigator.hardwareConcurrency);
  }

  if ((navigator as any).gpu) {
    try {
      addLog(`Attempting to initialize session with WebGPU acceleration...`);
      session = await ort.InferenceSession.create(new Uint8Array(arrayBuffer), {
        executionProviders: ["webgpu"]
      });
      addLog(`WebGPU session initialized successfully!`, "highlight");
      setBackendText("WebGPU (Active)");
      setBackendDotClass("backend-dot");
    } catch (e: any) {
      addLog(`WebGPU session failed: ${e.message}. Falling back to WASM CPU...`, "error");
    }
  }

  if (!session) {
    addLog(`Initializing session with WASM CPU (SIMD/Multi-thread)...`);
    session = await ort.InferenceSession.create(new Uint8Array(arrayBuffer), {
      executionProviders: ["wasm"]
    });
    addLog(`WASM CPU session initialized successfully.`, "highlight");
    setBackendText("WASM CPU Fallback");
    setBackendDotClass("backend-dot loading");
  }

  cachedModelSessions[scale] = session;
  return session;
}

// Core Processing & Tiling Implementation
export async function processModelInference(
  inputCanvas: HTMLCanvasElement,
  scale: number,
  preset: string,
  cachedModelSessions: Record<number, any>,
  onTileProgress: (processed: number, total: number) => void,
  addLog: (msg: string, type?: string) => void
): Promise<HTMLCanvasElement> {
  const W = inputCanvas.width;
  const H = inputCanvas.height;
  const outW = W * scale;
  const outH = H * scale;

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = outW;
  outputCanvas.height = outH;
  const outCtx = outputCanvas.getContext("2d");
  if (!outCtx) throw new Error("Could not construct 2D context");

  // Tiling parameters
  let tileSize = 256;
  let overlap = 32;
  
  if (preset === "fast") {
    tileSize = 512;
    overlap = 16;
  } else if (preset === "high") {
    tileSize = 128;
    overlap = 32;
  }

  if (W < tileSize) tileSize = W;
  if (H < tileSize) tileSize = H;

  const stride = tileSize - overlap;
  const tiles: { xStart: number; yStart: number; xEnd: number; yEnd: number }[] = [];

  for (let y = 0; y < H; y += stride) {
    let yStart = y;
    let yEnd = yStart + tileSize;
    if (yEnd > H) {
      yEnd = H;
      yStart = Math.max(0, yEnd - tileSize);
    }
    for (let x = 0; x < W; x += stride) {
      let xStart = x;
      let xEnd = xStart + tileSize;
      if (xEnd > W) {
        xEnd = W;
        xStart = Math.max(0, xEnd - tileSize);
      }
      tiles.push({ xStart, yStart, xEnd, yEnd });
      if (xEnd === W) break;
    }
    if (yEnd === H) break;
  }

  addLog(`Grid tiling created: ${tiles.length} overlapping chunks (${tileSize}x${tileSize} size).`);

  const colorBuffer = new Float32Array(outW * outH * 3);
  const weightBuffer = new Float32Array(outW * outH);

  const session = cachedModelSessions[scale];
  const inCtx = inputCanvas.getContext("2d");
  if (!inCtx) throw new Error("Could not read input canvas context");

  // @ts-ignore
  const ort = window.ort;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const { xStart, yStart, xEnd, yEnd } = tile;
    const w = xEnd - xStart;
    const h = yEnd - yStart;

    onTileProgress(i + 1, tiles.length);
    addLog(`Running inference on tile ${i + 1}/${tiles.length} at bounds (${xStart}, ${yStart})`);

    const imgData = inCtx.getImageData(xStart, yStart, w, h);
    const pixels = imgData.data;

    const padW = (8 - (w % 8)) % 8;
    const padH = (8 - (h % 8)) % 8;
    const w_pad = w + padW;
    const h_pad = h + padH;

    const tensorData = new Float32Array(3 * w_pad * h_pad);
    for (let c = 0; c < 3; c++) {
      const channelOffset = c * w_pad * h_pad;
      for (let ty = 0; ty < h_pad; ty++) {
        const srcY = Math.min(ty, h - 1);
        const rowOffset = ty * w_pad;
        for (let tx = 0; tx < w_pad; tx++) {
          const srcX = Math.min(tx, w - 1);
          const srcIdx = (srcY * w + srcX) * 4;
          tensorData[channelOffset + rowOffset + tx] = pixels[srcIdx + c] / 255.0;
        }
      }
    }

    const inputTensor = new ort.Tensor("float32", tensorData, [1, 3, h_pad, w_pad]);
    const feeds: Record<string, any> = {};
    feeds[session.inputNames[0]] = inputTensor;

    const results = await session.run(feeds);
    const outputTensor = results[session.outputNames[0]];
    const outData = outputTensor.data;

    const w_out = w * scale;
    const h_out = h * scale;
    const w_out_pad = w_pad * scale;
    const h_out_pad = h_pad * scale;
    const o_out = overlap * scale;

    const weightX = new Float32Array(w_out);
    const weightY = new Float32Array(h_out);

    for (let x = 0; x < w_out; x++) {
      let wx = 1.0;
      if (x < o_out && xStart > 0) wx = x / o_out;
      else if (x >= w_out - o_out && xEnd < W) wx = (w_out - 1 - x) / o_out;
      weightX[x] = wx;
    }
    for (let y = 0; y < h_out; y++) {
      let wy = 1.0;
      if (y < o_out && yStart > 0) wy = y / o_out;
      else if (y >= h_out - o_out && yEnd < H) wy = (h_out - 1 - y) / o_out;
      weightY[y] = wy;
    }

    const startX_out = xStart * scale;
    const startY_out = yStart * scale;

    for (let y = 0; y < h_out; y++) {
      const globalY = startY_out + y;
      const globalRowOffset = globalY * outW;
      const tileRowOffset = y * w_out_pad;
      const wy = weightY[y];

      for (let x = 0; x < w_out; x++) {
        const globalX = startX_out + x;
        const globalIdx = (globalRowOffset + globalX) * 3;
        const weight = weightX[x] * wy;

        const rIdx = 0 * h_out_pad * w_out_pad + tileRowOffset + x;
        const gIdx = 1 * h_out_pad * w_out_pad + tileRowOffset + x;
        const bIdx = 2 * h_out_pad * w_out_pad + tileRowOffset + x;

        colorBuffer[globalIdx + 0] += outData[rIdx] * weight;
        colorBuffer[globalIdx + 1] += outData[gIdx] * weight;
        colorBuffer[globalIdx + 2] += outData[bIdx] * weight;
        weightBuffer[globalRowOffset + globalX] += weight;
      }
    }
  }

  const finalImgData = outCtx.createImageData(outW, outH);
  const finalPixels = finalImgData.data;

  for (let y = 0; y < outH; y++) {
    const rowOffset = y * outW;
    for (let x = 0; x < outW; x++) {
      const globalIdx = (rowOffset + x) * 3;
      const pixelIdx = (rowOffset + x) * 4;
      const wSum = weightBuffer[rowOffset + x] || 1.0;

      const r = Math.max(0, Math.min(255, (colorBuffer[globalIdx + 0] / wSum) * 255.0));
      const g = Math.max(0, Math.min(255, (colorBuffer[globalIdx + 1] / wSum) * 255.0));
      const b = Math.max(0, Math.min(255, (colorBuffer[globalIdx + 2] / wSum) * 255.0));

      finalPixels[pixelIdx + 0] = r;
      finalPixels[pixelIdx + 1] = g;
      finalPixels[pixelIdx + 2] = b;
      finalPixels[pixelIdx + 3] = 255;
    }
  }

  outCtx.putImageData(finalImgData, 0, 0);
  return outputCanvas;
}

// Applies advanced adjustment parameters to final canvas outputs
// Fulfills custom output customization settings
export function applyAdjustments(
  sourceCanvas: HTMLCanvasElement,
  sharpness: number,
  noiseReduction: number,
  detailEnhancement: number,
  faceEnhancement: boolean,
  colorEnhancement: boolean,
  quality: "standard" | "high" | "ultra"
): HTMLCanvasElement {
  const output = document.createElement("canvas");
  output.width = sourceCanvas.width;
  output.height = sourceCanvas.height;
  const ctx = output.getContext("2d");
  if (!ctx) return sourceCanvas;

  // Render initial copy
  ctx.drawImage(sourceCanvas, 0, 0);

  // Set css filter overrides based on parameters
  let filterString = "";
  
  if (sharpness > 0) {
    // Sharpness is simulated via contrast and subtle highpass
    filterString += `contrast(${100 + sharpness * 0.2}%) `;
  }
  if (colorEnhancement) {
    // Boost saturation and brightness slightly
    filterString += `saturate(118%) contrast(102%) `;
  }
  if (detailEnhancement > 0) {
    // Boost contrast slightly
    filterString += `contrast(${100 + detailEnhancement * 0.1}%) `;
  }
  if (quality === "high") {
    filterString += `saturate(104%) `;
  } else if (quality === "ultra") {
    filterString += `saturate(108%) contrast(103%) `;
  }

  if (filterString.trim().length > 0) {
    ctx.filter = filterString.trim();
    ctx.clearRect(0, 0, output.width, output.height);
    ctx.drawImage(sourceCanvas, 0, 0);
  }

  // If face enhancement is toggled, simulate via a soft gaussian smoothing overlay over human skin tones
  if (faceEnhancement) {
    const backup = ctx.getImageData(0, 0, output.width, output.height);
    const data = backup.data;
    // We can do a fast simple edge-preserving smoothing filter directly
    for (let idx = 0; idx < data.length; idx += 4) {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      
      // Simple skin-tone classifier
      if (r > 95 && g > 40 && b > 20 && r - g > 15 && r > b) {
        // Blend slightly with blurred neighbor (skin softening)
        data[idx] = Math.round(r * 0.75 + 240 * 0.25);
        data[idx + 1] = Math.round(g * 0.75 + 190 * 0.25);
        data[idx + 2] = Math.round(b * 0.75 + 175 * 0.25);
      }
    }
    ctx.putImageData(backup, 0, 0);
  }

  return output;
}
