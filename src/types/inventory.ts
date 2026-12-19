export interface StockItem {
  id: string;
  name: string;
  brand?: string;
  size?: string;
  quantity: number;
  box: string;
  /** Minimum stock alert threshold; undefined = no alert */
  minQuantity?: number;
}

export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: number;
  text: string;
  completed: boolean;
  status?: TaskStatus;
  starred?: boolean;
  completedAt?: string;
  createdBy?: string;
  completedBy?: string;
  deletedAt?: string;
  notes?: string;
  assignees?: string[];
  checklist?: ChecklistItem[];
  /** YYYY-MM-DD */
  dueDate?: string;
  /** @deprecated use assignees */
  assignee?: string;
}

export interface UsageEntry {
  actorUsername?: string;
  date: string;
  itemName: string;
  box: string;
  quantity: number;
}

export interface Notification {
  id: string;
  /** Crew member who made the change, stamped by the server. */
  actor?: string;
  type: 'deleted' | 'added' | 'updated';
  message: string;
  itemName: string;
  timestamp: string;
  deletedItemData?: {
    /** Original database id, reused on restore so undo and notifications cannot create duplicates. */
    itemId?: string;
    name: string;
    brand?: string;
    size?: string;
    quantity: number;
    box: string;
    minQuantity?: number;
    originalIndex: number;
  };
}

export type TabType = 'stock' | 'deckOrder' | 'tasks' | 'reports';

export interface DeckOrderItem {
  id: number;
  productName: string;
  quantity: string;
  colour: string;
  size: string;
  link: string;
  addedBy?: string | null;
}

