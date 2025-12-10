import { db } from "./db";
import { eq, and, desc, or } from "drizzle-orm";
import {
  users, messages, vaultEntries, files, totpCodes, calendarEvents, conversations, aiMessages,
  type User, type InsertUser,
  type Message, type InsertMessage,
  type VaultEntry, type InsertVaultEntry,
  type File, type InsertFile,
  type TotpCode, type InsertTotpCode,
  type CalendarEvent, type InsertCalendarEvent,
  type Conversation, type InsertConversation,
  type AiMessage, type InsertAiMessage,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByWallet(walletAddress: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined>;
  ensureGuestUser(guestId: string): Promise<User>;

  // Messages
  getMessages(userId: string, contactId: string): Promise<Message[]>;
  getConversations(userId: string): Promise<{ contact: User; lastMessage: Message }[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  markMessagesRead(userId: string, senderId: string): Promise<void>;

  // Vault
  getVaultEntries(userId: string): Promise<VaultEntry[]>;
  getVaultEntry(id: string): Promise<VaultEntry | undefined>;
  createVaultEntry(entry: InsertVaultEntry): Promise<VaultEntry>;
  updateVaultEntry(id: string, data: Partial<InsertVaultEntry>): Promise<VaultEntry | undefined>;
  deleteVaultEntry(id: string): Promise<void>;

  // Files
  getFiles(userId: string, parentId?: string | null): Promise<File[]>;
  getFile(id: string): Promise<File | undefined>;
  createFile(file: InsertFile): Promise<File>;
  updateFile(id: string, data: Partial<InsertFile>): Promise<File | undefined>;
  deleteFile(id: string): Promise<void>;

  // TOTP
  getTotpCodes(userId: string): Promise<TotpCode[]>;
  getTotpCode(id: string): Promise<TotpCode | undefined>;
  createTotpCode(code: InsertTotpCode): Promise<TotpCode>;
  updateTotpCode(id: string, data: Partial<InsertTotpCode>): Promise<TotpCode | undefined>;
  deleteTotpCode(id: string): Promise<void>;

  // Calendar
  getCalendarEvents(userId: string): Promise<CalendarEvent[]>;
  getCalendarEvent(id: string): Promise<CalendarEvent | undefined>;
  createCalendarEvent(event: InsertCalendarEvent): Promise<CalendarEvent>;
  updateCalendarEvent(id: string, data: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined>;
  deleteCalendarEvent(id: string): Promise<void>;

  // AI Conversations
  getConversationsList(userId: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  createConversation(conv: InsertConversation): Promise<Conversation>;
  deleteConversation(id: string): Promise<void>;

  // AI Messages
  getAiMessages(conversationId: string): Promise<AiMessage[]>;
  createAiMessage(message: InsertAiMessage): Promise<AiMessage>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByWallet(walletAddress: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.walletAddress, walletAddress));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async updateUser(id: string, data: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return updated;
  }

  async ensureGuestUser(guestId: string): Promise<User> {
    const existing = await this.getUser(guestId);
    if (existing) return existing;
    
    // Create guest user with the specific ID by including id in the insert
    // Use onConflictDoNothing to handle race conditions
    const walletAddress = `guest_${guestId.slice(0, 30)}`;
    try {
      const [created] = await db.insert(users).values({
        id: guestId,
        walletAddress,
        displayName: 'Guest User',
      }).onConflictDoNothing().returning();
      
      // If created is undefined due to conflict, fetch the existing user
      if (!created) {
        const existing = await this.getUser(guestId);
        if (existing) return existing;
      }
      
      return created!;
    } catch {
      // In case of any other error, try to fetch existing user
      const existing = await this.getUser(guestId);
      if (existing) return existing;
      throw new Error('Failed to create or find guest user');
    }
  }

  // Messages
  async getMessages(userId: string, contactId: string): Promise<Message[]> {
    return db.select().from(messages)
      .where(or(
        and(eq(messages.senderId, userId), eq(messages.recipientId, contactId)),
        and(eq(messages.senderId, contactId), eq(messages.recipientId, userId))
      ))
      .orderBy(messages.createdAt);
  }

  async getConversations(userId: string): Promise<{ contact: User; lastMessage: Message }[]> {
    const allMessages = await db.select().from(messages)
      .where(or(eq(messages.senderId, userId), eq(messages.recipientId, userId)))
      .orderBy(desc(messages.createdAt));
    
    const contactIds = new Set<string>();
    const lastMessages = new Map<string, Message>();
    
    for (const msg of allMessages) {
      const contactId = msg.senderId === userId ? msg.recipientId : msg.senderId;
      if (!contactIds.has(contactId)) {
        contactIds.add(contactId);
        lastMessages.set(contactId, msg);
      }
    }

    const result: { contact: User; lastMessage: Message }[] = [];
    for (const contactId of contactIds) {
      const contact = await this.getUser(contactId);
      const lastMessage = lastMessages.get(contactId);
      if (contact && lastMessage) {
        result.push({ contact, lastMessage });
      }
    }
    return result;
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [created] = await db.insert(messages).values(message).returning();
    return created;
  }

  async markMessagesRead(userId: string, senderId: string): Promise<void> {
    await db.update(messages)
      .set({ read: true })
      .where(and(eq(messages.recipientId, userId), eq(messages.senderId, senderId)));
  }

  // Vault
  async getVaultEntries(userId: string): Promise<VaultEntry[]> {
    return db.select().from(vaultEntries).where(eq(vaultEntries.userId, userId)).orderBy(desc(vaultEntries.createdAt));
  }

  async getVaultEntry(id: string): Promise<VaultEntry | undefined> {
    const [entry] = await db.select().from(vaultEntries).where(eq(vaultEntries.id, id));
    return entry;
  }

  async createVaultEntry(entry: InsertVaultEntry): Promise<VaultEntry> {
    const [created] = await db.insert(vaultEntries).values(entry).returning();
    return created;
  }

  async updateVaultEntry(id: string, data: Partial<InsertVaultEntry>): Promise<VaultEntry | undefined> {
    const [updated] = await db.update(vaultEntries).set({ ...data, updatedAt: new Date() }).where(eq(vaultEntries.id, id)).returning();
    return updated;
  }

  async deleteVaultEntry(id: string): Promise<void> {
    await db.delete(vaultEntries).where(eq(vaultEntries.id, id));
  }

  // Files
  async getFiles(userId: string, parentId?: string | null): Promise<File[]> {
    if (parentId === undefined) {
      return db.select().from(files).where(eq(files.userId, userId)).orderBy(desc(files.createdAt));
    }
    return db.select().from(files)
      .where(and(eq(files.userId, userId), parentId ? eq(files.parentId, parentId) : eq(files.parentId, '')))
      .orderBy(desc(files.createdAt));
  }

  async getFile(id: string): Promise<File | undefined> {
    const [file] = await db.select().from(files).where(eq(files.id, id));
    return file;
  }

  async createFile(file: InsertFile): Promise<File> {
    const [created] = await db.insert(files).values(file).returning();
    return created;
  }

  async updateFile(id: string, data: Partial<InsertFile>): Promise<File | undefined> {
    const [updated] = await db.update(files).set({ ...data, updatedAt: new Date() }).where(eq(files.id, id)).returning();
    return updated;
  }

  async deleteFile(id: string): Promise<void> {
    await db.delete(files).where(eq(files.id, id));
  }

  // TOTP
  async getTotpCodes(userId: string): Promise<TotpCode[]> {
    return db.select().from(totpCodes).where(eq(totpCodes.userId, userId)).orderBy(desc(totpCodes.createdAt));
  }

  async getTotpCode(id: string): Promise<TotpCode | undefined> {
    const [code] = await db.select().from(totpCodes).where(eq(totpCodes.id, id));
    return code;
  }

  async createTotpCode(code: InsertTotpCode): Promise<TotpCode> {
    const [created] = await db.insert(totpCodes).values(code).returning();
    return created;
  }

  async updateTotpCode(id: string, data: Partial<InsertTotpCode>): Promise<TotpCode | undefined> {
    const [updated] = await db.update(totpCodes).set(data).where(eq(totpCodes.id, id)).returning();
    return updated;
  }

  async deleteTotpCode(id: string): Promise<void> {
    await db.delete(totpCodes).where(eq(totpCodes.id, id));
  }

  // Calendar
  async getCalendarEvents(userId: string): Promise<CalendarEvent[]> {
    return db.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)).orderBy(calendarEvents.startTime);
  }

  async getCalendarEvent(id: string): Promise<CalendarEvent | undefined> {
    const [event] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id));
    return event;
  }

  async createCalendarEvent(event: InsertCalendarEvent): Promise<CalendarEvent> {
    const [created] = await db.insert(calendarEvents).values(event).returning();
    return created;
  }

  async updateCalendarEvent(id: string, data: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined> {
    const [updated] = await db.update(calendarEvents).set(data).where(eq(calendarEvents.id, id)).returning();
    return updated;
  }

  async deleteCalendarEvent(id: string): Promise<void> {
    await db.delete(calendarEvents).where(eq(calendarEvents.id, id));
  }

  // AI Conversations
  async getConversationsList(userId: string): Promise<Conversation[]> {
    return db.select().from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.updatedAt));
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conv;
  }

  async createConversation(conv: InsertConversation): Promise<Conversation> {
    const [created] = await db.insert(conversations).values(conv).returning();
    return created;
  }

  async deleteConversation(id: string): Promise<void> {
    await db.delete(aiMessages).where(eq(aiMessages.conversationId, id));
    await db.delete(conversations).where(eq(conversations.id, id));
  }

  // AI Messages
  async getAiMessages(conversationId: string): Promise<AiMessage[]> {
    return db.select().from(aiMessages).where(eq(aiMessages.conversationId, conversationId)).orderBy(aiMessages.createdAt);
  }

  async createAiMessage(message: InsertAiMessage): Promise<AiMessage> {
    const [created] = await db.insert(aiMessages).values(message).returning();
    // Update conversation's updatedAt timestamp for recency ordering
    await db.update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, message.conversationId));
    return created;
  }
}

export const storage = new DatabaseStorage();
