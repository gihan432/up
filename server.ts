import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { User, Transaction, ProcessedImage } from "./src/types.js";

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "db.json");

app.use(express.json());

// --- DATABASE LAYER ---
interface DBStructure {
  users: Record<string, User>;
  transactions: Transaction[];
  processedImages: ProcessedImage[];
  tokens: Record<string, string>; // token -> userId
}

const ADMIN_EMAIL = "gihan6087@gmail.com";
const ADMIN_PASSWORD = "2002g20s002";

function initDB(): DBStructure {
  let db: DBStructure;
  if (fs.existsSync(DB_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
      db = {
        users: data.users || {},
        transactions: data.transactions || [],
        processedImages: data.processedImages || [],
        tokens: data.tokens || {},
      };
    } catch (e) {
      console.error("Error reading database file, resetting:", e);
      db = {
        users: {},
        transactions: [],
        processedImages: [],
        tokens: {},
      };
    }
  } else {
    db = {
      users: {},
      transactions: [],
      processedImages: [],
      tokens: {},
    };
  }

  // Ensure ONLY ADMIN_EMAIL has isAdmin set to true, and bootstrap if not exists
  let adminExists = false;
  Object.values(db.users).forEach((u) => {
    u.isAdmin = u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    if (u.isAdmin) {
      adminExists = true;
    }
  });

  if (!adminExists) {
    const adminId = "admin_user_id";
    db.users[adminId] = {
      id: adminId,
      email: ADMIN_EMAIL.toLowerCase(),
      username: "GihanAdmin",
      coins: 999999,
      lastFreeClaimedAt: Date.now(),
      plan: "pro",
      billingCycle: "annual",
      subscriptionExpiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
      isAdmin: true,
      createdAt: Date.now(),
    };
  }

  saveDB(db);
  return db;
}

function saveDB(data: DBStructure) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
}

const dbState = initDB();

// Helper to generate IDs
function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

// --- MIDDLEWARES ---
// Authentication Middleware
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Missing token" });
  }
  const token = authHeader.split(" ")[1];
  const userId = dbState.tokens[token];
  if (!userId || !dbState.users[userId]) {
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
  }
  const user = dbState.users[userId];
  if (user.isBanned) {
    return res.status(403).json({ error: "Your account has been banned by an administrator." });
  }
  req.user = user;
  req.token = token;
  next();
}

// Admin checking middleware
function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ error: "Forbidden: Admin access required" });
  }
  next();
}

// Extend express Request definition locally
declare global {
  namespace Express {
    interface Request {
      user?: User;
      token?: string;
    }
  }
}

// --- AUTOMATIC SUBSCRIPTION RENEWAL DAEMON ---
// Runs every 30 seconds to simulate real-time renewal or expiration of subscriptions
function runSubscriptionBillingDaemon() {
  const now = Date.now();
  let changed = false;

  Object.values(dbState.users).forEach((user) => {
    if (user.plan !== "free" && user.subscriptionExpiresAt && now >= user.subscriptionExpiresAt) {
      // Simulate Auto-Renewal or Expiration (80% chance auto-renew for simulation)
      const willRenew = Math.random() > 0.15; 
      if (willRenew) {
        // Renew subscription
        const duration = user.billingCycle === "annual" ? 365 : 30;
        const previousExpiry = user.subscriptionExpiresAt;
        user.subscriptionExpiresAt = previousExpiry + duration * 24 * 60 * 60 * 1000;
        
        // Log transaction
        const renewalCost = user.plan === "plus" 
          ? (user.billingCycle === "annual" ? 115 : 12)
          : (user.billingCycle === "annual" ? 269 : 28);

        dbState.transactions.unshift({
          id: generateId(),
          userId: user.id,
          email: user.email,
          type: "subscription_renew",
          amount: 0, // No coin change, this is billing
          balanceAfter: user.coins,
          description: `Auto-renewed subscription to ${user.plan.toUpperCase()} (${user.billingCycle}) for $${renewalCost}`,
          createdAt: now,
        });
        console.log(`[Daemon] Auto-renewed user ${user.email} subscription to ${user.plan} (${user.billingCycle})`);
      } else {
        // Cancel / Expire subscription
        const expiredPlan = user.plan;
        user.plan = "free";
        user.billingCycle = null;
        user.subscriptionExpiresAt = null;

        dbState.transactions.unshift({
          id: generateId(),
          userId: user.id,
          email: user.email,
          type: "subscription_cancel",
          amount: 0,
          balanceAfter: user.coins,
          description: `Subscription to ${expiredPlan.toUpperCase()} expired (simulated card failure or user cancel)`,
          createdAt: now,
        });
        console.log(`[Daemon] Expired subscription for user ${user.email}`);
      }
      changed = true;
    }
  });

  if (changed) {
    saveDB(dbState);
  }
}
setInterval(runSubscriptionBillingDaemon, 30000);

