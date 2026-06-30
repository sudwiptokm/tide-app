export type Currency = '£' | '$' | '€';
export type Role = 'treasurer' | 'member';
export type Category = 'Stay' | 'Food' | 'Travel' | 'Activity';
export type SplitType = 'equal' | 'custom' | 'shares';
export type TransferStatus = 'pending' | 'paid';
export type ActivityKind = 'expense' | 'contrib' | 'settle' | 'join';

export type Trip = {
  id: string;
  name: string;
  currency: Currency;
  kittyTarget: number;
  perPersonTarget: number;
  createdBy: string;
};

export type Member = {
  userId: string;
  displayName: string;
  initials: string;
  avatarColor: string;
  role: Role;
  contributed: number;
  payHandle?: string;
};

export type Share = { userId: string; amount: number };

export type Expense = {
  id: string;
  tripId: string;
  title: string;
  category: Category;
  amount: number;
  paidBy: string;
  splitType: SplitType;
  shares: Share[];
  splitNote?: string;
  day?: string;
  note?: string;
};

export type Contribution = {
  id: string;
  tripId: string;
  userId: string;
  amount: number;
  when?: string;
};

export type Transfer = {
  id: string;
  tripId: string;
  from: string | 'kitty';
  to: string | 'kitty';
  amount: number;
  status: TransferStatus;
  direction?: 'in' | 'out';
  method?: string;
};

export type ActivityItem = {
  id: string;
  tripId: string;
  actor: string;
  kind: ActivityKind;
  text: string;
  when: string;
};

/** Computed per-member balance. positive = "to receive", negative = "to chip in". */
export type Balance = {
  userId: string;
  contributed: number;
  share: number;
  net: number;
  label: 'to receive' | 'to chip in' | 'all even';
};
