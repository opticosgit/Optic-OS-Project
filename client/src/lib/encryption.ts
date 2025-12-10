import nacl from 'tweetnacl';

const STORAGE_KEY = 'opticos_encryption_keys';

interface EncryptionKeys {
  publicKey: string;
  secretKey: string;
}

function uint8ArrayToBase64(arr: Uint8Array): string {
  return btoa(Array.from(arr).map(b => String.fromCharCode(b)).join(''));
}

function base64ToUint8Array(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

export function generateEncryptionKeyPair(): EncryptionKeys {
  const keyPair = nacl.box.keyPair();
  return {
    publicKey: uint8ArrayToBase64(keyPair.publicKey),
    secretKey: uint8ArrayToBase64(keyPair.secretKey),
  };
}

export function getOrCreateEncryptionKeys(): EncryptionKeys {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored) as EncryptionKeys;
    } catch {
      // Fall through to generate new keys
    }
  }
  
  const keys = generateEncryptionKeyPair();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  return keys;
}

export function getEncryptionPublicKey(): string {
  return getOrCreateEncryptionKeys().publicKey;
}

export function encryptMessage(message: string, recipientPublicKey: string): { encrypted: string; nonce: string } {
  const keys = getOrCreateEncryptionKeys();
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const messageBytes = new TextEncoder().encode(message);
  
  const encrypted = nacl.box(
    messageBytes,
    nonce,
    base64ToUint8Array(recipientPublicKey),
    base64ToUint8Array(keys.secretKey)
  );
  
  return {
    encrypted: uint8ArrayToBase64(encrypted),
    nonce: uint8ArrayToBase64(nonce),
  };
}

export function decryptMessage(encrypted: string, nonce: string, senderPublicKey: string): string | null {
  const keys = getOrCreateEncryptionKeys();
  
  try {
    const decrypted = nacl.box.open(
      base64ToUint8Array(encrypted),
      base64ToUint8Array(nonce),
      base64ToUint8Array(senderPublicKey),
      base64ToUint8Array(keys.secretKey)
    );
    
    if (!decrypted) {
      return null;
    }
    
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

export function clearEncryptionKeys(): void {
  localStorage.removeItem(STORAGE_KEY);
}

const SYMMETRIC_KEY_STORAGE = 'opticos_symmetric_key';

function getOrCreateSymmetricKey(): Uint8Array {
  const stored = localStorage.getItem(SYMMETRIC_KEY_STORAGE);
  if (stored) {
    try {
      return base64ToUint8Array(stored);
    } catch {
      // Fall through to generate new key
    }
  }
  
  const key = nacl.randomBytes(nacl.secretbox.keyLength);
  localStorage.setItem(SYMMETRIC_KEY_STORAGE, uint8ArrayToBase64(key));
  return key;
}

export function encryptSymmetric(plaintext: string): { encrypted: string; nonce: string } {
  const key = getOrCreateSymmetricKey();
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const messageBytes = new TextEncoder().encode(plaintext);
  
  const encrypted = nacl.secretbox(messageBytes, nonce, key);
  
  return {
    encrypted: uint8ArrayToBase64(encrypted),
    nonce: uint8ArrayToBase64(nonce),
  };
}

export function decryptSymmetric(encrypted: string, nonce: string): string | null {
  const key = getOrCreateSymmetricKey();
  
  try {
    const decrypted = nacl.secretbox.open(
      base64ToUint8Array(encrypted),
      base64ToUint8Array(nonce),
      key
    );
    
    if (!decrypted) {
      return null;
    }
    
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

export function clearSymmetricKey(): void {
  localStorage.removeItem(SYMMETRIC_KEY_STORAGE);
}
