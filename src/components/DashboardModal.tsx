import { useState, useEffect } from "react";
import { X, Calendar, DollarSign, Image, Coins, History, Ban, Sparkles, RefreshCw, AlertCircle } from "lucide-react";
import { User, Transaction, ProcessedImage } from "../types";

interface DashboardModalProps {
  onClose: () => void;
  user: User;
  onUpdateUser: (user: User) => void;
  isLightMode: boolean;
}

export default function DashboardModal({
  onClose,
  user,
  onUpdateUser,
  isLightMode,
}: DashboardModalProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [processedImages, setProcessedImages] = useState<ProcessedImage[]>([]);
  const [countdownText, setCountdownText] = useState("24:00:00");
  const [claimLoading, setClaimLoading] = useState(false);
  const [cancellingSub, setCancellingSub] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Fetch histories on mount
  useEffect(() => {
    fetchHistory();
  }, [user]);

  const fetchHistory = async () => {
    try {
      const token = localStorage.getItem("alg101_token");
      const headers = { Authorization: `Bearer ${token}` };

      const [txRes, imgRes] = await Promise.all([
        fetch("/api/user/transactions", { headers }),
        fetch("/api/user/processed-images", { headers }),
      ]);

      if (txRes.ok && imgRes.ok) {
        const txData = await txRes.json();
        const imgData = await imgRes.json();
        setTransactions(txData.transactions || []);
        setProcessedImages(imgData.processedImages || []);
      }
    } catch (err) {
      console.error("Error loading user histories", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Claim Daily Free Coins
  const handleClaimFree = async () => {
    setClaimLoading(true);
    try {
      const res = await fetch("/api/user/claim-free", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("alg101_token")}`,
        },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Claim failed");

      onUpdateUser(data.user);
      fetchHistory();
      alert("🎉 Claimed! Your daily allowance has been reset to 20 coins.");
    } catch (err: any) {
      alert(err.message || "Could not claim daily allowance.");
    } finally {
      setClaimLoading(false);
    }
  };

  // Cancel Subscription
  const handleCancelSub = async () => {
    if (!confirm("Are you sure you want to cancel your active subscription? You will lose unlimited upscaling benefits.")) return;
    setCancellingSub(true);
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("alg101_token")}`,
        },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancellation failed");

      onUpdateUser(data.user);
      fetchHistory();
    } catch (err: any) {
      alert(err.message || "Cancellation failed");
    } finally {
      setCancellingSub(false);
    }
  };

  // Countdown timer logic
  useEffect(() => {
    const tick = () => {
      if (!user.lastFreeClaimedAt) {
        setCountdownText("Ready to claim!");
        return;
      }

      const elapsed = Date.now() - user.lastFreeClaimedAt;
      const resetInterval = 24 * 60 * 60 * 1000;
      const remaining = resetInterval - elapsed;

      if (remaining <= 0) {
        setCountdownText("Ready to claim!");
      } else {
        const h = Math.floor(remaining / 3600000);
        const m = Math.floor((remaining % 3600000) / 60000);
        const s = Math.floor((remaining % 60000) / 1000);
        setCountdownText(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [user.lastFreeClaimedAt]);

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isUnlimited = user.plan !== "free";
  const isClaimReady = !user.lastFreeClaimedAt || (Date.now() - user.lastFreeClaimedAt >= 24 * 60 * 60 * 1000);

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-1000 flex items-start justify-center p-4 overflow-y-auto">
      <div 
        className={`w-full max-w-4xl rounded-3xl border p-6 md:p-8 relative mt-10 mb-10 transition-colors duration-300 ${
          isLightMode 
            ? "bg-white border-gray-200 text-gray-800 shadow-2xl" 
            : "bg-[#1f2833]/95 border-[#66fcf1]/15 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
        }`}
      >
        <button 
          onClick={onClose}
          className={`absolute top-6 right-6 w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
            isLightMode 
              ? "border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-red-500" 
              : "border-[#66fcf1]/15 bg-[#0b0c10]/50 text-gray-400 hover:text-red-400"
          }`}
        >
          <X size={18} />
        </button>

        <div className="mb-6">
          <h2 className="text-3xl font-extrabold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">
            User Dashboard
          </h2>
          <p className={`text-sm mt-1 ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
            Manage your daily coin allotments, view transactions, active subscription status, and download history.
          </p>
        </div>

        {/* User Status Profile Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className={`p-4 rounded-xl border flex flex-col justify-between ${isLightMode ? "bg-gray-50 border-gray-100" : "bg-[#0b0c10]/35 border-gray-800"}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold opacity-60">Coin Balance</span>
              <Coins size={14} className="text-[#ffd76a]" />
            </div>
            <div className="text-2xl font-bold font-display">{isUnlimited ? "∞" : user.coins}</div>
            <span className="text-[10px] text-gray-500 font-sans mt-1">Credits currently available</span>
          </div>

          <div className={`p-4 rounded-xl border flex flex-col justify-between ${isLightMode ? "bg-gray-50 border-gray-100" : "bg-[#0b0c10]/35 border-gray-800"}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold opacity-60">Reset Timer</span>
              <RefreshCw size={14} className="text-[#45f3ff]" />
            </div>
            <div className={`text-2xl font-bold font-display ${isClaimReady ? "text-green-400" : ""}`}>{countdownText}</div>
            {isClaimReady ? (
              <button
                onClick={handleClaimFree}
                disabled={claimLoading}
                className="mt-1.5 px-3 py-1 rounded bg-[#45f3ff] text-[#0b0c10] font-bold text-[10px] uppercase cursor-pointer hover:brightness-110 active:scale-[0.97]"
              >
                {claimLoading ? "Claiming..." : "Claim Daily Allowance"}
              </button>
            ) : (
              <span className="text-[10px] text-gray-500 font-sans mt-1">Countdown to daily reset</span>
            )}
          </div>

          <div className={`p-4 rounded-xl border flex flex-col justify-between ${isLightMode ? "bg-gray-50 border-gray-100" : "bg-[#0b0c10]/35 border-gray-800"}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold opacity-60">Active Plan</span>
              <Sparkles size={14} className="text-[#b066ff]" />
            </div>
            <div className="text-2xl font-bold font-display capitalize text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">
              {user.plan} {user.billingCycle ? `(${user.billingCycle})` : ""}
            </div>
            {user.plan !== "free" ? (
              <button
                onClick={handleCancelSub}
                disabled={cancellingSub}
                className="mt-1.5 px-3 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold text-[10px] border border-red-500/20 uppercase cursor-pointer text-left w-max"
              >
                {cancellingSub ? "Cancelling..." : "Cancel Subscription"}
              </button>
            ) : (
              <span className="text-[10px] text-gray-500 font-sans mt-1">Free limited tier account</span>
            )}
          </div>

          <div className={`p-4 rounded-xl border flex flex-col justify-between ${isLightMode ? "bg-gray-50 border-gray-100" : "bg-[#0b0c10]/35 border-gray-800"}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wider font-semibold opacity-60">Images Processed</span>
              <Image size={14} className="text-[#3a86c8]" />
            </div>
            <div className="text-2xl font-bold font-display">{processedImages.length}</div>
            <span className="text-[10px] text-gray-500 font-sans mt-1">Total lifetime AI edits</span>
          </div>
        </div>

        {/* Segmented Table Logs */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <History size={15} className="text-[#45f3ff]" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Image Processing History</h3>
            </div>
            <div className={`border rounded-xl overflow-hidden max-h-52 overflow-y-auto ${isLightMode ? "border-gray-200" : "border-gray-800"}`}>
              <table className="w-full text-left text-xs border-collapse">
                <thead className={`sticky top-0 z-10 ${isLightMode ? "bg-gray-100 text-gray-600" : "bg-[#1f2833] text-gray-400"}`}>
                  <tr className="border-b border-gray-200/10">
                    <th className="p-3">Date</th>
                    <th className="p-3">Filename</th>
                    <th className="p-3">Upscale Factor</th>
                    <th className="p-3">Cost</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/5">
                  {processedImages.length > 0 ? (
                    processedImages.map((img) => (
                      <tr key={img.id}>
                        <td className="p-3 opacity-85">{formatDate(img.createdAt)}</td>
                        <td className="p-3 truncate max-w-xs font-medium">{img.filename}</td>
                        <td className="p-3 font-mono font-bold text-[#b066ff]">{img.scale}X</td>
                        <td className="p-3 font-mono font-semibold">{img.cost} coin{img.cost === 1 ? "" : "s"}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            img.status === "success" 
                              ? "bg-green-500/10 text-green-400" 
                              : "bg-red-500/10 text-red-400"
                          }`}>
                            {img.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-6 text-center opacity-40 font-medium">
                        No processed image logs found for this account.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Coins size={15} className="text-[#ffd76a]" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Coin Transaction History</h3>
            </div>
            <div className={`border rounded-xl overflow-hidden max-h-52 overflow-y-auto ${isLightMode ? "border-gray-200" : "border-gray-800"}`}>
              <table className="w-full text-left text-xs border-collapse">
                <thead className={`sticky top-0 z-10 ${isLightMode ? "bg-gray-100 text-gray-600" : "bg-[#1f2833] text-gray-400"}`}>
                  <tr className="border-b border-gray-200/10">
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Balance After</th>
                    <th className="p-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/5">
                  {transactions.length > 0 ? (
                    transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="p-3 opacity-85">{formatDate(tx.createdAt)}</td>
                        <td className="p-3 capitalize font-semibold">{tx.type.replace("_", " ")}</td>
                        <td className={`p-3 font-mono font-bold ${tx.amount >= 0 ? "text-green-400" : "text-red-400"}`}>
                          {tx.amount >= 0 ? "+" : ""}{tx.amount}
                        </td>
                        <td className="p-3 font-mono opacity-85">{tx.balanceAfter}</td>
                        <td className="p-3 opacity-75 truncate max-w-sm">{tx.description}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-6 text-center opacity-40 font-medium">
                        No coin transactions logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
