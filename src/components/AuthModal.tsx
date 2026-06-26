import { useState, FormEvent } from "react";
import { X, Lock, Mail, User as UserIcon, AlertCircle } from "lucide-react";
import { User } from "../types";

interface AuthModalProps {
  onClose: () => void;
  onAuthSuccess: (user: User, token: string) => void;
  isLightMode: boolean;
}

export default function AuthModal({ onClose, onAuthSuccess, isLightMode }: AuthModalProps) {
  const [view, setView] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const url = view === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload = view === "login" 
      ? { email, password } 
      : { email, username, password };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      onAuthSuccess(data.user, data.token);
      onClose();
    } catch (err: any) {
      setError(err.message || "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-1000 flex items-center justify-center p-4">
      <div 
        className={`w-full max-w-md p-6 rounded-2xl border relative transition-colors duration-300 ${
          isLightMode 
            ? "bg-white border-gray-200 text-gray-800 shadow-2xl" 
            : "bg-[#1f2833]/90 border-[#66fcf1]/15 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
        }`}
      >
        <button 
          onClick={onClose}
          className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
            isLightMode 
              ? "border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-600 hover:text-red-500" 
              : "border-[#66fcf1]/15 bg-[#0b0c10]/50 text-gray-400 hover:text-red-400"
          }`}
        >
          <X size={16} />
        </button>

        <div className="mb-6">
          <h2 className="text-2xl font-bold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#45f3ff] to-[#b066ff]">
            {view === "login" ? "Welcome Back" : "Create Account"}
          </h2>
          <p className={`text-sm mt-1 ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
            {view === "login" 
              ? "Access your coins, plans, and upscale history from any device." 
              : "Join now to get 20 free daily coins and unlock full history."}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg flex items-start gap-2.5 bg-red-500/10 border border-red-500/30 text-red-400 text-xs leading-relaxed">
            <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5 opacity-80">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50">
                <Mail size={16} />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full pl-10 pr-4 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-1 ${
                  isLightMode
                    ? "bg-gray-50 border-gray-200 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-gray-800"
                    : "bg-[#0b0c10]/45 border-[#66fcf1]/15 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-white"
                }`}
              />
            </div>
          </div>

          {view === "register" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                Username
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50">
                  <UserIcon size={16} />
                </span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="CreativeMaker"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-1 ${
                    isLightMode
                      ? "bg-gray-50 border-gray-200 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-gray-800"
                      : "bg-[#0b0c10]/45 border-[#66fcf1]/15 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-white"
                  }`}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5 opacity-80">
              Password
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50">
                <Lock size={16} />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full pl-10 pr-4 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-1 ${
                  isLightMode
                    ? "bg-gray-50 border-gray-200 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-gray-800"
                    : "bg-[#0b0c10]/45 border-[#66fcf1]/15 focus:border-[#45f3ff] focus:ring-[#45f3ff] text-white"
                }`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg font-bold text-sm bg-gradient-to-r from-[#45f3ff] to-[#b066ff] text-[#0b0c10] hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-1 shadow-lg disabled:opacity-55 cursor-pointer mt-6"
          >
            {loading ? "Authenticating..." : view === "login" ? "Sign In" : "Register Account"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-gray-200/10 text-center">
          <p className={`text-xs ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
            {view === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setView(view === "login" ? "register" : "login");
                setError(null);
              }}
              className="text-[#45f3ff] font-bold hover:underline bg-transparent border-none cursor-pointer"
            >
              {view === "login" ? "Register here" : "Sign in here"}
            </button>
          </p>
        </div>

        {view === "register" && (
          <p className={`text-[10px] text-center mt-3 leading-normal px-2 ${isLightMode ? "text-gray-400" : "text-gray-500"}`}>
            🛡️ To ensure fair coin allocation, accounts are monitored. System limits one account sign-up per user.
          </p>
        )}
      </div>
    </div>
  );
}
