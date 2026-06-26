import { useState } from "react";
import { X, Check, ArrowRight, Zap, Info, Radio, Database } from "lucide-react";
import { User } from "../types";

interface PricingModalProps {
  onClose: () => void;
  user: User | null;
  onUpdateUser: (user: User) => void;
  isLightMode: boolean;
  initialTab?: "plans" | "coins";
  onOpenAuth: () => void;
}

export default function PricingModal({
  onClose,
  user,
  onUpdateUser,
  isLightMode,
  initialTab = "plans",
  onOpenAuth
}: PricingModalProps) {
  const [tab, setTab] = useState<"plans" | "coins">(initialTab);
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  
  // Webhook Simulator States
  const [simEmail, setSimEmail] = useState(user?.email || "");
  const [simWebhookType, setSimWebhookType] = useState("payment_intent.succeeded");
  const [simCoinsCount, setSimCoinsCount] = useState("500");
  const [simPlanId, setSimPlanId] = useState("plus");
  const [simMessage, setSimMessage] = useState<string | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  const handleSubscribe = async (planId: string) => {
    window.open("https://chat.whatsapp.com/GJBxA07P4kT2A4aRePNQE9?s=cl&p=a&ilr=1", "_blank");
  };

  const handleBuyPack = async (packId: string) => {
    window.open("https://chat.whatsapp.com/GJBxA07P4kT2A4aRePNQE9?s=cl&p=a&ilr=1", "_blank");
  };

  const triggerSimulatedWebhook = async () => {
    window.open("https://chat.whatsapp.com/GJBxA07P4kT2A4aRePNQE9?s=cl&p=a&ilr=1", "_blank");
  };

  const PLANS = [
    {
      id: "free",
      name: "Free Plan",
      monthlyPrice: 0,
      annualPrice: 0,
      badge: "Basic Access",
      features: [
        "20 daily coins (non-accumulating)",
        "Standard processing speed",
        "Watermark-free images",
        "Maximum 8x upscale support",
        "Self-service community support",
      ],
    },
    {
      id: "plus",
      name: "Plus Plan",
      monthlyPrice: 12,
      annualPrice: 115,
      badge: "Most Popular",
      features: [
        "200 coins / month (2,400 coins / year)",
        "Deducted from balance per upscale",
        "Faster processing queue",
        "Priority acceleration servers",
        "Batch image processing enabled",
        "High-resolution standard outputs",
        "Completely ad-free workflow",
      ],
      featured: true,
    },
    {
      id: "pro",
      name: "Pro Plan",
      monthlyPrice: 28,
      annualPrice: 269,
      badge: "Power Users",
      features: [
        "Everything in Plus, plus:",
        "Fastest on-device engine priority",
        "Multi-image batch uploads",
        "Ultra HD highest resolution output",
        "Access to experimental neural models",
        "Priority 24/7 dedicated support",
      ],
    },
  ];

  const PACKS = [
    { id: "starter", name: "Starter", coins: 100, price: 2.99, desc: "Great for light edits" },
    { id: "standard", name: "Standard", coins: 500, price: 9.99, desc: "Our most popular pack", popular: true },
    { id: "pro", name: "Pro Pack", coins: 2000, price: 29.99, desc: "For designers & creators" },
    { id: "mega", name: "Mega Pack", coins: 10000, price: 99.99, desc: "Bulk enterprise allowance" },
  ];

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-1000 flex items-start justify-center p-4 overflow-y-auto">
      <div 
        className={`w-full max-w-5xl rounded-3xl border p-6 md:p-8 relative mt-10 mb-10 transition-colors duration-300 ${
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

        {/* Modal Header Tabs */}
        <div className="flex gap-2.5 mb-8">
          <button
            onClick={() => setTab("plans")}
            className={`px-5 py-2.5 rounded-xl font-bold font-display text-sm border transition-all cursor-pointer ${
              tab === "plans"
                ? "bg-[#45f3ff] border-[#45f3ff] text-[#0b0c10] shadow-[0_0_15px_rgba(69,243,255,0.25)]"
                : isLightMode 
                  ? "bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-700" 
                  : "bg-[#0b0c10]/40 border-gray-800 text-gray-400 hover:text-white"
            }`}
          >
            Subscription Plans
          </button>
          <button
            onClick={() => setTab("coins")}
            className={`px-5 py-2.5 rounded-xl font-bold font-display text-sm border transition-all cursor-pointer ${
              tab === "coins"
                ? "bg-[#45f3ff] border-[#45f3ff] text-[#0b0c10] shadow-[0_0_15px_rgba(69,243,255,0.25)]"
                : isLightMode 
                  ? "bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-700" 
                  : "bg-[#0b0c10]/40 border-gray-800 text-gray-400 hover:text-white"
            }`}
          >
            Buy Coins Packs
          </button>
        </div>

        {tab === "plans" ? (
          <div>
            <div className="mb-6">
              <h2 className="text-3xl font-extrabold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">
                Upgrade Your Upscaling
              </h2>
              <p className={`text-sm mt-1 max-w-2xl ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
                Free coins reset every 24 hours. Choose a premium plan to unlock unlimited image upscaling, high-priority processing channels, and experimental models.
              </p>
            </div>

            {/* Monthly/Annual Toggle */}
            <div className="mb-8 flex">
              <div className={`p-1 rounded-full border flex gap-1 ${isLightMode ? "bg-gray-100 border-gray-200" : "bg-[#0b0c10]/60 border-gray-800"}`}>
                <button
                  onClick={() => setCycle("monthly")}
                  className={`px-4 py-1.5 rounded-full font-bold text-xs transition-all cursor-pointer ${
                    cycle === "monthly"
                      ? "bg-gradient-to-r from-[#45f3ff] to-[#3a86c8] text-[#0b0c10] shadow"
                      : isLightMode ? "text-gray-600 hover:text-gray-900" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  onClick={() => setCycle("annual")}
                  className={`px-4 py-1.5 rounded-full font-bold text-xs transition-all flex items-center gap-1 cursor-pointer ${
                    cycle === "annual"
                      ? "bg-gradient-to-r from-[#45f3ff] to-[#3a86c8] text-[#0b0c10] shadow"
                      : isLightMode ? "text-gray-600 hover:text-gray-900" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Annual Billing
                  <span className="bg-[#b066ff] text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded-md uppercase tracking-wider">
                    Save 20%
                  </span>
                </button>
              </div>
            </div>

            {/* Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PLANS.map((plan) => {
                const isCurrent = user?.plan === plan.id && (plan.id === "free" || user?.billingCycle === cycle);
                const price = cycle === "annual" ? plan.annualPrice : plan.monthlyPrice;
                const periodText = plan.id === "free" ? "forever" : cycle === "annual" ? "year" : "month";

                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-6 flex flex-col relative transition-all duration-300 ${
                      plan.featured
                        ? isLightMode
                          ? "bg-gray-50 border-[#b066ff] shadow-xl md:-translate-y-2 ring-1 ring-[#b066ff]/30"
                          : "bg-[#1f2833]/50 border-[#b066ff] shadow-[0_12px_40px_rgba(176,102,255,0.15)] md:-translate-y-2 ring-1 ring-[#b066ff]/20"
                        : isLightMode
                          ? "bg-white border-gray-200 hover:border-gray-300 shadow-sm"
                          : "bg-[#0b0c10]/25 border-gray-800 hover:border-gray-700"
                    }`}
                  >
                    {plan.featured && (
                      <span className="absolute top-0 right-6 -translate-y-1/2 bg-gradient-to-r from-[#b066ff] to-[#45f3ff] text-[#0b0c10] font-extrabold text-[10px] px-3 py-1 rounded-full uppercase tracking-wider shadow">
                        {plan.badge}
                      </span>
                    )}

                    <div className="font-display font-bold text-lg">{plan.name}</div>
                    
                    <div className="my-5 flex items-baseline gap-1.5">
                      <span className="text-4xl font-extrabold font-display tracking-tight">
                        ${price}
                      </span>
                      <span className={`text-xs ${isLightMode ? "text-gray-400" : "text-gray-500"}`}>
                        / {periodText}
                      </span>
                    </div>

                    <ul className="space-y-3 mb-8 flex-1">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm leading-snug">
                          <Check size={16} className="text-[#45f3ff] flex-shrink-0 mt-0.5" />
                          <span className={isLightMode ? "text-gray-600" : "text-gray-300"}>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      onClick={() => handleSubscribe(plan.id)}
                      disabled={isCurrent || loadingAction === `sub_${plan.id}`}
                      className={`w-full py-2.5 rounded-xl font-bold text-sm tracking-wide active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        isCurrent
                          ? isLightMode
                            ? "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
                            : "bg-[#0b0c10]/40 text-gray-500 border border-gray-800 cursor-not-allowed"
                          : plan.featured
                            ? "bg-gradient-to-r from-[#45f3ff] to-[#b066ff] text-[#0b0c10] shadow-md hover:brightness-110"
                            : isLightMode
                              ? "bg-gray-900 text-white hover:bg-black"
                              : "bg-[#0b0c10]/80 text-[#45f3ff] border border-[#45f3ff]/30 hover:border-[#45f3ff] hover:bg-[#45f3ff]/5"
                      }`}
                    >
                      {loadingAction === `sub_${plan.id}` ? (
                        "Configuring..."
                      ) : isCurrent ? (
                        "Active Plan"
                      ) : plan.id === "free" ? (
                        "Downgrade"
                      ) : (
                        <>
                          Subscribe Now <ArrowRight size={15} />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Feature Matrix Table */}
            <div className="mt-12 overflow-x-auto rounded-xl border border-gray-200/10 hidden md:block">
              <table className={`w-full text-left text-sm border-collapse ${isLightMode ? "text-gray-700" : "text-gray-300"}`}>
                <thead>
                  <tr className={isLightMode ? "bg-gray-50 border-b border-gray-100" : "bg-[#0b0c10]/40 border-b border-gray-800"}>
                    <th className="p-4 font-semibold text-xs uppercase tracking-wider text-gray-500">Compare Matrix</th>
                    <th className="p-4 font-semibold text-xs uppercase tracking-wider text-center">Free</th>
                    <th className="p-4 font-semibold text-xs uppercase tracking-wider text-center">Plus</th>
                    <th className="p-4 font-semibold text-xs uppercase tracking-wider text-center">Pro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/5">
                  <tr>
                    <td className="p-4 font-medium">Daily Coin Allowance</td>
                    <td className="p-4 text-center">20 free / day</td>
                    <td className="p-4 text-center">20 free / day</td>
                    <td className="p-4 text-center">20 free / day</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">One-Time / Recurring Coin Grant</td>
                    <td className="p-4 text-center">—</td>
                    <td className="p-4 text-center font-bold text-cyan-400">200 coins / month</td>
                    <td className="p-4 text-center text-green-400 font-bold">UNLIMITED (∞)</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">Upscaling Consumption</td>
                    <td className="p-4 text-center text-red-400">Deducted from balance</td>
                    <td className="p-4 text-center text-red-400">Deducted from balance</td>
                    <td className="p-4 text-center text-green-400 font-bold">UNLIMITED (0 coins)</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">Max Zoom Factor</td>
                    <td className="p-4 text-center">8X support</td>
                    <td className="p-4 text-center">8X support</td>
                    <td className="p-4 text-center">8X support</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">Batch Tiling Engine</td>
                    <td className="p-4 text-center">—</td>
                    <td className="p-4 text-center">Standard Queue</td>
                    <td className="p-4 text-center font-bold text-purple-400">High-Concurrency multi-image</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">Premium AI Models</td>
                    <td className="p-4 text-center">—</td>
                    <td className="p-4 text-center">—</td>
                    <td className="p-4 text-center">Experimental Access</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium">Advertisements</td>
                    <td className="p-4 text-center">Sponsored banners</td>
                    <td className="p-4 text-center">Ad-Free</td>
                    <td className="p-4 text-center">Ad-Free</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-8">
              <h2 className="text-3xl font-extrabold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">
                Purchase Coin Packs
              </h2>
              <p className={`text-sm mt-1 max-w-2xl ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
                Coins are instant, never expire, and stack directly on top of your daily free allowance. Buy as many packs as you need.
              </p>
            </div>

            {/* Packs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className={`rounded-2xl border p-5 text-center flex flex-col transition-all duration-300 hover:-translate-y-1.5 ${
                    pack.popular
                      ? isLightMode
                        ? "bg-gray-50 border-[#45f3ff] shadow-lg ring-1 ring-[#45f3ff]/25"
                        : "bg-[#1f2833]/50 border-[#45f3ff] shadow-[0_12px_40px_rgba(69,243,255,0.15)] ring-1 ring-[#45f3ff]/20"
                      : isLightMode
                        ? "bg-white border-gray-200"
                        : "bg-[#0b0c10]/25 border-gray-800"
                  }`}
                >
                  <div className="font-semibold text-xs uppercase tracking-widest text-[#b066ff] mb-2.5">
                    {pack.name}
                  </div>
                  
                  <div className="text-4xl font-extrabold font-display text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400 mb-0.5">
                    {pack.coins.toLocaleString()}
                  </div>
                  <div className={`text-xs font-semibold uppercase tracking-wider mb-4 ${isLightMode ? "text-gray-400" : "text-gray-500"}`}>
                    Credits
                  </div>

                  <p className={`text-xs mb-6 ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
                    {pack.desc}
                  </p>

                  <div className="text-xl font-bold font-display text-[#45f3ff] mb-5">
                    ${pack.price}
                  </div>

                  <button
                    onClick={() => handleBuyPack(pack.id)}
                    disabled={loadingAction === `pack_${pack.id}`}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs tracking-wider uppercase active:scale-[0.98] transition-all cursor-pointer ${
                      pack.popular
                        ? "bg-gradient-to-r from-[#45f3ff] to-[#3a86c8] text-[#0b0c10] shadow hover:brightness-110"
                        : isLightMode
                          ? "bg-gray-900 text-white hover:bg-black"
                          : "bg-[#0b0c10]/80 text-white border border-gray-800 hover:border-gray-700"
                    }`}
                  >
                    {loadingAction === `pack_${pack.id}` ? "Processing..." : "Buy Credits"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===================== WEBHOOK SIMULATOR CONSOLE ===================== */}
        <div className={`mt-12 p-5 rounded-2xl border ${
          isLightMode 
            ? "bg-gray-50 border-gray-200 text-gray-700" 
            : "bg-[#07080c] border-[#66fcf1]/10 text-gray-300"
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <Database size={16} className="text-[#b066ff]" />
            <h4 className="text-sm font-bold font-display uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#b066ff] to-[#45f3ff]">
              Stripe Webhook Simulation Console
            </h4>
          </div>
          <p className="text-xs mb-4 leading-normal opacity-75">
            Because payments and accounts are secure, the backend provides an API Webhook Endpoint (`/api/billing/webhook`) to handle asynchronous payment, cancellation, and renewal events. Play with the triggers below to simulate Stripe callbacks!
          </p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Target Account Email</span>
              <input
                type="email"
                value={simEmail}
                onChange={(e) => setSimEmail(e.target.value)}
                placeholder="user@example.com"
                className={`px-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                  isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/65 border-gray-800"
                }`}
              />
            </div>

            <div className="flex flex-col col-span-1 md:col-span-2">
              <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Simulated Webhook Event Type</span>
              <select
                value={simWebhookType}
                onChange={(e) => setSimWebhookType(e.target.value)}
                className={`px-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                  isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/65 border-gray-800 text-white"
                }`}
              >
                <option value="payment_intent.succeeded">payment_intent.succeeded (Credit Coin Pack)</option>
                <option value="subscription.renewed">subscription.renewed (Successful Subscription/Renewal)</option>
                <option value="charge.failed">charge.failed (Renewal Charge Failed - Downgrade to Free)</option>
                <option value="subscription.cancelled">subscription.cancelled (Remote Subscription Cancellation)</option>
              </select>
            </div>

            <div className="flex flex-col">
              {simWebhookType === "payment_intent.succeeded" ? (
                <>
                  <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Coins Count</span>
                  <input
                    type="number"
                    value={simCoinsCount}
                    onChange={(e) => setSimCoinsCount(e.target.value)}
                    className={`px-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                      isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/65 border-gray-800"
                    }`}
                  />
                </>
              ) : simWebhookType === "subscription.renewed" ? (
                <>
                  <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Plan Target</span>
                  <select
                    value={simPlanId}
                    onChange={(e) => setSimPlanId(e.target.value)}
                    className={`px-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                      isLightMode ? "bg-white border-gray-200" : "bg-[#1f2833]/65 border-gray-800 text-white"
                    }`}
                  >
                    <option value="plus">Plus Plan</option>
                    <option value="pro">Pro Plan</option>
                  </select>
                </>
              ) : (
                <>
                  <span className="text-[10px] uppercase font-bold text-gray-500 mb-1">Args</span>
                  <div className="text-xs text-gray-500 mt-1">N/A</div>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-gray-200/5 pt-4">
            <button
              onClick={triggerSimulatedWebhook}
              disabled={simLoading}
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-red-500 to-amber-500 hover:brightness-110 text-white font-bold text-xs tracking-wider uppercase active:scale-[0.98] transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              🚀 Fire Simulated Webhook Callback
            </button>
            {simMessage && (
              <span className="text-xs font-mono select-all leading-normal text-right max-w-lg">
                {simMessage}
              </span>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
