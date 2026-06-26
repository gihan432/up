export interface User {
  id: string;
  email: string;
  username: string;
  coins: number;
  lastFreeClaimedAt: number | null;
  plan: 'free' | 'plus' | 'pro';
  billingCycle: 'monthly' | 'annual' | null;
  subscriptionExpiresAt: number | null;
  isAdmin: boolean;
  createdAt: number;
  isBanned?: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  email: string;
  type: 'charge' | 'refund' | 'purchase' | 'daily_claim' | 'subscription_renew' | 'subscription_cancel';
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: number;
}

export interface ProcessedImage {
  id: string;
  userId: string;
  filename: string;
  scale: number;
  preset: string;
  cost: number;
  status: 'success' | 'failed';
  createdAt: number;
}

export interface SessionData {
  user: User;
  token: string;
}
