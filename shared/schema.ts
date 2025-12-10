import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Users table - wallet-based authentication
export const users = pgTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: varchar("wallet_address", { length: 64 }).notNull().unique(),
  displayName: text("display_name"),
  avatar: text("avatar"),
  encryptionPublicKey: text("encryption_public_key"),
});

export const usersRelations = relations(users, ({ many }) => ({
  messages: many(messages),
  vaultEntries: many(vaultEntries),
  files: many(files),
  totpCodes: many(totpCodes),
  calendarEvents: many(calendarEvents),
  conversations: many(conversations),
}));

// Chat messages
export const messages = pgTable("messages", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  senderId: varchar("sender_id", { length: 36 }).notNull().references(() => users.id),
  recipientId: varchar("recipient_id", { length: 36 }).notNull().references(() => users.id),
  content: text("content").notNull(),
  encryptedContent: text("encrypted_content"),
  encryptionNonce: text("encryption_nonce"),
  signature: text("signature"),
  read: boolean("read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messagesRelations = relations(messages, ({ one }) => ({
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
  }),
  recipient: one(users, {
    fields: [messages.recipientId],
    references: [users.id],
  }),
}));

// Vault entries - passwords, keys, secure notes
export const vaultEntries = pgTable("vault_entries", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  type: varchar("type", { length: 20 }).notNull(), // 'password', 'key', 'note', 'seed'
  name: text("name").notNull(),
  encryptedData: text("encrypted_data").notNull(),
  website: text("website"),
  username: text("username"),
  category: text("category"),
  favorite: boolean("favorite").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const vaultEntriesRelations = relations(vaultEntries, ({ one }) => ({
  user: one(users, {
    fields: [vaultEntries.userId],
    references: [users.id],
  }),
}));

// Drive files
export const files = pgTable("files", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  name: text("name").notNull(),
  type: varchar("type", { length: 50 }).notNull(), // mime type
  size: integer("size").notNull(),
  encryptedData: text("encrypted_data"),
  parentId: varchar("parent_id", { length: 36 }),
  isFolder: boolean("is_folder").default(false),
  starred: boolean("starred").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const filesRelations = relations(files, ({ one }) => ({
  user: one(users, {
    fields: [files.userId],
    references: [users.id],
  }),
  parent: one(files, {
    fields: [files.parentId],
    references: [files.id],
  }),
}));

// TOTP authenticator codes
export const totpCodes = pgTable("totp_codes", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  name: text("name").notNull(),
  issuer: text("issuer"),
  encryptedSecret: text("encrypted_secret").notNull(),
  algorithm: varchar("algorithm", { length: 10 }).default("SHA1"),
  digits: integer("digits").default(6),
  period: integer("period").default(30),
  icon: text("icon"),
  color: text("color"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const totpCodesRelations = relations(totpCodes, ({ one }) => ({
  user: one(users, {
    fields: [totpCodes.userId],
    references: [users.id],
  }),
}));

// Calendar events
export const calendarEvents = pgTable("calendar_events", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  allDay: boolean("all_day").default(false),
  color: text("color"),
  location: text("location"),
  recurring: varchar("recurring", { length: 20 }), // 'daily', 'weekly', 'monthly', 'yearly'
  reminder: integer("reminder"), // minutes before
  encrypted: boolean("encrypted").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const calendarEventsRelations = relations(calendarEvents, ({ one }) => ({
  user: one(users, {
    fields: [calendarEvents.userId],
    references: [users.id],
  }),
}));

// AI Assistant conversations
export const conversations = pgTable("conversations", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  title: text("title"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  messages: many(aiMessages),
}));

// AI Assistant messages
export const aiMessages = pgTable("ai_messages", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id", { length: 36 }).notNull().references(() => conversations.id),
  role: varchar("role", { length: 20 }).notNull(), // 'user', 'assistant'
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [aiMessages.conversationId],
    references: [conversations.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export const insertVaultEntrySchema = createInsertSchema(vaultEntries).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFileSchema = createInsertSchema(files).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTotpCodeSchema = createInsertSchema(totpCodes).omit({ id: true, createdAt: true });
export const insertCalendarEventSchema = createInsertSchema(calendarEvents).omit({ id: true, createdAt: true });
export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAiMessageSchema = createInsertSchema(aiMessages).omit({ id: true, createdAt: true });

// Partial update schemas for PATCH routes
export const updateUserSchema = insertUserSchema.partial();
export const updateVaultEntrySchema = insertVaultEntrySchema.partial();
export const updateFileSchema = insertFileSchema.partial();
export const updateTotpCodeSchema = insertTotpCodeSchema.partial();
export const updateCalendarEventSchema = insertCalendarEventSchema.partial();

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type VaultEntry = typeof vaultEntries.$inferSelect;
export type InsertVaultEntry = z.infer<typeof insertVaultEntrySchema>;
export type File = typeof files.$inferSelect;
export type InsertFile = z.infer<typeof insertFileSchema>;
export type TotpCode = typeof totpCodes.$inferSelect;
export type InsertTotpCode = z.infer<typeof insertTotpCodeSchema>;
export type CalendarEvent = typeof calendarEvents.$inferSelect;
export type InsertCalendarEvent = z.infer<typeof insertCalendarEventSchema>;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type AiMessage = typeof aiMessages.$inferSelect;
export type InsertAiMessage = z.infer<typeof insertAiMessageSchema>;