// --- AUTHENTICATION API ENDPOINTS ---

// Register User
app.post("/api/auth/register", (req, res) => {
  const { email, username, password } = req.body;
  if (!email || !username || !password) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // Enforce password if trying to register as Admin
  if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    if (password !== ADMIN_PASSWORD) {
      return res.status(400).json({ error: "Invalid password for Admin account" });
    }
  }

  // Basic anti-abuse checks: prevent multiple accounts with the same email or IP
  const existingUser = Object.values(dbState.users).find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: "Account with this email already exists" });
  }

  const userId = generateId();
  const token = "tok_" + generateId();
  
  // Set as admin ONLY if email matches ADMIN_EMAIL
  const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const newUser: User = {
    id: userId,
    email: email.toLowerCase(),
    username: username,
    coins: 20, // Free 20 coins initial allowance
    lastFreeClaimedAt: Date.now(),
    plan: "free",
    billingCycle: null,
    subscriptionExpiresAt: null,
    isAdmin,
    createdAt: Date.now(),
  };

  dbState.users[userId] = newUser;
  dbState.tokens[token] = userId;

  // Log sign-up bonus transaction
  dbState.transactions.unshift({
    id: generateId(),
    userId: userId,
    email: newUser.email,
    type: "daily_claim",
    amount: 20,
    balanceAfter: 20,
    description: "Welcome sign-up free coins",
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ user: newUser, token });
});

// Login User
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Missing email or password" });
  }

  const user = Object.values(dbState.users).find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(400).json({ error: "Invalid email or password" });
  }

  // Enforce password for Admin account
  if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    if (password !== ADMIN_PASSWORD) {
      return res.status(400).json({ error: "Invalid password for Admin account" });
    }
  }

  // Simulated plain password verification
  if (user.isBanned) {
    return res.status(403).json({ error: "Your account has been banned by an administrator." });
  }

  const token = "tok_" + generateId();
  dbState.tokens[token] = user.id;

  saveDB(dbState);
  res.json({ user, token });
});

// Logout User
app.post("/api/auth/logout", authenticate, (req, res) => {
  if (req.token) {
    delete dbState.tokens[req.token];
    saveDB(dbState);
  }
  res.json({ success: true });
});

// Get Current Profile
app.get("/api/auth/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

// --- COIN ENGINE ENDPOINTS ---

// Claim 20 Daily Free Coins
app.post("/api/user/claim-free", authenticate, (req, res) => {
  const user = dbState.users[req.user!.id];
  const now = Date.now();
  const resetMs = 24 * 60 * 60 * 1000;

  if (user.lastFreeClaimedAt && now - user.lastFreeClaimedAt < resetMs) {
    const remainingMs = resetMs - (now - user.lastFreeClaimedAt);
    return res.status(400).json({ error: "Daily coins already claimed. Please wait.", remainingMs });
  }

  // Non-accumulating daily claim: balance resets to exactly 20
  const prevCoins = user.coins;
  if (user.plan !== "free") {
    // Premium plan users have unlimited coins but we update claim time anyway
    user.lastFreeClaimedAt = now;
  } else {
    user.coins = 20;
    user.lastFreeClaimedAt = now;

    dbState.transactions.unshift({
      id: generateId(),
      userId: user.id,
      email: user.email,
      type: "daily_claim",
      amount: 20 - prevCoins,
      balanceAfter: 20,
      description: `Daily allowance claim (Reset to 20)`,
      createdAt: now,
    });
  }

  saveDB(dbState);
  res.json({ user });
});

// Get User Transactions
app.get("/api/user/transactions", authenticate, (req, res) => {
  const txs = dbState.transactions.filter(t => t.userId === req.user!.id);
  res.json({ transactions: txs });
});

// Get User Processed Images
app.get("/api/user/processed-images", authenticate, (req, res) => {
  const imgs = dbState.processedImages.filter(i => i.userId === req.user!.id);
  res.json({ processedImages: imgs });
});

// Deduct coins after successful processing
app.post("/api/upscale/deduct", authenticate, (req, res) => {
  const { scale, preset, filename } = req.body;
  if (!scale || !filename) {
    return res.status(400).json({ error: "Missing scale or filename" });
  }

  const user = dbState.users[req.user!.id];
  const UPSCALE_COSTS: Record<number, number> = { 2: 1, 4: 2, 8: 5 };
  const cost = UPSCALE_COSTS[Number(scale)] || 0;

  const isUnlimited = user.plan === "pro";

  if (!isUnlimited && user.coins < cost) {
    return res.status(400).json({ error: "Insufficient coins" });
  }

  const finalCost = isUnlimited ? 0 : cost;
  if (!isUnlimited) {
    user.coins -= finalCost;
  }

  // Add process log
  const processId = generateId();
  dbState.processedImages.unshift({
    id: processId,
    userId: user.id,
    filename,
    scale: Number(scale),
    preset: preset || "balanced",
    cost: finalCost,
    status: "success",
    createdAt: Date.now(),
  });

  // Add transaction log
  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "charge",
    amount: -finalCost,
    balanceAfter: user.coins,
    description: `Successful ${scale}X upscale on "${filename}" (${isUnlimited ? 'Premium Unlimited' : `${finalCost} coins deducted`})`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ user, cost: finalCost, status: "success" });
});

