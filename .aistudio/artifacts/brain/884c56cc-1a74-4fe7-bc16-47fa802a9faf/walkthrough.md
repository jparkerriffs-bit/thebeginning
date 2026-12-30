# Security Summary

We reviewed the application code, desktop wrapper, third-party packages, and Firestore security rules ahead of publishing to `https://populoustheending.com/`, and verified the MatchMaker Huts lifecycle fixes.

## Protections Added and Verified
- **Leaderboard, Forum, and Stream Rank Integrity**: Tightened Firestore rules on `rankings`, `forumPosts`, `forumPosts/replies`, and `liveStreams` so players can only publish the rank and badge persisted on their verified MatchMaker profile (blocking forged `High Shaman` or `Creator` badges).
- **Verified Clan Tag Enforcement**: Added a persisted clan-tag check across `lobbyMessages`, `huts/messages`, `rankings`, `forumPosts`, `forumPosts/replies`, `mapSubmissions`, and `liveStreams` so players cannot impersonate an approved clan tag they do not hold on their profile.
- **Approved-Clan Membership Gate**: Restricted joining a clan's `members` roster (`role == 'member'`) to clans whose `approvalStatus` is `approved`, blocking direct client writes into pending or rejected clans.
- **Stream Link Defense-in-Depth**: Added client-side HTTPS and allowlisted-host validation (`twitch.tv`, `youtube.com`, `youtu.be`, `kick.com`) when reading stream links from Firestore, guarded external link rendering, and added `referrerPolicy="strict-origin-when-cross-origin"` to the stream embed frame.
- **Clean Static & Package Checks**: Confirmed 0 known dependency vulnerabilities (`bun audit`, 359 packages), no raw HTML injection sinks or dynamic code evaluation, safe external link handling (`rel="noopener noreferrer"`), and hardened Electron window/file-server isolation (`contextIsolation`, `sandbox`, localhost-only static server with path containment).
- **MatchMaker Huts Stability Confirmed**: Verified that auth token refreshes keep the active Hut subscription intact, stale-Hut cleanup only runs after a genuinely disconnected or expired session, and cache-only or pre-join snapshots no longer close an open Hut prematurely.

## Recommended Hosting & Firebase Console Steps Before Launch
1. **Restrict the Firebase Browser API Key** in Google Cloud Console (`neon-accumulator-4b34d` → Credentials) to `https://populoustheending.com/*`, `https://www.populoustheending.com/*` (and `http://localhost:*` if needed for local/Electron builds), and limit it to Firebase APIs only.
2. **Verify Authorized Domains** in Firebase Console → Authentication → Settings → Authorized domains (`populoustheending.com` and `www.populoustheending.com`).
3. **Enable Firebase App Check** (reCAPTCHA v3 / Enterprise) to guard Firestore and Cloud Functions against bots and quota abuse.
4. **Set Production HTTP Security Headers** on your web host, including `Cross-Origin-Opener-Policy: same-origin-allow-popups` (required so Google Sign-In popups work), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: SAMEORIGIN`.
5. **Deploy Only `dist/`** to your public web root so root-level developer utility files (`*.cjs`, `pack127.html`, `packs.html`, `viewmap.html`) are not served publicly.
6. **Hut Room Codes**: Because Hut `roomCode` values are stored on readable room documents for quick joining, treat them as casual invite codes rather than reusable personal passwords.

---

## PoC Verification

Each issue identified during the review was traced end-to-end and verified after patching:

### 1. Forged Rank & Badge on Rankings, Forum Posts, Replies, and Live Streams
- **Before**: `firestore.rules` validated `rankings`, `forumPosts`, and `forumPosts/replies` using `isAllowedRankForCurrentUser(...)`, which accepted any standard rank up to `High Shaman` regardless of the user's actual earned rank in `lobbyPlayers/{uid}`. Similarly, `liveStreams` accepted any 1–24 character `iconId` string (including `'creator'` or `'high_shaman'`).
- **Attack Vector**: A signed-in verified user with 0 wins could directly call `updateDoc(doc(db, 'rankings', uid), { rank: 'High Shaman', iconId: 'high_shaman', ... })` or `setDoc(doc(db, 'liveStreams', uid), { iconId: 'creator', ... })` from the browser console to display unearned badges across the leaderboard, forum, and stream showcase.
- **After Fix**: `rankings` (`create` and rank-changing `update`), `forumPosts` (`create`), and `forumPosts/replies` (`create`) now require `matchesPersistedPlayerRank(...)`, and `liveStreams` (`create` and `update`) require `matchesPersistedPlayerIcon(...)`, ensuring badges always match the player's persisted `lobbyPlayers/{uid}` profile (or verified Creator ownership). Partial clan-tag updates on `rankings` remain unaffected when rank/icon fields are unchanged.

### 2. Spoofed Clan Tags Across Community & Chat Surfaces
- **Before**: While `lobbyPlayers/{uid}` verified that a player's `clanTag` belonged to an approved clan, `lobbyMessages`, `huts/messages`, `rankings`, `forumPosts`, `forumPosts/replies`, `mapSubmissions`, and `liveStreams` only checked tag string format (`2–5` uppercase alphanumeric characters), not whether the user actually belonged to that clan.
- **Attack Vector**: Any verified player without a clan could write arbitrary `[TAG]` values directly to chat messages, leaderboard entries, forum posts, map submissions, or live stream cards.
- **After Fix**: Added `matchesPersistedClanTag(tag)` in `firestore.rules` (allowing `''` or an exact match to `lobbyPlayers/{uid}.clanTag`) and enforced it on all seven write paths. Confirmed client services (`setPlayerClanTagInLobby`, `createForumPost`, `createForumReply`, `goLiveStream`) update `lobbyPlayers/{uid}` before dependent writes so legitimate flows continue working cleanly.

### 3. Direct Membership Write Into Pending or Rejected Clans
- **Before**: `clans/{clanId}/members/{memberUid}` `allow create` allowed any non-banned verified user to add themselves with `role == 'member'` without verifying the parent clan's `approvalStatus`.
- **Attack Vector**: A user could bypass the client-side check in `joinClan()` and write directly to `clans/{pendingClanId}/members/{uid}`.
- **After Fix**: `clans/{clanId}/members/{memberUid}` `create` now requires `get(/databases/$(database)/documents/clans/$(clanId)).data.get('approvalStatus', 'approved') == 'approved'` whenever `incoming().role == 'member'`. Clan founders creating a new pending clan (`role == 'leader'`) remain unaffected.

### 4. Client-Side Stream Link Validation (Defense-in-Depth)
- **Before**: `normalizeLiveStream()` in `src/services/streamService.ts` sliced `raw.streamUrl` without verifying scheme or host before passing it to `<a href={featuredStream.streamUrl}>` in `src/components/CommunityPortal.tsx`.
- **Attack Vector**: If a malformed or non-HTTPS URL ever entered `liveStreams` (for example via manual admin/database edits), it would be rendered directly into an anchor `href`.
- **After Fix**: Added `sanitizeSafeStreamUrl()` enforcing `https:` and an explicit allowlist of Twitch, YouTube, and Kick hostnames, hid external stream links if empty, and added `referrerPolicy="strict-origin-when-cross-origin"` on the embed `<iframe>`.
