import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Signup identity guards:
 *  - unique gamertags backed by the public `usernames` collection
 *  - one account per public IP backed by the public `signupIps` collection
 *    (doc ids are SHA-256 hashes of the IP, never the raw address)
 *
 * Both collections are create-once in Firestore rules, so a second signup
 * racing the same name/IP is rejected at write time.
 */

async function fetchPublicIp(): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { ip?: string };
    return typeof json.ip === 'string' && json.ip.length > 0 ? json.ip : null;
  } catch {
    return null;
  }
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export interface SignupAvailability {
  ok: boolean;
  error?: string;
  ipHash?: string;
}

/** Pre-signup check: verifies the gamertag is free and this network has no
 *  existing account. Returns the IP hash needed to register afterwards. */
export async function checkSignupAvailable(
  username: string,
): Promise<SignupAvailability> {
  const ip = await fetchPublicIp();
  if (!ip) {
    return {
      ok: false,
      error:
        'Could not verify your network connection. Check your internet and try again.',
    };
  }
  const ipHash = await sha256Hex(ip);
  const nameKey = username.toLowerCase();

  const [nameSnap, ipSnap] = await Promise.all([
    getDoc(doc(db, 'usernames', nameKey)),
    getDoc(doc(db, 'signupIps', ipHash)),
  ]);

  if (nameSnap.exists()) {
    return { ok: false, error: 'That username is already taken.' };
  }
  if (ipSnap.exists()) {
    return {
      ok: false,
      error: 'An account has already been registered from this network.',
    };
  }
  return { ok: true, ipHash };
}

/** Claims the gamertag + IP slot for a freshly created account. Throws if a
 *  slot was raced — callers should delete the new auth user on failure. */
export async function registerSignupIdentity(
  uid: string,
  username: string,
  email: string,
  ipHash: string,
): Promise<void> {
  const nameKey = username.toLowerCase();
  await setDoc(doc(db, 'usernames', nameKey), {
    uid,
    username: nameKey,
    email,
    createdAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'signupIps', ipHash), {
    uid,
    createdAt: serverTimestamp(),
  });
}

/** Resolves a gamertag to its account email for username+password login.
 *  Returns null when the username doesn't exist or predates email storage. */
export async function lookupEmailByUsername(
  username: string,
): Promise<string | null> {
  try {
    const snap = await getDoc(
      doc(db, 'usernames', username.trim().toLowerCase()),
    );
    if (!snap.exists()) return null;
    const email = snap.data()?.email;
    return typeof email === 'string' && email.includes('@') ? email : null;
  } catch {
    return null;
  }
}