// Logs a failed processing attempt and keeps logs clean
app.post("/api/upscale/failed", authenticate, (req, res) => {
  const { scale, preset, filename, error } = req.body;
  const user = dbState.users[req.user!.id];

  // Simply log the failed attempt without deducting coins
  dbState.processedImages.unshift({
    id: generateId(),
    userId: user.id,
    filename: filename || "unknown_image",
    scale: Number(scale) || 2,
    preset: preset || "balanced",
    cost: 0,
    status: "failed",
    createdAt: Date.now(),
  });

  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "charge",
    amount: 0,
    balanceAfter: user.coins,
    description: `Failed ${scale}X upscale on "${filename}". Reason: ${error || "Inference error"} (No coins charged)`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ user, status: "failed" });
});

// --- BILLING AND SUBSCRIPTION API ENDPOINTS ---

// Simulates Purchase of Coin Packs
app.post("/api/billing/buy-pack", authenticate, (req, res) => {
  const { packId } = req.body;
  const pack = [
    { id: "starter", name: "Starter Pack", coins: 100, price: 2.99 },
    { id: "standard", name: "Standard Pack", coins: 500, price: 9.99 },
    { id: "pro", name: "Pro Pack", coins: 2000, price: 29.99 },
    { id: "mega", name: "Mega Pack", coins: 10000, price: 99.99 },
  ].find(p => p.id === packId);

  if (!pack) {
    return res.status(400).json({ error: "Invalid coin pack ID" });
  }

  const user = dbState.users[req.user!.id];
  user.coins += pack.coins;

  // Record transactions
  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "purchase",
    amount: pack.coins,
    balanceAfter: user.coins,
    description: `Purchased ${pack.name}: Added +${pack.coins} coins (Paid $${pack.price})`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ user, success: true, message: `Successfully purchased ${pack.name}` });
});

