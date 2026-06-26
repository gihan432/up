import { useState, useEffect } from "react";
import { X, Users, Coins, Settings, Database, Edit, RefreshCw, Eye, ShieldAlert, Sparkles, CheckCircle, Trash2, Ban, Unlock } from "lucide-react";
import { User, Transaction, ProcessedImage } from "../types";

interface AdminModalProps {
  onClose: () => void;
  isLightMode: boolean;
}

export default function AdminModal({ onClose, isLightMode }: AdminModalProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [processedImages, setProcessedImages] = useState<ProcessedImage[]>([]);
  const [activeTab, setActiveTab] = useState<"users" | "transactions" | "images">("users");
  const [loading, setLoading] = useState(true);

  // Editing state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editCoins, setEditCoins] = useState<number>(0);
  const [editPlan, setEditPlan] = useState<"free" | "plus" | "pro">("free");
  const [editCycle, setEditCycle] = useState<"monthly" | "annual">("monthly");
  const [editDays, setEditDays] = useState<number>(30);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("alg101_token");
      const headers = { Authorization: `Bearer ${token}` };

      const [usersRes, txRes, imgRes] = await Promise.all([
        fetch("/api/admin/users", { headers }),
        fetch("/api/admin/transactions", { headers }),
        fetch("/api/admin/processed-images", { headers }),
      ]);

      if (usersRes.ok && txRes.ok && imgRes.ok) {
        const usersData = await usersRes.json();
        const txData = await txRes.json();
        const imgData = await imgRes.json();

        setUsers(usersData.users || []);
        setTransactions(txData.transactions || []);
        setProcessedImages(imgData.processedImages || []);
      }
    } catch (err) {
      console.error("Admin data loading failed", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateCoins = async (userId: string) => {
    setSubmittingEdit(true);
    try {
      const token = localStorage.getItem("alg101_token");
      const res = await fetch(`/api/admin/users/${userId}/update-coins`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ coins: Number(editCoins) }),
      });

      if (!res.ok) throw new Error("Coins update failed");
      
      alert("Successfully updated user coins!");
      setEditingUserId(null);
      fetchAdminData();
    } catch (err) {
      alert("Error updating coins");
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleUpdatePlan = async (userId: string) => {
    setSubmittingEdit(true);
    try {
      const token = localStorage.getItem("alg101_token");
      const res = await fetch(`/api/admin/users/${userId}/update-plan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          plan: editPlan,
          billingCycle: editPlan === "free" ? null : editCycle,
          expiresDays: Number(editDays),
        }),
      });

      if (!res.ok) throw new Error("Plan update failed");

      alert("Successfully updated user plan!");
      setEditingUserId(null);
      fetchAdminData();
    } catch (err) {
      alert("Error updating plan");
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleBanUser = async (userId: string) => {
    if (!confirm("Are you sure you want to ban this user? They will be logged out immediately.")) return;
    try {
      const token = localStorage.getItem("alg101_token");
      const res = await fetch(`/api/admin/users/${userId}/ban`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error("Ban failed");

      alert("User has been banned successfully!");
      fetchAdminData();
    } catch (err) {
      alert("Error banning user");
    }
  };

  const handleUnbanUser = async (userId: string) => {
    try {
      const token = localStorage.getItem("alg101_token");
      const res = await fetch(`/api/admin/users/${userId}/unban`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error("Unban failed");

      alert("User has been unbanned successfully!");
      fetchAdminData();
    } catch (err) {
      alert("Error unbanning user");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("CRITICAL WARNING: Are you sure you want to permanently DELETE this user's account? This action is irreversible.")) return;
    try {
      const token = localStorage.getItem("alg101_token");
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error("Deletion failed");

      alert("User account has been permanently deleted!");
      fetchAdminData();
    } catch (err) {
      alert("Error deleting user");
    }
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-1000 flex items-start justify-center p-4 overflow-y-auto">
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

        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert size={22} className="text-[#b066ff]" />
              <h2 className="text-3xl font-extrabold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#b066ff] to-[#45f3ff]">
                Admin Console
              </h2>
            </div>
            <p className={`text-sm mt-1 ${isLightMode ? "text-gray-500" : "text-gray-400"}`}>
              Manage users, overwrite coin ledger balances, assign subscription planes manually, and audit system-wide processed images.
            </p>
          </div>
          <button
            onClick={fetchAdminData}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 font-bold text-xs border transition-all cursor-pointer ${
              isLightMode 
                ? "bg-gray-50 border-gray-200 hover:bg-gray-100" 
                : "bg-[#0b0c10]/40 border-gray-800 hover:text-white"
            }`}
          >
            <RefreshCw size={12} /> Reload System State
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex gap-2.5 mb-8 border-b border-gray-200/5 pb-4">
          <button
            onClick={() => { setActiveTab("users"); setEditingUserId(null); }}
            className={`px-4 py-2 rounded-xl font-bold font-display text-xs border transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "users"
                ? "bg-[#b066ff] border-[#b066ff] text-white shadow"
                : isLightMode 
                  ? "bg-gray-50 border-gray-200 text-gray-700" 
                  : "bg-[#0b0c10]/40 border-gray-800 text-gray-400"
            }`}
          >
            <Users size={14} /> User Accounts ({users.length})
          </button>
          <button
            onClick={() => setActiveTab("transactions")}
            className={`px-4 py-2 rounded-xl font-bold font-display text-xs border transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "transactions"
                ? "bg-[#b066ff] border-[#b066ff] text-white shadow"
                : isLightMode 
                  ? "bg-gray-50 border-gray-200 text-gray-700" 
                  : "bg-[#0b0c10]/40 border-gray-800 text-gray-400"
            }`}
          >
            <Coins size={14} /> Global Ledger Logs ({transactions.length})
          </button>
          <button
            onClick={() => setActiveTab("images")}
            className={`px-4 py-2 rounded-xl font-bold font-display text-xs border transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "images"
                ? "bg-[#b066ff] border-[#b066ff] text-white shadow"
                : isLightMode 
                  ? "bg-gray-50 border-gray-200 text-gray-700" 
                  : "bg-[#0b0c10]/40 border-gray-800 text-gray-400"
            }`}
          >
            <Database size={14} /> Processing History ({processedImages.length})
          </button>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="animate-spin text-[#45f3ff]" size={28} />
            <span className="text-xs opacity-65">Querying central databases...</span>
          </div>
        ) : (
          <div>
            {/* USERS TAB */}
            {activeTab === "users" && (
              <div className="space-y-6">
                <div className={`border rounded-2xl overflow-hidden ${isLightMode ? "border-gray-200" : "border-gray-800"}`}>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className={isLightMode ? "bg-gray-50 text-gray-600 border-b border-gray-200" : "bg-[#1f2833] text-gray-400 border-b border-gray-800"}>
                      <tr>
                        <th className="p-4 font-semibold">User Details</th>
                        <th className="p-4 font-semibold">Reg. Date</th>
                        <th className="p-4 font-semibold text-center">Coins Balance</th>
                        <th className="p-4 font-semibold">Subscription Plan</th>
                        <th className="p-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/5">
                      {users.map((u) => {
                        const isEditing = editingUserId === u.id;
                        return (
                          <tr key={u.id} className={isEditing ? isLightMode ? "bg-cyan-50/30" : "bg-cyan-950/20" : ""}>
                            <td className="p-4">
                              <div className="font-semibold text-sm flex items-center gap-1.5 flex-wrap">
                                {u.username}
                                {u.isAdmin && (
                                  <span className="bg-[#b066ff]/20 text-[#b066ff] text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">
                                    Admin
                                  </span>
                                )}
                                {u.isBanned && (
                                  <span className="bg-red-500/20 text-red-400 text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">
                                    Banned
                                  </span>
                                )}
                              </div>
                              <div className="opacity-55 text-[11px] font-mono mt-0.5">{u.email}</div>
                            </td>
                            <td className="p-4 opacity-75">{formatDate(u.createdAt)}</td>
                            <td className="p-4 text-center">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={editCoins}
                                  onChange={(e) => setEditCoins(Number(e.target.value))}
                                  className={`w-16 px-2 py-1 rounded border text-center text-xs focus:outline-none ${
                                    isLightMode ? "bg-white border-gray-300" : "bg-[#0b0c10] border-gray-700"
                                  }`}
                                />
                              ) : (
                                <span className="font-mono font-bold text-sm text-[#ffd76a]">{u.coins}</span>
                              )}
                            </td>
                            <td className="p-4">
                              {isEditing ? (
                                <div className="flex flex-col gap-1.5">
                                  <select
                                    value={editPlan}
                                    onChange={(e) => setEditPlan(e.target.value as any)}
                                    className={`px-2 py-1 rounded border text-xs focus:outline-none ${
                                      isLightMode ? "bg-white border-gray-300" : "bg-[#0b0c10] border-gray-700 text-white"
                                    }`}
                                  >
                                    <option value="free">Free</option>
                                    <option value="plus">Plus</option>
                                    <option value="pro">Pro</option>
                                  </select>
                                  {editPlan !== "free" && (
                                    <div className="flex gap-1.5">
                                      <select
                                        value={editCycle}
                                        onChange={(e) => setEditCycle(e.target.value as any)}
                                        className={`px-1.5 py-0.5 rounded border text-[10px] focus:outline-none ${
                                          isLightMode ? "bg-white border-gray-300" : "bg-[#0b0c10] border-gray-700 text-white"
                                        }`}
                                      >
                                        <option value="monthly">Monthly</option>
                                        <option value="annual">Annual</option>
                                      </select>
                                      <input
                                        type="number"
                                        value={editDays}
                                        onChange={(e) => setEditDays(Number(e.target.value))}
                                        className={`w-10 px-1 rounded border text-center text-[10px] focus:outline-none ${
                                          isLightMode ? "bg-white border-gray-300" : "bg-[#0b0c10] border-gray-700"
                                        }`}
                                        title="Days left"
                                      />
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col">
                                  <span className={`font-bold capitalize ${u.plan !== "free" ? "text-[#45f3ff]" : "opacity-60"}`}>
                                    {u.plan} {u.billingCycle ? `(${u.billingCycle})` : ""}
                                  </span>
                                  {u.subscriptionExpiresAt && (
                                    <span className="text-[10px] opacity-45 mt-0.5">
                                      Expires: {formatDate(u.subscriptionExpiresAt)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="p-4 text-right">
                              {isEditing ? (
                                <div className="flex gap-1.5 justify-end">
                                  <button
                                    onClick={() => setEditingUserId(null)}
                                    className={`px-2.5 py-1 rounded font-bold text-[10px] uppercase border hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer ${
                                      isLightMode ? "border-gray-200" : "border-gray-800"
                                    }`}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (editCoins !== u.coins) {
                                        handleUpdateCoins(u.id);
                                      } else {
                                        handleUpdatePlan(u.id);
                                      }
                                    }}
                                    disabled={submittingEdit}
                                    className="px-2.5 py-1 rounded font-bold text-[10px] uppercase bg-[#45f3ff] text-[#0b0c10] hover:brightness-110 active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-1.5 justify-end items-center">
                                  <button
                                    onClick={() => {
                                      setEditingUserId(u.id);
                                      setEditCoins(u.coins);
                                      setEditPlan(u.plan);
                                      setEditCycle(u.billingCycle || "monthly");
                                      setEditDays(u.subscriptionExpiresAt ? Math.round((u.subscriptionExpiresAt - Date.now()) / (24 * 60 * 60 * 1000)) : 30);
                                    }}
                                    title="Adjust Plan & Credits"
                                    className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-semibold text-[10px] uppercase transition-colors cursor-pointer ${
                                      isLightMode 
                                        ? "border-gray-200 hover:bg-gray-50 text-gray-700" 
                                        : "border-gray-800 hover:bg-gray-800 text-gray-300"
                                    }`}
                                  >
                                    <Edit size={10} /> Adjust
                                  </button>

                                  {!u.isAdmin && (
                                    <>
                                      {u.isBanned ? (
                                        <button
                                          onClick={() => handleUnbanUser(u.id)}
                                          title="Unban Account"
                                          className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-semibold text-[10px] uppercase transition-colors cursor-pointer ${
                                            isLightMode
                                              ? "border-green-200 hover:bg-green-50 text-green-700"
                                              : "border-green-900/30 hover:bg-green-950/30 text-green-400"
                                          }`}
                                        >
                                          <Unlock size={10} /> Unban
                                        </button>
                                      ) : (
                                        <button
                                          onClick={() => handleBanUser(u.id)}
                                          title="Ban Account"
                                          className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-semibold text-[10px] uppercase transition-colors cursor-pointer ${
                                            isLightMode
                                              ? "border-amber-200 hover:bg-amber-50 text-amber-700"
                                              : "border-amber-900/30 hover:bg-amber-950/30 text-amber-400"
                                          }`}
                                        >
                                          <Ban size={10} /> Ban
                                        </button>
                                      )}

                                      <button
                                        onClick={() => handleDeleteUser(u.id)}
                                        title="Delete Account Permanently"
                                        className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-semibold text-[10px] uppercase transition-colors cursor-pointer ${
                                          isLightMode
                                            ? "border-red-200 hover:bg-red-50 text-red-600"
                                            : "border-red-950/40 hover:bg-red-950/20 text-red-400"
                                        }`}
                                      >
                                        <Trash2 size={10} /> Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TRANSACTIONS TAB */}
            {activeTab === "transactions" && (
              <div className={`border rounded-2xl overflow-hidden max-h-[450px] overflow-y-auto ${isLightMode ? "border-gray-200" : "border-gray-800"}`}>
                <table className="w-full text-left text-xs border-collapse">
                  <thead className={`sticky top-0 z-10 ${isLightMode ? "bg-gray-50 text-gray-600 border-b border-gray-200" : "bg-[#1f2833] text-gray-400 border-b border-gray-800"}`}>
                    <tr>
                      <th className="p-3 font-semibold">Date</th>
                      <th className="p-3 font-semibold">Account Email</th>
                      <th className="p-3 font-semibold">Type</th>
                      <th className="p-3 font-semibold text-center">Amount</th>
                      <th className="p-3 font-semibold">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200/5">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="p-3 opacity-75 whitespace-nowrap">{formatDate(tx.createdAt)}</td>
                        <td className="p-3 font-mono font-medium truncate max-w-[140px]">{tx.email}</td>
                        <td className="p-3 font-semibold capitalize whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            tx.type.includes("subscription") 
                              ? "bg-purple-500/10 text-purple-400" 
                              : tx.type === "purchase" 
                                ? "bg-blue-500/10 text-blue-400" 
                                : "bg-gray-500/10"
                          }`}>
                            {tx.type.replace("_", " ")}
                          </span>
                        </td>
                        <td className={`p-3 font-mono font-bold text-center ${tx.amount >= 0 ? "text-green-400" : "text-red-400"}`}>
                          {tx.amount >= 0 ? "+" : ""}{tx.amount}
                        </td>
                        <td className="p-3 opacity-80 max-w-sm truncate" title={tx.description}>{tx.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* IMAGES TAB */}
            {activeTab === "images" && (
              <div className={`border rounded-2xl overflow-hidden max-h-[450px] overflow-y-auto ${isLightMode ? "border-gray-200" : "border-gray-800"}`}>
                <table className="w-full text-left text-xs border-collapse">
                  <thead className={`sticky top-0 z-10 ${isLightMode ? "bg-gray-50 text-gray-600 border-b border-gray-200" : "bg-[#1f2833] text-gray-400 border-b border-gray-800"}`}>
                    <tr>
                      <th className="p-3 font-semibold">Date</th>
                      <th className="p-3 font-semibold">Filename</th>
                      <th className="p-3 font-semibold text-center">Factor</th>
                      <th className="p-3 font-semibold">Preset</th>
                      <th className="p-3 font-semibold text-center">Cost Charged</th>
                      <th className="p-3 font-semibold text-right">Inference Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200/5">
                    {processedImages.map((img) => (
                      <tr key={img.id}>
                        <td className="p-3 opacity-75">{formatDate(img.createdAt)}</td>
                        <td className="p-3 font-medium truncate max-w-xs">{img.filename}</td>
                        <td className="p-3 text-center font-mono font-bold text-[#b066ff]">{img.scale}X</td>
                        <td className="p-3 font-mono capitalize">{img.preset}</td>
                        <td className="p-3 text-center font-mono">{img.cost} coins</td>
                        <td className="p-3 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            img.status === "success" 
                              ? "bg-green-500/10 text-green-400" 
                              : "bg-red-500/10 text-red-400"
                          }`}>
                            {img.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
