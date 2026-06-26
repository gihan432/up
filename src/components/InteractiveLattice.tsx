import { useEffect, useRef, useState } from "react";
import { Sparkles, Cpu, Maximize2, Zap } from "lucide-react";

interface InteractiveLatticeProps {
  isLightMode: boolean;
}

export default function InteractiveLattice({ isLightMode }: InteractiveLatticeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Custom Interactive States
  const [scaleFactor, setScaleFactor] = useState<2 | 4>(4);
  const [colorTheme, setColorTheme] = useState<"aqua" | "purple">("aqua");
  const [magneticRange, setMagneticRange] = useState<number>(120);
  const [showGridLines, setShowGridLines] = useState<boolean>(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    // Grid details
    const cellSize = 32;
    let cols = 0;
    let rows = 0;

    interface GridCell {
      col: number;
      row: number;
      x: number; // base x
      y: number; // base y
      currentX: number;
      currentY: number;
      opacity: number;
      pulsePhase: number;
      sizeMultiplier: number;
      splitFactor: number; // current split animation state (0 to 1)
    }

    let cells: GridCell[] = [];
    const mouse = { x: -1000, y: -1000, active: false };

    const initGrid = () => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      width = canvas.width = rect.width;
      height = canvas.height = 240; // perfect height for a compact horizontal sandbox banner

      cols = Math.ceil(width / cellSize);
      rows = Math.ceil(height / cellSize);

      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellSize + cellSize / 2;
          const y = r * cellSize + cellSize / 2;
          cells.push({
            col: c,
            row: r,
            x,
            y,
            currentX: x,
            currentY: y,
            opacity: 0.15 + Math.random() * 0.15,
            pulsePhase: Math.random() * Math.PI * 2,
            sizeMultiplier: 1.0,
            splitFactor: 0.0,
          });
        }
      }
    };

    initGrid();

    // Resize observer to prevent layout shifts (CLS) and ensure responsiveness
    const resizeObserver = new ResizeObserver(() => {
      initGrid();
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.x = -1000;
      mouse.y = -1000;
      mouse.active = false;
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    // Frame Loop (60fps)
    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Background mesh styling based on theme
      const gridColor = isLightMode 
        ? "rgba(110, 115, 130, 0.05)" 
        : "rgba(255, 255, 255, 0.02)";
      const highlightGridColor = isLightMode 
        ? "rgba(69, 243, 255, 0.25)" 
        : "rgba(69, 243, 255, 0.08)";

      // 1. Optional Grid Lines
      if (showGridLines) {
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;

        // Draw horizontal lines
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * cellSize);
          ctx.lineTo(width, r * cellSize);
          ctx.stroke();
        }
        // Draw vertical lines
        for (let c = 0; c <= cols; c++) {
          ctx.beginPath();
          ctx.moveTo(c * cellSize, 0);
          ctx.lineTo(c * cellSize, height);
          ctx.stroke();
        }
      }

      // Themes Color Mapping
      const baseAqua = isLightMode ? "69, 134, 255" : "69, 243, 255";
      const basePurple = isLightMode ? "176, 102, 255" : "176, 102, 255";
      const selectedColorStr = colorTheme === "aqua" ? baseAqua : basePurple;

      // 2. Render and animate grid cells (Pixel Reconstruction)
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];

        // Animate idle pulse
        cell.pulsePhase += 0.02;
        const idlePulse = Math.sin(cell.pulsePhase) * 0.05;

        // Proximity calculation
        const dx = mouse.x - cell.x;
        const dy = mouse.y - cell.y;
        const dist = Math.hypot(dx, dy);

        let targetSplit = 0.0;
        let scaleTarget = 1.0;
        let offsetX = 0;
        let offsetY = 0;

        if (mouse.active && dist < magneticRange) {
          const power = (magneticRange - dist) / magneticRange; // 0 to 1
          targetSplit = power; // Splits fully into sub-pixels when mouse is close
          scaleTarget = 1.0 + power * 0.4;
          
          // Magnetic displacement (pushes pixels slightly towards/away for interactive feel)
          const angle = Math.atan2(dy, dx);
          const push = power * 6; // max 6 pixels push
          offsetX = Math.cos(angle) * push;
          offsetY = Math.sin(angle) * push;
        }

        // Smoothly interpolate current states
        cell.splitFactor += (targetSplit - cell.splitFactor) * 0.15;
        cell.sizeMultiplier += (scaleTarget - cell.sizeMultiplier) * 0.15;
        cell.currentX += (cell.x + offsetX - cell.currentX) * 0.15;
        cell.currentY += (cell.y + offsetY - cell.currentY) * 0.15;

        const finalOpacity = cell.opacity + cell.splitFactor * 0.5;

        // Draw Cell
        if (cell.splitFactor > 0.05) {
          // Super-Resolution mode: Draw subdivided sub-pixels!
          const division = scaleFactor; // 2x or 4x sub-grid subdivision
          const subSize = (cellSize * 0.5 * cell.sizeMultiplier) / division;
          const startX = cell.currentX - (cellSize * 0.3 * cell.sizeMultiplier);
          const startY = cell.currentY - (cellSize * 0.3 * cell.sizeMultiplier);
          const span = cellSize * 0.6 * cell.sizeMultiplier;

          // Draw a faint glow backing for super-resolution clusters
          ctx.shadowBlur = cell.splitFactor * 10;
          ctx.shadowColor = `rgba(${selectedColorStr}, ${cell.splitFactor * 0.35})`;

          for (let sx = 0; sx < division; sx++) {
            for (let sy = 0; sy < division; sy++) {
              const px = startX + (sx / (division - 1 || 1)) * span - subSize / 2;
              const py = startY + (sy / (division - 1 || 1)) * span - subSize / 2;

              // Alternating color shades for matrix look
              const brightnessFactor = 0.6 + ((sx + sy) % 2 === 0 ? 0.4 : 0.0);
              ctx.fillStyle = `rgba(${selectedColorStr}, ${finalOpacity * brightnessFactor})`;
              
              // Draw rounded rect or standard square
              ctx.fillRect(px, py, subSize, subSize);
            }
          }
          // Reset shadow config
          ctx.shadowBlur = 0;
        } else {
          // Low-Resolution (Bilinear) mode: Draw a single solid pixel square
          const squareSize = cellSize * 0.4 * cell.sizeMultiplier * (1.0 + idlePulse);
          ctx.fillStyle = isLightMode 
            ? `rgba(100, 116, 139, ${finalOpacity})` 
            : `rgba(255, 255, 255, ${finalOpacity})`;
          ctx.fillRect(
            cell.currentX - squareSize / 2,
            cell.currentY - squareSize / 2,
            squareSize,
            squareSize
          );
        }
      }

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [isLightMode, scaleFactor, colorTheme, magneticRange, showGridLines]);

  return (
    <div 
      className={`w-full max-w-4xl rounded-2xl border p-5 relative overflow-hidden transition-all duration-300 ${
        isLightMode 
          ? "bg-white border-gray-200 text-gray-800 shadow-md" 
          : "bg-[#11161d]/80 border-gray-800/80 text-white shadow-xl"
      }`}
    >
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4 z-10 relative">
        <div>
          <div className="flex items-center gap-1.5 text-[#45f3ff]">
            <Cpu size={15} className="animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider font-mono">Neural Lattice Sandbox</span>
          </div>
          <h4 className="text-sm font-bold font-display mt-0.5">
            On-Device Reconstruction Simulator
          </h4>
          <p className="text-[11px] opacity-60 mt-0.5">
            Hover your mouse over the grid below to watch single pixels subdivide into super-resolution clusters in real time.
          </p>
        </div>

        {/* Interactive Controls Panel inside animation widget */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Subdivision factor (Scale) toggle */}
          <button
            onClick={() => setScaleFactor(scaleFactor === 2 ? 4 : 2)}
            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
              scaleFactor === 4 
                ? "bg-[#45f3ff]/10 border-[#45f3ff]/30 text-[#45f3ff]" 
                : "bg-gray-500/5 border-gray-800 opacity-60"
            }`}
            title="Toggle Subdivision Factor"
          >
            <Maximize2 size={10} /> Grid: {scaleFactor}x{scaleFactor}
          </button>

          {/* Color Switcher */}
          <button
            onClick={() => setColorTheme(colorTheme === "aqua" ? "purple" : "aqua")}
            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
              colorTheme === "purple" 
                ? "bg-[#b066ff]/10 border-[#b066ff]/30 text-[#b066ff]" 
                : "bg-[#45f3ff]/10 border-[#45f3ff]/30 text-[#45f3ff]"
            }`}
          >
            <Sparkles size={10} /> Color: {colorTheme === "aqua" ? "Cyber Aqua" : "Neon Purple"}
          </button>

          {/* Magnetic Radius */}
          <button
            onClick={() => setMagneticRange(magneticRange === 120 ? 180 : magneticRange === 180 ? 60 : 120)}
            className="px-2.5 py-1 rounded-lg border border-gray-800 bg-gray-500/5 text-[10px] font-mono font-medium hover:border-gray-700 transition-all cursor-pointer"
            title="Cycle Magnetic Proximity Range"
          >
            Radius: {magneticRange}px
          </button>

          {/* Grid lines toggle */}
          <button
            onClick={() => setShowGridLines(!showGridLines)}
            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
              showGridLines 
                ? "border-gray-800 bg-gray-500/5" 
                : "border-gray-800/40 opacity-40 bg-transparent"
            }`}
          >
            Gridlines: {showGridLines ? "On" : "Off"}
          </button>
        </div>
      </div>

      {/* The actual high performance Canvas Grid Container */}
      <div 
        ref={containerRef}
        className="w-full h-[240px] relative rounded-xl overflow-hidden bg-black/40 border border-gray-900 cursor-crosshair flex items-center justify-center"
      >
        <canvas 
          ref={canvasRef} 
          className="absolute inset-0 w-full h-full block" 
        />
        
        {/* Faint overlay info text when mouse is not active */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
          <div className="text-center px-6 animate-pulse opacity-45 flex flex-col items-center gap-1.5">
            <Zap size={14} className="text-[#45f3ff]" />
            <span className="text-[10px] font-mono tracking-widest uppercase font-semibold">
              Move Cursor Over Canvas To Engage AI Solver
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