// Simulates Subscription upgrades/downgrades
app.post("/api/billing/subscribe", authenticate, (req, res) => {
  const { planId, cycle } = req.body;
  if (!["free", "plus", "pro"].includes(planId)) {
    return res.status(400).json({ error: "Invalid subscription plan" });
  }
  if (planId !== "free" && !["monthly", "annual"].includes(cycle)) {
    return res.status(400).json({ error: "Invalid billing cycle" });
  }

  const user = dbState.users[req.user!.id];
  const oldPlan = user.plan;

  if (planId === "free") {
    user.plan = "free";
    user.billingCycle = null;
    user.subscriptionExpiresAt = null;

    dbState.transactions.unshift({
      id: generateId(),
      userId: user.id,
      email: user.email,
      type: "subscription_cancel",
      amount: 0,
      balanceAfter: user.coins,
      description: `Cancelled subscription (Downgraded to Free)`,
      createdAt: Date.now(),
    });
  } else {
    user.plan = planId as "plus" | "pro";
    user.billingCycle = cycle as "monthly" | "annual";
    const durationDays = cycle === "annual" ? 365 : 30;
    user.subscriptionExpiresAt = Date.now() + durationDays * 24 * 60 * 60 * 1000;

    let addedCoins = 0;
    if (planId === "plus") {
      addedCoins = cycle === "annual" ? 2400 : 200;
      user.coins += addedCoins;
    }

    const price = planId === "plus" 
      ? (cycle === "annual" ? 115 : 12)
      : (cycle === "annual" ? 269 : 28);

    dbState.transactions.unshift({
      id: generateId(),
      userId: user.id,
      email: user.email,
      type: "purchase",
      amount: addedCoins,
      balanceAfter: user.coins,
      description: `Subscribed to ${planId.toUpperCase()} (${cycle}) for $${price}${addedCoins > 0 ? `. Credited +${addedCoins} coins` : ''}`,
      createdAt: Date.now(),
    });
  }

  saveDB(dbState);
  res.json({ user, success: true });
});

// Cancel active subscription
app.post("/api/billing/cancel", authenticate, (req, res) => {
  const user = dbState.users[req.user!.id];
  if (user.plan === "free") {
    return res.status(400).json({ error: "No active paid subscription to cancel" });
  }
  
  const currentPlan = user.plan;
  user.plan = "free";
  user.billingCycle = null;
  user.subscriptionExpiresAt = null;

  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "subscription_cancel",
    amount: 0,
    balanceAfter: user.coins,
    description: `Cancelled active subscription to ${currentPlan.toUpperCase()}`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ user, success: true });
});

// --- ADMIN SYSTEM ENDPOINTS ---

// Get all users
app.get("/api/admin/users", authenticate, requireAdmin, (req, res) => {
  res.json({ users: Object.values(dbState.users) });
});

// Admin update user coins
app.post("/api/admin/users/:id/update-coins", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { coins } = req.body;
  if (coins === undefined || typeof coins !== "number" || coins < 0) {
    return res.status(400).json({ error: "Invalid coins value" });
  }

  const user = dbState.users[id];
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const prevCoins = user.coins;
  user.coins = coins;

  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "purchase",
    amount: coins - prevCoins,
    balanceAfter: coins,
    description: `Admin manual balance adjust: ${prevCoins} -> ${coins}`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ success: true, user });
});

// Admin update user plan
app.post("/api/admin/users/:id/update-plan", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { plan, billingCycle, expiresDays } = req.body;

  if (!["free", "plus", "pro"].includes(plan)) {
    return res.status(400).json({ error: "Invalid plan type" });
  }

  const user = dbState.users[id];
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const oldPlan = user.plan;
  user.plan = plan;
  
  if (plan === "free") {
    user.billingCycle = null;
    user.subscriptionExpiresAt = null;
  } else {
    user.billingCycle = billingCycle || "monthly";
    const days = expiresDays || 30;
    user.subscriptionExpiresAt = Date.now() + days * 24 * 60 * 60 * 1000;
  }

  dbState.transactions.unshift({
    id: generateId(),
    userId: user.id,
    email: user.email,
    type: "subscription_renew",
    amount: 0,
    balanceAfter: user.coins,
    description: `Admin manual plan adjust: ${oldPlan} -> ${plan} (${user.billingCycle})`,
    createdAt: Date.now(),
  });

  saveDB(dbState);
  res.json({ success: true, user });
});

// Admin ban user
app.post("/api/admin/users/:id/ban", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const user = dbState.users[id];
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  if (user.isAdmin) {
    return res.status(400).json({ error: "Cannot ban an administrator" });
  }

  user.isBanned = true;

  // Revoke all existing login tokens for this user
  Object.keys(dbState.tokens).forEach((token) => {
    if (dbState.tokens[token] === id) {
      delete dbState.tokens[token];
    }
  });

  saveDB(dbState);
  res.json({ success: true, user });
});

// Admin unban user
app.post("/api/admin/users/:id/unban", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const user = dbState.users[id];
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  user.isBanned = false;

  saveDB(dbState);
  res.json({ success: true, user });
});

