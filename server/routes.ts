import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  insertUserSchema, insertMessageSchema, insertVaultEntrySchema,
  insertFileSchema, insertTotpCodeSchema, insertCalendarEventSchema,
  insertConversationSchema, insertAiMessageSchema,
  updateUserSchema, updateVaultEntrySchema, updateFileSchema,
  updateTotpCodeSchema, updateCalendarEventSchema
} from "@shared/schema";
import OpenAI from "openai";
import nacl from "tweetnacl";
import bs58 from "bs58";
import crypto from "crypto";

const challenges = new Map<string, { nonce: string; timestamp: number }>();
const CHALLENGE_EXPIRY_MS = 5 * 60 * 1000;

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Auth - Wallet-based with signature verification
  app.get("/api/auth/challenge", async (req, res) => {
    try {
      const { walletAddress } = req.query;
      if (!walletAddress || typeof walletAddress !== 'string') {
        return res.status(400).json({ error: "Wallet address required" });
      }

      const nonce = crypto.randomBytes(32).toString('hex');
      const timestamp = Date.now();
      challenges.set(walletAddress, { nonce, timestamp });

      setTimeout(() => {
        const stored = challenges.get(walletAddress);
        if (stored && stored.timestamp === timestamp) {
          challenges.delete(walletAddress);
        }
      }, CHALLENGE_EXPIRY_MS);

      const message = `Sign this message to authenticate with OpticOS.\n\nNonce: ${nonce}\nTimestamp: ${timestamp}`;
      res.json({ message, nonce, timestamp });
    } catch (error) {
      res.status(500).json({ error: "Failed to generate challenge" });
    }
  });

  app.post("/api/auth/wallet", async (req, res) => {
    try {
      const { walletAddress, signature, message } = req.body;
      if (!walletAddress || typeof walletAddress !== 'string' || walletAddress.length < 32 || walletAddress.length > 64) {
        return res.status(400).json({ error: "Valid wallet address required" });
      }

      // Signature and message are REQUIRED for authentication
      if (!signature || !message) {
        return res.status(401).json({ error: "Signature and message are required for authentication" });
      }

      const storedChallenge = challenges.get(walletAddress);
      if (!storedChallenge) {
        return res.status(401).json({ error: "Challenge expired or not found. Please request a new challenge." });
      }

      if (Date.now() - storedChallenge.timestamp > CHALLENGE_EXPIRY_MS) {
        challenges.delete(walletAddress);
        return res.status(401).json({ error: "Challenge expired. Please request a new challenge." });
      }

      // Verify the message matches the stored challenge
      const expectedMessage = `Sign this message to authenticate with OpticOS.\n\nNonce: ${storedChallenge.nonce}\nTimestamp: ${storedChallenge.timestamp}`;
      if (message !== expectedMessage) {
        return res.status(401).json({ error: "Invalid challenge message" });
      }

      try {
        const signatureBytes = Uint8Array.from(atob(signature), c => c.charCodeAt(0));
        const messageBytes = new TextEncoder().encode(message);
        const publicKeyBytes = bs58.decode(walletAddress);

        const isValid = nacl.sign.detached.verify(messageBytes, signatureBytes, publicKeyBytes);
        if (!isValid) {
          return res.status(401).json({ error: "Invalid signature" });
        }

        // Purge the challenge after successful verification
        challenges.delete(walletAddress);
      } catch (verifyError) {
        console.error("Signature verification failed:", verifyError);
        return res.status(401).json({ error: "Signature verification failed" });
      }

      let user = await storage.getUserByWallet(walletAddress);
      if (!user) {
        user = await storage.createUser({ walletAddress });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to authenticate" });
    }
  });

  // Users
  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ error: "User not found" });
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const user = await storage.updateUser(req.params.id, parsed.data);
      if (!user) return res.status(404).json({ error: "User not found" });
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // Messages
  app.get("/api/messages/:userId/conversations", async (req, res) => {
    try {
      const conversations = await storage.getConversations(req.params.userId);
      res.json(conversations);
    } catch (error) {
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });

  app.get("/api/messages/:userId/:contactId", async (req, res) => {
    try {
      const messages = await storage.getMessages(req.params.userId, req.params.contactId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/messages", async (req, res) => {
    try {
      const parsed = insertMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const message = await storage.createMessage(parsed.data);
      res.json(message);
    } catch (error) {
      res.status(500).json({ error: "Failed to create message" });
    }
  });

  app.post("/api/messages/:userId/:senderId/read", async (req, res) => {
    try {
      await storage.markMessagesRead(req.params.userId, req.params.senderId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark messages read" });
    }
  });

  // Vault
  app.get("/api/vault/:userId", async (req, res) => {
    try {
      const entries = await storage.getVaultEntries(req.params.userId);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to get vault entries" });
    }
  });

  app.post("/api/vault", async (req, res) => {
    try {
      const parsed = insertVaultEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const entry = await storage.createVaultEntry(parsed.data);
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to create vault entry" });
    }
  });

  app.patch("/api/vault/:id", async (req, res) => {
    try {
      const parsed = updateVaultEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const entry = await storage.updateVaultEntry(req.params.id, parsed.data);
      if (!entry) return res.status(404).json({ error: "Entry not found" });
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to update vault entry" });
    }
  });

  app.delete("/api/vault/:id", async (req, res) => {
    try {
      await storage.deleteVaultEntry(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete vault entry" });
    }
  });

  // Files
  app.get("/api/files/:userId", async (req, res) => {
    try {
      const parentId = req.query.parentId as string | undefined;
      const files = await storage.getFiles(req.params.userId, parentId);
      res.json(files);
    } catch (error) {
      res.status(500).json({ error: "Failed to get files" });
    }
  });

  app.post("/api/files", async (req, res) => {
    try {
      const parsed = insertFileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const file = await storage.createFile(parsed.data);
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to create file" });
    }
  });

  app.patch("/api/files/:id", async (req, res) => {
    try {
      const parsed = updateFileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const file = await storage.updateFile(req.params.id, parsed.data);
      if (!file) return res.status(404).json({ error: "File not found" });
      res.json(file);
    } catch (error) {
      res.status(500).json({ error: "Failed to update file" });
    }
  });

  app.delete("/api/files/:id", async (req, res) => {
    try {
      await storage.deleteFile(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  // TOTP
  app.get("/api/totp/:userId", async (req, res) => {
    try {
      const codes = await storage.getTotpCodes(req.params.userId);
      res.json(codes);
    } catch (error) {
      res.status(500).json({ error: "Failed to get TOTP codes" });
    }
  });

  app.post("/api/totp", async (req, res) => {
    try {
      const parsed = insertTotpCodeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const code = await storage.createTotpCode(parsed.data);
      res.json(code);
    } catch (error) {
      res.status(500).json({ error: "Failed to create TOTP code" });
    }
  });

  app.patch("/api/totp/:id", async (req, res) => {
    try {
      const parsed = updateTotpCodeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const code = await storage.updateTotpCode(req.params.id, parsed.data);
      if (!code) return res.status(404).json({ error: "Code not found" });
      res.json(code);
    } catch (error) {
      res.status(500).json({ error: "Failed to update TOTP code" });
    }
  });

  app.delete("/api/totp/:id", async (req, res) => {
    try {
      await storage.deleteTotpCode(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete TOTP code" });
    }
  });

  // Calendar
  app.get("/api/calendar/:userId", async (req, res) => {
    try {
      const events = await storage.getCalendarEvents(req.params.userId);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to get calendar events" });
    }
  });

  app.post("/api/calendar", async (req, res) => {
    try {
      const parsed = insertCalendarEventSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const event = await storage.createCalendarEvent(parsed.data);
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to create calendar event" });
    }
  });

  app.patch("/api/calendar/:id", async (req, res) => {
    try {
      const parsed = updateCalendarEventSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const event = await storage.updateCalendarEvent(req.params.id, parsed.data);
      if (!event) return res.status(404).json({ error: "Event not found" });
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to update calendar event" });
    }
  });

  app.delete("/api/calendar/:id", async (req, res) => {
    try {
      await storage.deleteCalendarEvent(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete calendar event" });
    }
  });

  // AI Assistant - Conversations
  app.get("/api/assistant/:userId/conversations", async (req, res) => {
    try {
      const conversations = await storage.getConversationsList(req.params.userId);
      res.json(conversations);
    } catch (error) {
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });

  app.post("/api/assistant/conversations", async (req, res) => {
    try {
      const parsed = insertConversationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      // Ensure user exists for guest users (auto-create if needed)
      await storage.ensureGuestUser(parsed.data.userId);
      
      const conversation = await storage.createConversation(parsed.data);
      res.json(conversation);
    } catch (error) {
      console.error('Failed to create conversation:', error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/assistant/conversations/:id", async (req, res) => {
    try {
      await storage.deleteConversation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  // AI Assistant - Messages
  app.get("/api/assistant/conversations/:id/messages", async (req, res) => {
    try {
      const messages = await storage.getAiMessages(req.params.id);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/assistant/chat", async (req, res) => {
    try {
      const { conversationId, content } = req.body;
      if (!conversationId || !content) {
        return res.status(400).json({ error: "conversationId and content required" });
      }

      await storage.createAiMessage({
        conversationId,
        role: "user",
        content
      });

      const history = await storage.getAiMessages(conversationId);
      const messages = history.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content
      }));

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are OpticOS Assistant, a helpful AI assistant integrated into a Web3 operating system. You help users with their encrypted apps, Solana wallet, and general questions. Be concise, helpful, and privacy-focused."
          },
          ...messages
        ],
        max_tokens: 1000
      });

      const assistantContent = response.choices[0]?.message?.content || "I apologize, but I couldn't generate a response.";
      
      const aiMessage = await storage.createAiMessage({
        conversationId,
        role: "assistant",
        content: assistantContent
      });

      res.json(aiMessage);
    } catch (error) {
      console.error("AI chat error:", error);
      res.status(500).json({ error: "Failed to get AI response" });
    }
  });

  return httpServer;
}
