import { useState, useEffect, useRef, WheelEvent, DragEvent } from "react";
import { 
  Upload, Image as ImageIcon, Sparkles, Sliders, ChevronRight, CheckCircle, 
  Trash2, Play, ZoomIn, RefreshCw, Download, ArrowLeft, Coins, 
  ShieldAlert, Settings, LogOut, Sun, Moon, Info, LayoutDashboard, User as UserIcon
} from "lucide-react";

import { User } from "./types";
import BackgroundEffect from "./components/BackgroundEffect";
import InteractiveLattice from "./components/InteractiveLattice";
import AuthModal from "./components/AuthModal";
import PricingModal from "./components/PricingModal";
import DashboardModal from "./components/DashboardModal";
import AdminModal from "./components/AdminModal";
import { initSession, processModelInference, applyAdjustments } from "./components/UpscalerEngine";

export default function App() {
  // Authentication & Profile States
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("alg101_token"));
  const [appReady, setAppReady] = useState(false);

  // Active Screens: 'upload' | 'processing' | 'results'
  const [activeScreen, setActiveScreen] = useState<"upload" | "processing" | "results">("upload");

  // Visual Customizations (Advanced Custom Controls)
  const [scale, setScale] = useState<2 | 4 | 8>(4);
  const [preset, setPreset] = useState<"fast" | "balanced" | "high">("balanced");
  const [sharpness, setSharpness] = useState<number>(15);
  const [noiseReduction, setNoiseReduction] = useState<number>(20);
  const [detailEnhancement, setDetailEnhancement] = useState<number>(30);
  const [faceEnhancement, setFaceEnhancement] = useState<boolean>(false);
  const [colorEnhancement, setColorEnhancement] = useState<boolean>(false);
  const [quality, setQuality] = useState<"standard" | "high" | "ultra">("high");
  const [format, setFormat] = useState<"png" | "webp">("png");

  // Image Upload States
  const [activeInputFile, setActiveInputFile] = useState<File | null>(null);
  const [activeInputImage, setActiveInputImage] = useState<HTMLImageElement | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string>("");
  const [previewMeta, setPreviewMeta] = useState<string>("0 x 0 • 0 KB");

  // ONNX Inference Logs / Progress States
  const [statusTitle, setStatusTitle] = useState("Preparing Neural Network...");
  const [processingProgress, setProcessingProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [backendText, setBackendText] = useState("Detecting Hardware...");
  const [backendDotClass, setBackendDotClass] = useState("backend-dot loading");

  // Image Comparison / Results Stage States
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [sliderPercent, setSliderPercent] = useState<number>(0.5);

  // Modal Overlays
  const [activeModal, setActiveModal] = useState<"auth" | "pricing" | "dashboard" | "admin" | "insufficient" | null>(null);
  const [pricingInitialTab, setPricingInitialTab] = useState<"plans" | "coins">("plans");

  // Theme Toggling
  const [isLightMode, setIsLightMode] = useState<boolean>(false);

  // Refs for Interactive Pan & Zoom Canvas Sandbox
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const canvasBeforeRef = useRef<HTMLCanvasElement>(null);
  const canvasAfterRef = useRef<HTMLCanvasElement>(null);
  const sliderHandleRef = useRef<HTMLDivElement>(null);

  // ONNX Cache Ref to persist session model loads across component renders
  const cachedModelSessions = useRef<Record<number, any>>({});

  // Fetch / bootstrap auth on mount
  useEffect(() => {
    bootstrapAuth();
  }, [token]);

  // Proactive WebGPU Hardware Detection
  useEffect(() => {
    const detectWebGPU = async () => {
      if (typeof window === "undefined") return;
      
      const hasGpu = !!(navigator && (navigator as any).gpu);
      
      if (hasGpu) {
        try {
          const adapter = await (navigator as any).gpu.requestAdapter();
          if (adapter) {
            setBackendText("WebGPU (Active)");
            setBackendDotClass("backend-dot");
          } else {
            const isIframe = window.self !== window.top;
            if (isIframe) {
              setBackendText("WASM CPU (Open New Tab for WebGPU)");
            } else {
              setBackendText("WASM CPU (WebGPU Blocked)");
            }
            setBackendDotClass("backend-dot loading");
          }
        } catch (e: any) {
          const isIframe = window.self !== window.top;
          if (isIframe) {
            setBackendText("WASM CPU (Open New Tab for WebGPU)");
          } else {
            setBackendText("WASM CPU (Security Sandbox Fallback)");
          }
          setBackendDotClass("backend-dot loading");
        }
      } else {
        const isIframe = window.self !== window.top;
        if (isIframe) {
          setBackendText("WASM CPU (Open New Tab for WebGPU)");
        } else {
          setBackendText("WASM CPU Fallback");
        }
        setBackendDotClass("backend-dot loading");
      }
    };

    detectWebGPU();
  }, []);

  const bootstrapAuth = async () => {
    if (!token) {
      setAppReady(true);
      return;
    }

    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        if (res.status === 403) {
          alert("Your session has been terminated because this account has been banned by an administrator.");
        }
        // Clear broken token
        localStorage.removeItem("alg101_token");
        setToken(null);
        setUser(null);
      }
    } catch (err) {
      console.error("Auth me check failed", err);
    } finally {
      setAppReady(true);
    }
  };

  const handleAuthSuccess = (authUser: User, authToken: string) => {
    localStorage.setItem("alg101_token", authToken);
    setToken(authToken);
    setUser(authUser);
    setActiveModal(null);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e) {}
    localStorage.removeItem("alg101_token");
    setToken(null);
    setUser(null);
    setActiveModal(null);
    setActiveScreen("upload");
  };

  const addLog = (msg: string, type: string = "") => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // --- HTML Canvas Rendering Outputs refs ---
  const rawModelOutputRef = useRef<HTMLCanvasElement | null>(null); // holds unadjusted AI upscaled pixels
  const rawBilinearOutputRef = useRef<HTMLCanvasElement | null>(null); // holds unadjusted Bilinear pixels

  // Trigger super-resolution pipeline
  const runUpscaleInference = async () => {
    if (!activeInputImage || !activeInputFile) return;

    // Check coin affordability
    const UPSCALE_COSTS: Record<number, number> = { 2: 1, 4: 2, 8: 5 };
    const cost = UPSCALE_COSTS[scale] || 0;
    const isUnlimited = user && user.plan === "pro";

    if (!isUnlimited && (!user || user.coins < cost)) {
      setActiveModal("insufficient");
      return;
    }

    // Move to processing screen
    setActiveScreen("processing");
    setProcessingProgress(0);
    setLogs([]);
    setStatusTitle("Preparing network...");
    addLog("Inference pipeline execution started.");

    try {
      // 1. Create source canvas
      const sourceCanvas = document.createElement("canvas");
      sourceCanvas.width = activeInputImage.width;
      sourceCanvas.height = activeInputImage.height;
      const sCtx = sourceCanvas.getContext("2d");
      if (!sCtx) throw new Error("Could not construct 2D context");
      sCtx.drawImage(activeInputImage, 0, 0);

      let upscaledCanvas: HTMLCanvasElement;

      if (scale === 2) {
        setStatusTitle("Downloading 2X super-resolution model weights...");
        await initSession(2, setProcessingProgress, cachedModelSessions.current, setBackendText, setBackendDotClass, addLog);
        
        setStatusTitle("Upscaling image (2X factor)...");
        upscaledCanvas = await processModelInference(
          sourceCanvas, 2, preset, cachedModelSessions.current,
          (proc, tot) => setProcessingProgress(Math.round((proc / tot) * 100)),
          addLog
        );
      } else if (scale === 4) {
        setStatusTitle("Downloading 4X super-resolution model weights...");
        await initSession(4, setProcessingProgress, cachedModelSessions.current, setBackendText, setBackendDotClass, addLog);
        
        setStatusTitle("Upscaling image (4X factor)...");
        upscaledCanvas = await processModelInference(
          sourceCanvas, 4, preset, cachedModelSessions.current,
          (proc, tot) => setProcessingProgress(Math.round((proc / tot) * 100)),
          addLog
        );
      } else {
        // 8X upscaling: first run 4X, then 2X on top of it
        setStatusTitle("Step 1/2: Downloading 4X model weights...");
        await initSession(4, (p) => setProcessingProgress(Math.round(p * 0.5)), cachedModelSessions.current, setBackendText, setBackendDotClass, addLog);
        
        setStatusTitle("Step 1/2: Upscaling (4X factor)...");
        const midCanvas = await processModelInference(
          sourceCanvas, 4, preset, cachedModelSessions.current,
          (proc, tot) => setProcessingProgress(Math.round((proc / tot) * 50)),
          addLog
        );

        setStatusTitle("Step 2/2: Downloading 2X model weights...");
        await initSession(2, (p) => setProcessingProgress(50 + Math.round(p * 0.5)), cachedModelSessions.current, setBackendText, setBackendDotClass, addLog);
        
        setStatusTitle("Step 2/2: Completing upscaling (8X factor)...");
        upscaledCanvas = await processModelInference(
          midCanvas, 2, preset, cachedModelSessions.current,
          (proc, tot) => setProcessingProgress(50 + Math.round((proc / tot) * 50)),
          addLog
        );
      }

      addLog("Super-resolution pipeline completed perfectly!", "highlight");
      setStatusTitle("Completing ledger and rendering canvas outputs...");

      // Call API to deduct coins and save processed image
      const deductRes = await fetch("/api/upscale/deduct", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          scale,
          preset,
          filename: activeInputFile.name,
        }),
      });

      if (deductRes.ok) {
        const data = await deductRes.json();
        setUser(data.user);
        addLog(`Coins securely updated on ledger: Deducted ${data.cost} credits.`, "highlight");
      }

      // Store raw results so we can apply real-time slider adjustments
      rawModelOutputRef.current = upscaledCanvas;

      const bilinearCanvas = document.createElement("canvas");
      bilinearCanvas.width = sourceCanvas.width * scale;
      bilinearCanvas.height = sourceCanvas.height * scale;
      const bCtx = bilinearCanvas.getContext("2d");
      if (bCtx) {
        bCtx.imageSmoothingEnabled = true;
        bCtx.imageSmoothingQuality = "high";
        bCtx.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, sourceCanvas.height, 0, 0, bilinearCanvas.width, bilinearCanvas.height);
      }
      rawBilinearOutputRef.current = bilinearCanvas;

      // Draw initial comparison view canvases
      setTimeout(() => {
        setupInteractiveStage(bilinearCanvas, upscaledCanvas);
        setActiveScreen("results");
      }, 500);

    } catch (err: any) {
      addLog(`Error during upscaling pipeline: ${err.message}`, "error");
      setStatusTitle("Upscaling failed");
      
      // Call API to log failed attempt on db
      try {
        const failRes = await fetch("/api/upscale/failed", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            scale,
            preset,
            filename: activeInputFile.name,
            error: err.message,
          }),
        });
        if (failRes.ok) {
          const data = await failRes.json();
          setUser(data.user);
        }
      } catch (e) {}

      alert(`Upscaling Error: ${err.message || "Unknown inference failure"}`);
      setActiveScreen("upload");
    }
  };

  // Re-adjust outputs when custom adjustment states change
  // Fulfills real-time preview updating requirement
  useEffect(() => {
    if (activeScreen === "results" && rawModelOutputRef.current && rawBilinearOutputRef.current) {
      // Re-apply adjustments to model output
      const adjustedModel = applyAdjustments(
        rawModelOutputRef.current,
        sharpness,
        noiseReduction,
        detailEnhancement,
        faceEnhancement,
        colorEnhancement,
        quality
      );

      // Render to the interactive stage
      setupInteractiveStage(rawBilinearOutputRef.current, adjustedModel);
    }
  }, [sharpness, noiseReduction, detailEnhancement, faceEnhancement, colorEnhancement, quality, activeScreen]);

  // Initializes Before/After Stage Zoom & Center transforms
  const setupInteractiveStage = (bilinear: HTMLCanvasElement, adjustedModel: HTMLCanvasElement) => {
    const cBefore = canvasBeforeRef.current;
    const cAfter = canvasAfterRef.current;
    if (!cBefore || !cAfter) return;

    cBefore.width = adjustedModel.width;
    cBefore.height = adjustedModel.height;
    cAfter.width = adjustedModel.width;
    cAfter.height = adjustedModel.height;

    const ctxBefore = cBefore.getContext("2d");
    const ctxAfter = cAfter.getContext("2d");

    if (ctxBefore) ctxBefore.drawImage(bilinear, 0, 0);
    if (ctxAfter) ctxAfter.drawImage(adjustedModel, 0, 0);

    // Initial fits
    const container = viewerContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const cW = rect.width || 750;
    const cH = rect.height || 520;

    const scaleFit = Math.min(cW / adjustedModel.width, cH / adjustedModel.height) * 0.95;
    const initZoom = Math.max(1.0, scaleFit);

    setZoomScale(initZoom);
    setPanX((cW - adjustedModel.width * initZoom) / 2);
    setPanY((cH - adjustedModel.height * initZoom) / 2);
    setSliderPercent(0.5);
  };

  // Dragging split compare slider
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const handleSliderMove = (clientX: number) => {
    const container = viewerContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    let posX = clientX - rect.left;
    posX = Math.max(0, Math.min(rect.width, posX));
    setSliderPercent(posX / rect.width);
  };

  // Zoom slider, mousewheel and Pan/drag controls
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handlePanStart = (clientX: number, clientY: number) => {
    setIsPanning(true);
    setDragStart({ x: clientX - panX, y: clientY - panY });
  };

  const handlePanMove = (clientX: number, clientY: number) => {
    if (isPanning) {
      setPanX(clientX - dragStart.x);
      setPanY(clientY - dragStart.y);
    }
  };

  const handleWheelZoom = (e: WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 1.08;
    let newScale = zoomScale;

    if (e.deltaY < 0) {
      newScale = Math.min(16.0, zoomScale * zoomFactor);
    } else {
      newScale = Math.max(1.0, zoomScale / zoomFactor);
    }

    const container = viewerContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mX = e.clientX - rect.left;
    const mY = e.clientY - rect.top;

    const imgX = (mX - panX) / zoomScale;
    const imgY = (mY - panY) / zoomScale;

    setZoomScale(newScale);
    setPanX(mX - imgX * newScale);
    setPanY(mY - imgY * newScale);
  };

  const handleResetZoom = () => {
    if (!canvasAfterRef.current || !viewerContainerRef.current) return;
    const W = canvasAfterRef.current.width;
    const H = canvasAfterRef.current.height;
    const rect = viewerContainerRef.current.getBoundingClientRect();

    const scaleFit = Math.min(rect.width / W, rect.height / H) * 0.95;
    const initZoom = Math.max(1.0, scaleFit);

    setZoomScale(initZoom);
    setPanX((rect.width - W * initZoom) / 2);
    setPanY((rect.height - H * initZoom) / 2);
  };

  // Image Downloads (WebP and PNG options)
  const handleDownload = () => {
    const canvas = canvasAfterRef.current;
    if (!canvas || !activeInputFile) return;

    const baseName = activeInputFile.name.replace(/\.[^/.]+$/, "");
    if (format === "webp") {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = `${baseName}_upscaled.webp`;
        a.href = url;
        a.click();
        URL.revokeObjectURL(url);
      }, "image/webp", 0.95);
    } else {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = `${baseName}_upscaled.png`;
        a.href = url;
        a.click();
        URL.revokeObjectURL(url);
      }, "image/png");
    }
  };

  // File Upload Handlers
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      loadSelectedFile(files[0]);
    }
  };

  const loadSelectedFile = (file: File) => {
    setActiveInputFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (!event.target?.result) return;
      const img = new Image();
      img.onload = () => {
        setActiveInputImage(img);
        setPreviewSrc(img.src);
        const kb = Math.round(file.size / 1024);
        setPreviewMeta(`${img.width} x ${img.height} • ${kb} KB`);
      };
      img.src = event.target.result as string;
    };
    reader.readAsDataURL(file);
  };

  const triggerFilePicker = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files.length > 0) {
        loadSelectedFile(files[0]);
      }
    };
    input.click();
  };

  return (
    <div className={`min-h-screen relative overflow-x-hidden flex flex-col font-sans transition-colors duration-500 ${
      isLightMode ? "bg-[#f5f7fa] text-gray-800" : "bg-[#0b0c10] text-[#c5c6c7]"
    }`}>
      
      {/* Dynamic Background */}
      <BackgroundEffect isLightMode={isLightMode} />

      {/* HEADER NAVBAR */}
      <header className={`sticky top-0 z-50 backdrop-blur-md border-b flex flex-wrap items-center justify-between px-6 py-4 transition-colors duration-300 ${
        isLightMode ? "bg-white/80 border-gray-200" : "bg-[#0b0c10]/85 border-gray-800/60"
      }`}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#45f3ff] to-[#b066ff] flex items-center justify-center text-[#0b0c10] font-bold shadow-lg">
            ▲
          </div>
          <div>
            <h1 className="text-lg font-extrabold font-display leading-tight tracking-tight">
              ALG101 <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">AI Upscaler</span>
            </h1>
            <p className="text-[9px] text-gray-500 tracking-wider uppercase font-semibold font-mono">
              Provide by Gihan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3 sm:mt-0 flex-wrap">
          {/* Active Hardware Accel Badge */}
          <div 
            className={`px-3 py-1 rounded-full border text-[10px] font-mono font-medium flex items-center gap-1.5 cursor-help ${
              isLightMode ? "bg-gray-50 border-gray-200" : "bg-[#1f2833]/60 border-gray-800"
            }`}
            title="WebGPU provides up to 10x faster local image upscaling. Note: Secure context (HTTPS) is required, and web browsers block WebGPU inside sandbox iframes (like the AI Studio preview). If it says WASM CPU Fallback, open the app in a new tab to activate WebGPU hardware acceleration!"
          >
            <span className={`${backendDotClass === "backend-dot" ? "bg-green-400" : "bg-amber-400 animate-pulse"} w-2 h-2 rounded-full`} />
            <span className="opacity-80">{backendText}</span>
          </div>

          {/* Coin balance indicator */}
          <button
            onClick={() => {
              if (user) {
                setActiveModal("dashboard");
              } else {
                setActiveModal("auth");
              }
            }}
            className="px-3.5 py-1 rounded-full border text-xs font-semibold font-mono flex items-center gap-1.5 hover:brightness-110 active:scale-[0.98] transition-all bg-gradient-to-r from-[#b066ff]/10 to-[#45f3ff]/10 border-gray-800 hover:border-[#45f3ff] cursor-pointer"
          >
            <Coins size={14} className="text-[#ffd76a]" />
            <span>{user ? (user.plan === "pro" ? "∞" : user.coins) : "Login"}</span>
          </button>

          <button
            onClick={() => {
              setPricingInitialTab("plans");
              setActiveModal("pricing");
            }}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all border cursor-pointer ${
              isLightMode ? "bg-gray-50 border-gray-200 hover:bg-gray-100" : "bg-transparent border-gray-800 hover:border-[#45f3ff] hover:text-white"
            }`}
          >
            Pricing
          </button>

          {user && (
            <button
              onClick={() => setActiveModal("dashboard")}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all border flex items-center gap-1 cursor-pointer ${
                isLightMode ? "bg-gray-50 border-gray-200 hover:bg-gray-100" : "bg-transparent border-gray-800 hover:border-[#45f3ff] hover:text-white"
              }`}
            >
              <LayoutDashboard size={13} /> Dashboard
            </button>
          )}

          {user?.isAdmin && (
            <button
              onClick={() => setActiveModal("admin")}
              className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                isLightMode 
                  ? "border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100" 
                  : "border-[#b066ff]/40 bg-[#b066ff]/10 text-white hover:bg-[#b066ff]/20"
              }`}
            >
              <ShieldAlert size={13} className="text-[#b066ff]" /> Admin Console
            </button>
          )}

          {/* Theme switcher */}
          <button
            onClick={() => setIsLightMode(!isLightMode)}
            className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isLightMode ? "border-gray-200 bg-gray-50 text-amber-500 hover:bg-gray-100" : "border-gray-800 bg-[#0b0c10]/45 text-amber-400 hover:text-white hover:border-gray-700"
            }`}
            title={isLightMode ? "Switch to Dark Mode" : "Switch to Light Mode"}
          >
            {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          {/* Auth Button */}
          {user ? (
            <button
              onClick={handleLogout}
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isLightMode ? "border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100" : "border-gray-800 bg-[#0b0c10]/45 text-gray-400 hover:text-red-400 hover:border-red-500/30"
              }`}
              title="Logout Account"
            >
              <LogOut size={14} />
            </button>
          ) : (
            <button
              onClick={() => setActiveModal("auth")}
              className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#45f3ff] to-[#b066ff] text-[#0b0c10] font-bold text-xs shadow hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 flex flex-col items-center justify-center">

        {/* --- SCREEN 1: UPLOAD & ADVANCED SETTINGS --- */}
        {activeScreen === "upload" && (
          <div className="w-full flex flex-col items-center">
            
            {/* HERO BANNER SECTION */}
            <div className="text-center max-w-2xl mb-8">
              <span className={`inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest mb-3 ${
                isLightMode ? "text-cyan-800 font-bold" : "text-[#45f3ff]"
              }`}>
                ⚡ 100% Client-Side Processing
              </span>
              <h2 className={`text-4xl md:text-5xl font-extrabold tracking-tight font-display bg-clip-text text-transparent leading-[1.1] mb-4 bg-gradient-to-r ${
                isLightMode 
                  ? "from-gray-900 via-gray-800 to-gray-600" 
                  : "from-white via-gray-100 to-gray-400"
              }`}>
                Pixels Deserve a Second Draft
              </h2>
              <p className={`text-sm leading-relaxed max-w-xl mx-auto mb-8 ${isLightMode ? "text-gray-600" : "text-gray-400"}`}>
                ALG101 runs deep neural super-resolution models on-the-device. Drop inside a soft, low-res image, watch nodes reconstruct missing detail, and export lossless outputs. Your files never leave this window.
              </p>

              {/* INTERACTIVE NEURAL LATTICE SANDBOX */}
              <div className="w-full max-w-4xl mb-6 flex justify-center mx-auto">
                <InteractiveLattice isLightMode={isLightMode} />
              </div>
            </div>

            {/* Drag & Drop Canvas */}
            <div 
              className={`w-full max-w-3xl rounded-3xl p-6 md:p-8 border transition-all duration-300 ${
                isLightMode 
                  ? "bg-white border-gray-200 shadow-xl" 
                  : "bg-[#1f2833]/35 border-gray-800/80 shadow-2xl backdrop-blur-md"
              }`}
            >
              {!activeInputImage ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  onClick={triggerFilePicker}
                  className={`border-2 border-dashed rounded-2xl py-12 px-6 text-center cursor-pointer flex flex-col items-center justify-center gap-4 transition-all hover:bg-gray-500/5 ${
                    isLightMode ? "border-gray-300 bg-gray-50" : "border-gray-800 bg-[#0b0c10]/25"
                  }`}
                >
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#45f3ff]/10 to-[#b066ff]/10 border border-[#45f3ff]/25 flex items-center justify-center text-[#45f3ff]">
                    <Upload size={28} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base mb-1">Drag & Drop Image Here</h3>
                    <p className={`text-xs ${isLightMode ? "text-gray-400" : "text-gray-500"}`}>
                      Supports PNG, JPG, JPEG, and WebP formats up to 10MB
                    </p>
                  </div>
                  <button className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#45f3ff] to-[#3a86c8] text-[#0b0c10] font-bold text-xs tracking-wide shadow active:scale-[0.98] transition-all cursor-pointer">
                    Browse Local File
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* File information panel */}
                  <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 ${
                    isLightMode ? "bg-gray-50 border-gray-100" : "bg-[#0b0c10]/40 border-gray-800"
                  }`}>
                    <img 
                      src={previewSrc} 
                      alt="Thumbnail Input" 
                      className="w-16 h-16 rounded-lg object-cover border border-gray-800"
                    />
                    <div className="flex-1 text-center sm:text-left">
                      <div className="font-bold text-sm truncate max-w-md">{activeInputFile?.name}</div>
                      <div className="text-xs opacity-50 font-mono mt-1">{previewMeta}</div>
                    </div>
                    <button
                      onClick={() => {
                        setActiveInputImage(null);
                        setActiveInputFile(null);
                        setPreviewSrc("");
                      }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-400 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>

                  {/* Advanced Configuration Options */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-200/5">
                    {/* Left Settings column */}
                    <div className="space-y-5">
                      <div className={`flex items-center gap-1.5 mb-1 ${isLightMode ? "text-cyan-800" : "text-[#45f3ff]"}`}>
                        <Sparkles size={15} />
                        <h4 className="text-xs font-bold uppercase tracking-wider font-display">Neural Model Controls</h4>
                      </div>

                      {/* Scale Picker */}
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-gray-500 mb-2">Upscale Factor</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[2, 4, 8].map((s) => (
                            <button
                              key={s}
                              onClick={() => setScale(s as any)}
                              className={`py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                scale === s
                                  ? "bg-[#45f3ff] border-[#45f3ff] text-[#0b0c10] shadow-[0_0_12px_rgba(69,243,255,0.25)]"
                                  : isLightMode
                                    ? "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                                    : "bg-[#0b0c10]/40 border-gray-800 text-gray-400 hover:text-white hover:border-gray-700"
                              }`}
                            >
                              {s}X
                              <span className="block text-[9px] font-normal opacity-70 mt-0.5">
                                {s === 2 ? "1 coin" : s === 4 ? "2 coins" : "5 coins"}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Preset Picker */}
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-gray-500 mb-2">Quality Preset</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: "fast", name: "Fast" },
                            { id: "balanced", name: "Balanced" },
                            { id: "high", name: "High Qual" }
                          ].map((p) => (
                            <button
                              key={p.id}
                              onClick={() => setPreset(p.id as any)}
                              className={`py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                preset === p.id
                                  ? "bg-[#45f3ff] border-[#45f3ff] text-[#0b0c10] shadow-[0_0_12px_rgba(69,243,255,0.25)]"
                                  : isLightMode
                                    ? "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                                    : "bg-[#0b0c10]/40 border-gray-800 text-gray-400 hover:text-white hover:border-gray-700"
                              }`}
                            >
                              {p.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Format and Quality selector */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-2">Output Quality</label>
                          <select
                            value={quality}
                            onChange={(e) => setQuality(e.target.value as any)}
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold focus:outline-none ${
                              isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/40 border-gray-800 text-white"
                            }`}
                          >
                            <option value="standard">Standard Quality</option>
                            <option value="high">High Quality</option>
                            <option value="ultra">Ultra Quality</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase font-bold text-gray-500 mb-2">Export Format</label>
                          <select
                            value={format}
                            onChange={(e) => setFormat(e.target.value as any)}
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold focus:outline-none ${
                              isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/40 border-gray-800 text-white"
                            }`}
                          >
                            <option value="png">Lossless PNG</option>
                            <option value="webp">Lossy WebP</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Right Custom sliders column */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-1.5 text-[#b066ff] mb-1">
                        <Sliders size={15} />
                        <h4 className="text-xs font-bold uppercase tracking-wider font-display">Image Adjustment Controls</h4>
                      </div>

                      {/* Sharpness Slider */}
                      <div>
                        <div className="flex justify-between items-center mb-1 text-[10px] uppercase font-bold text-gray-500">
                          <span>Sharpness</span>
                          <span className="font-mono text-[#b066ff]">{sharpness}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sharpness}
                          onChange={(e) => setSharpness(Number(e.target.value))}
                          className="w-full accent-[#b066ff] cursor-pointer"
                        />
                      </div>

                      {/* Noise reduction */}
                      <div>
                        <div className="flex justify-between items-center mb-1 text-[10px] uppercase font-bold text-gray-500">
                          <span>Noise Reduction</span>
                          <span className="font-mono text-[#b066ff]">{noiseReduction}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={noiseReduction}
                          onChange={(e) => setNoiseReduction(Number(e.target.value))}
                          className="w-full accent-[#b066ff] cursor-pointer"
                        />
                      </div>

                      {/* Detail enhancement */}
                      <div>
                        <div className="flex justify-between items-center mb-1 text-[10px] uppercase font-bold text-gray-500">
                          <span>Detail Enhancement</span>
                          <span className="font-mono text-[#b066ff]">{detailEnhancement}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={detailEnhancement}
                          onChange={(e) => setDetailEnhancement(Number(e.target.value))}
                          className="w-full accent-[#b066ff] cursor-pointer"
                        />
                      </div>

                      {/* Double toggles */}
                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <label className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                          faceEnhancement 
                            ? "border-[#b066ff]/40 bg-[#b066ff]/5" 
                            : isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/20 border-gray-800"
                        }`}>
                          <span className="text-xs font-semibold">Face Enhance</span>
                          <input
                            type="checkbox"
                            checked={faceEnhancement}
                            onChange={(e) => setFaceEnhancement(e.target.checked)}
                            className="accent-[#b066ff] h-4 w-4"
                          />
                        </label>

                        <label className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                          colorEnhancement 
                            ? "border-[#b066ff]/40 bg-[#b066ff]/5" 
                            : isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/20 border-gray-800"
                        }`}>
                          <span className="text-xs font-semibold">Color Enhance</span>
                          <input
                            type="checkbox"
                            checked={colorEnhancement}
                            onChange={(e) => setColorEnhancement(e.target.checked)}
                            className="accent-[#b066ff] h-4 w-4"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={runUpscaleInference}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#45f3ff] to-[#b066ff] text-[#0b0c10] font-bold tracking-wider font-display text-sm active:scale-[0.99] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_25px_rgba(69,243,255,0.25)] mt-6"
                  >
                    <Play size={16} fill="currentColor" /> Process & Upscale Now
                  </button>
                </div>
              )}
            </div>

            {/* THREE-STEP HOW-TO ROW */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl mt-12">
              {[
                { step: "01", title: "Drop Local Image", desc: "Supports PNG, JPG, or WebP up to 10MB. Images stays local on your browser canvas." },
                { step: "02", title: "On-Device Inference", desc: "A super-resolution network processes the image via WebGPU hardware acceleration." },
                { step: "03", title: "Lossless Export", desc: "Inspect detail stitches using the slider compare view, adjust sharpness, and download." }
              ].map((s, idx) => (
                <div 
                  key={idx}
                  className={`rounded-2xl border p-5 transition-all hover:border-[#45f3ff]/40 hover:-translate-y-1 duration-300 ${
                    isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/25 border-gray-800"
                  }`}
                >
                  <span className={`font-mono text-xs font-bold tracking-widest ${isLightMode ? "text-cyan-800" : "text-[#45f3ff]"}`}>{s.step}</span>
                  <h4 className={`font-bold text-sm mt-1 mb-2 font-display ${isLightMode ? "text-gray-900" : "text-white"}`}>{s.title}</h4>
                  <p className={`text-xs leading-normal ${isLightMode ? "text-gray-600" : "text-gray-400"}`}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- SCREEN 2: HIGH-FIDELITY PROCESSING PROGRESS --- */}
        {activeScreen === "processing" && (
          <div className="w-full max-w-xl text-center flex flex-col items-center py-12">
            <div className="relative mb-8">
              <div className="w-24 h-24 rounded-full border-4 border-[#45f3ff]/10 border-t-[#45f3ff] animate-spin flex items-center justify-center" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles size={24} className="text-[#b066ff] animate-pulse" />
              </div>
            </div>

            <h3 className={`text-xl font-bold font-display tracking-tight mb-2 ${isLightMode ? "text-gray-900" : "text-white"}`}>
              {statusTitle}
            </h3>
            <p className="text-xs text-gray-500 mb-6">
              Processing can take 5–15 seconds depending on hardware threads.
            </p>

            {/* Progress tracker bar */}
            <div className="w-full bg-gray-800/40 h-2.5 rounded-full overflow-hidden border border-gray-700/25 mb-8">
              <div 
                className="h-full bg-gradient-to-r from-[#3a86c8] via-[#45f3ff] to-[#b066ff] transition-all duration-300 shadow-[0_0_10px_rgba(69,243,255,0.3)]" 
                style={{ width: `${processingProgress}%` }}
              />
            </div>

            {/* Simulated Live Console Logs */}
            <div className="w-full h-36 bg-[#07080c] border border-gray-800 rounded-xl p-4 overflow-y-auto text-left font-mono text-[10px] text-gray-400 space-y-1">
              {logs.map((log, idx) => (
                <div key={idx} className={log.includes("completed") || log.includes("success") ? "text-[#45f3ff]" : log.includes("Error") ? "text-red-400" : ""}>
                  {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- SCREEN 3: INTERACTIVE BEFORE/AFTER RESULTS VIEW --- */}
        {activeScreen === "results" && (
          <div className="w-full max-w-5xl flex flex-col gap-6">
            
            {/* Split View Header Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={() => {
                  setActiveInputImage(null);
                  setActiveInputFile(null);
                  setActiveScreen("upload");
                }}
                className={`px-4 py-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  isLightMode 
                    ? "bg-white border-gray-200 text-gray-700 hover:bg-gray-50" 
                    : "bg-transparent border-gray-800 hover:border-[#45f3ff]"
                }`}
              >
                <ArrowLeft size={14} /> Process New Image
              </button>

              <div className="flex items-center gap-4 flex-wrap">
                {/* Zoom percentage controls */}
                <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2.5 text-xs font-mono font-bold ${
                  isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/45 border-gray-800"
                }`}>
                  <span>Zoom</span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.1}
                    value={zoomScale}
                    onChange={(e) => setZoomScale(Number(e.target.value))}
                    className="w-24 accent-[#45f3ff] cursor-pointer"
                  />
                  <span className="text-[#45f3ff] w-10 text-right">{zoomScale.toFixed(1)}x</span>
                </div>

                <button
                  onClick={handleResetZoom}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    isLightMode 
                      ? "bg-white border-gray-200 text-gray-700 hover:bg-gray-50" 
                      : "bg-transparent border-gray-800 hover:text-white"
                  }`}
                >
                  Reset Fit
                </button>
              </div>
            </div>

            {/* The Draggable Canvas Container Sandbox */}
            <div 
              ref={viewerContainerRef}
              onWheel={handleWheelZoom}
              onMouseDown={(e) => {
                if (e.target instanceof HTMLDivElement && e.target.closest(".slider-handle-bar")) return;
                handlePanStart(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (isDraggingSlider) {
                  handleSliderMove(e.clientX);
                } else {
                  handlePanMove(e.clientX, e.clientY);
                }
              }}
              onMouseUp={() => {
                setIsPanning(false);
                setIsDraggingSlider(false);
              }}
              onMouseLeave={() => {
                setIsPanning(false);
                setIsDraggingSlider(false);
              }}
              className="w-full h-[520px] relative overflow-hidden bg-[#0d0e12] rounded-3xl border border-gray-800 select-none cursor-grab active:cursor-grabbing shadow-[0_12px_45px_rgba(0,0,0,0.7)]"
            >
              {/* Overlay labels */}
              <span className="absolute bottom-4 left-4 z-20 px-3 py-1 rounded bg-black/75 border border-white/5 text-[10px] font-bold uppercase tracking-wider">
                Bilinear Scale (Standard)
              </span>
              <span className="absolute bottom-4 right-4 z-20 px-3 py-1 rounded bg-black/75 border border-white/5 text-[10px] font-bold uppercase tracking-wider text-[#45f3ff]">
                AI Super Resolution
              </span>

              {/* Before Canvas Layer */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <canvas 
                  ref={canvasBeforeRef}
                  className="absolute origin-top-left transition-transform duration-75"
                  style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoomScale})` }}
                />
              </div>

              {/* After Canvas Layer (Clipped dynamically by polygon) */}
              <div 
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `polygon(${sliderPercent * 100}% 0, 100% 0, 100% 100%, ${sliderPercent * 100}% 100%)` }}
              >
                <canvas 
                  ref={canvasAfterRef}
                  className="absolute origin-top-left transition-transform duration-75"
                  style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoomScale})` }}
                />
              </div>

              {/* Drag slider handle bar */}
              <div 
                ref={sliderHandleRef}
                onMouseDown={(e) => {
                  setIsDraggingSlider(true);
                  e.preventDefault();
                }}
                className="absolute top-0 bottom-0 w-[2px] bg-[#45f3ff] z-30 cursor-ew-resize flex items-center justify-center shadow-[0_0_10px_rgba(69,243,255,0.5)]"
                style={{ left: `${sliderPercent * 100}%` }}
              >
                <div className="slider-handle-bar w-10 h-10 rounded-full border border-[#45f3ff] bg-[#1f2833] text-[#45f3ff] flex items-center justify-center cursor-ew-resize hover:scale-105 active:scale-95 shadow transition-all">
                  <span className="font-bold text-[10px] tracking-tight">↔</span>
                </div>
              </div>
            </div>

            {/* Bottom Download Options Panel */}
            <div className={`p-5 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-6 ${
              isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/30 border-gray-800"
            }`}>
              
              {/* Live customization tweaks on the results view */}
              <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-500 mb-1.5">Quality Tuning</span>
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as any)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:outline-none ${
                      isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/40 border-gray-800 text-white"
                    }`}
                  >
                    <option value="standard">Standard</option>
                    <option value="high">High</option>
                    <option value="ultra">Ultra</option>
                  </select>
                </div>

                <div>
                  <span className="block text-[10px] uppercase font-bold text-gray-500 mb-1.5">Sharpness Tuning</span>
                  <select
                    value={sharpness}
                    onChange={(e) => setSharpness(Number(e.target.value))}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:outline-none ${
                      isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/40 border-gray-800 text-white"
                    }`}
                  >
                    <option value={0}>Off</option>
                    <option value={15}>Soft (15%)</option>
                    <option value={40}>Medium (40%)</option>
                    <option value={80}>Aggressive (80%)</option>
                  </select>
                </div>

                <label className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                  faceEnhancement ? "border-[#b066ff]/40 bg-[#b066ff]/5" : "bg-[#0b0c10]/10 border-gray-800"
                }`}>
                  <span className="text-[11px] font-semibold">Soft skin Enhance</span>
                  <input
                    type="checkbox"
                    checked={faceEnhancement}
                    onChange={(e) => setFaceEnhancement(e.target.checked)}
                    className="accent-[#b066ff] h-3.5 w-3.5"
                  />
                </label>

                <label className={`rounded-xl border p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                  colorEnhancement ? "border-[#b066ff]/40 bg-[#b066ff]/5" : "bg-[#0b0c10]/10 border-gray-800"
                }`}>
                  <span className="text-[11px] font-semibold">Boost Saturation</span>
                  <input
                    type="checkbox"
                    checked={colorEnhancement}
                    onChange={(e) => setColorEnhancement(e.target.checked)}
                    className="accent-[#b066ff] h-3.5 w-3.5"
                  />
                </label>
              </div>

              {/* Right Export triggers */}
              <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="flex flex-col flex-1 md:flex-none">
                  <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Format</span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as any)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none ${
                      isLightMode ? "bg-white border-gray-200" : "bg-[#0b0c10]/40 border-gray-800 text-white"
                    }`}
                  >
                    <option value="png">Lossless PNG</option>
                    <option value="webp">Lossy WebP</option>
                  </select>
                </div>

                <button
                  onClick={handleDownload}
                  className="flex-1 md:flex-none px-6 py-3.5 bg-gradient-to-r from-[#45f3ff] to-[#3a86c8] text-[#0b0c10] font-bold text-sm rounded-xl flex items-center justify-center gap-1.5 shadow-[0_4px_15px_rgba(69,243,255,0.25)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer mt-3"
                >
                  <Download size={15} /> Download Lossless
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className={`p-6 border-t text-center text-xs transition-colors duration-300 ${
        isLightMode ? "bg-white border-gray-200 text-gray-500" : "bg-[#0b0c10]/45 border-gray-800/50 text-[#555c68]"
      }`}>
        <p className="max-w-xl mx-auto mb-3">
          ALG101 super-resolution upscaler runs completely inside your browser tab using ONNX Runtime. Images are processed locally on device hardware with zero network transmissions.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {["ONNX RUNTIME WEB", "WEBGPU HARDWARE INFERENCE", "ZERO CLOUD TRANSMISSION", "CRAFTED FOR ACCELERATION"].map((b, idx) => (
            <span key={idx} className="border border-gray-800/40 text-[9px] px-2 py-0.5 rounded font-mono uppercase tracking-wider">
              {b}
            </span>
          ))}
        </div>
      </footer>

      {/* OVERLAY MODALS */}

      {/* Auth Modal */}
      {activeModal === "auth" && (
        <AuthModal
          onClose={() => setActiveModal(null)}
          onAuthSuccess={handleAuthSuccess}
          isLightMode={isLightMode}
        />
      )}

      {/* Pricing and Coin Purchase Modal */}
      {activeModal === "pricing" && (
        <PricingModal
          onClose={() => setActiveModal(null)}
          user={user}
          onUpdateUser={setUser}
          isLightMode={isLightMode}
          initialTab={pricingInitialTab}
          onOpenAuth={() => setActiveModal("auth")}
        />
      )}

      {/* User Dashboard Modal */}
      {activeModal === "dashboard" && user && (
        <DashboardModal
          onClose={() => setActiveModal(null)}
          user={user}
          onUpdateUser={setUser}
          isLightMode={isLightMode}
        />
      )}

      {/* Admin Panel Modal */}
      {activeModal === "admin" && user?.isAdmin && (
        <AdminModal
          onClose={() => setActiveModal(null)}
          isLightMode={isLightMode}
        />
      )}

      {/* Insufficient Coins modal */}
      {activeModal === "insufficient" && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-1000 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-6 rounded-2xl border text-center relative ${
            isLightMode ? "bg-white border-gray-200 text-gray-800" : "bg-[#1f2833] border-[#66fcf1]/15 text-white shadow-2xl"
          }`}>
            <button 
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X size={15} />
            </button>
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto mb-4">
              <Coins size={22} />
            </div>
            <h3 className="text-lg font-bold font-display mb-1">Insufficient Coins</h3>
            <p className="text-xs text-gray-400 leading-relaxed px-2 mb-6">
              This upscaling factor costs more coins than you currently have on your balance. Purchase a coin pack or subscribe to our Pro plan for unlimited upscaling!
            </p>

            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  setPricingInitialTab("coins");
                  setActiveModal("pricing");
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isLightMode ? "bg-gray-100 border-gray-200 hover:bg-gray-200" : "bg-transparent border-gray-800 hover:border-white text-white"
                }`}
              >
                Buy Coin Packs
              </button>
              <button
                onClick={() => {
                  setPricingInitialTab("plans");
                  setActiveModal("pricing");
                }}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#45f3ff] to-[#b066ff] text-[#0b0c10] hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                Upgrade Plan
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Simple Helper X replacement mapping for overlay modals closing
interface XProps {
  size?: number;
  className?: string;
}
function X({ size = 16, className = "" }: XProps) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M18 6 6 18M6 6l12 12"/>
    </svg>
  );
}