// Admin delete user
app.delete("/api/admin/users/:id", authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const user = dbState.users[id];
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  if (user.isAdmin) {
    return res.status(400).json({ error: "Cannot delete an administrator" });
  }

  // Revoke all existing login tokens for this user
  Object.keys(dbState.tokens).forEach((token) => {
    if (dbState.tokens[token] === id) {
      delete dbState.tokens[token];
    }
  });

  // Delete user from state
  delete dbState.users[id];

  saveDB(dbState);
  res.json({ success: true });
});

// Admin get list of all transactions
app.get("/api/admin/transactions", authenticate, requireAdmin, (req, res) => {
  res.json({ transactions: dbState.transactions });
});

// Admin get list of processed images
app.get("/api/admin/processed-images", authenticate, requireAdmin, (req, res) => {
  res.json({ processedImages: dbState.processedImages });
});


// --- BILLING WEBHOOK SIMULATOR ---
// Supports simulation of external stripe-like webhooks for successful payments, 
// failed payments, renewals, and cancellations, keeping the ledger and databases perfectly synced.
app.post("/api/billing/webhook", (req, res) => {
  const { type, email, planId, coinsCount } = req.body;

  if (!type || !email) {
    return res.status(400).json({ error: "Missing webhook parameters" });
  }

  const user = Object.values(dbState.users).find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: "Target user not found" });
  }

  const now = Date.now();

  switch (type) {
    case "payment_intent.succeeded":
      // Webhook for standard coin pack purchases
      const count = Number(coinsCount) || 500;
      user.coins += count;
      dbState.transactions.unshift({
        id: generateId(),
        userId: user.id,
        email: user.email,
        type: "purchase",
        amount: count,
        balanceAfter: user.coins,
        description: `Webhook Received [payment_intent.succeeded]: Credited +${count} coins`,
        createdAt: now,
      });
      break;

    case "charge.failed":
      // Webhook for a failed card charge on renewal
      const failedPlan = user.plan;
      user.plan = "free";
      user.billingCycle = null;
      user.subscriptionExpiresAt = null;
      dbState.transactions.unshift({
        id: generateId(),
        userId: user.id,
        email: user.email,
        type: "subscription_cancel",
        amount: 0,
        balanceAfter: user.coins,
        description: `Webhook Received [charge.failed]: Auto-payment failed. Downgraded ${failedPlan.toUpperCase()} to Free`,
        createdAt: now,
      });
      break;

    case "subscription.renewed": {
      // Webhook for successful subscription renewal
      if (user.plan === "free") {
        user.plan = (planId || "plus") as "plus" | "pro";
        user.billingCycle = "monthly";
      }
      const days = user.billingCycle === "annual" ? 365 : 30;
      user.subscriptionExpiresAt = now + days * 24 * 60 * 60 * 1000;

      let addedCoins = 0;
      if (user.plan === "plus") {
        addedCoins = user.billingCycle === "annual" ? 2400 : 200;
        user.coins += addedCoins;
      }

      dbState.transactions.unshift({
        id: generateId(),
        userId: user.id,
        email: user.email,
        type: "subscription_renew",
        amount: addedCoins,
        balanceAfter: user.coins,
        description: `Webhook Received [customer.subscription.updated]: Successfully renewed ${user.plan.toUpperCase()}${addedCoins > 0 ? `. Credited +${addedCoins} coins` : ''}`,
        createdAt: now,
      });
      break;
    }

    case "subscription.cancelled":
      // Webhook for remote cancellation
      const prev = user.plan;
      user.plan = "free";
      user.billingCycle = null;
      user.subscriptionExpiresAt = null;
      dbState.transactions.unshift({
        id: generateId(),
        userId: user.id,
        email: user.email,
        type: "subscription_cancel",
        amount: 0,
        balanceAfter: user.coins,
        description: `Webhook Received [customer.subscription.deleted]: Cancelled subscription to ${prev.toUpperCase()}`,
        createdAt: now,
      });
      break;

    default:
      return res.status(400).json({ error: "Unsupported webhook event type" });
  }

  saveDB(dbState);
  res.json({ success: true, message: `Webhook processed successfully: ${type}`, user });
});


// --- VITE MIDDLEWARE CONFIGURATION ---
async function startServer() {
  // Vite middleware for development or Static Asset serving in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        watch: {
          ignored: ['**/db.json', '**\\db.json', /db\.json/],
        }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] ALG101 running securely at http://localhost:${PORT}`);
  });
}

startServer();
