// Boost X entry for make.fun bounty boost-x-daily-20261221-2000
// Play code: makefun-vase-candy-yogurt
// Run: node --experimental-strip-types main.ts
// Validates POSTS.json (format / de-duplication / same account) and
// cross-checks it against the quote posts declared below. Each quote
// answers a different @makefunai pool post and that pool post was
// liked from @kale_zyy before submitting (checked by the house).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const playCode = "makefun-vase-candy-yogurt";
export const xAccount = "@kale_zyy";

/** A parsed X (Twitter) status URL, e.g. https://x.com/kale_zyy/status/123 */
export interface XStatusRef {
  handle: string;
  statusId: string;
  url: string;
}

// Handles: 1-15 chars, letters/digits/underscore. Status ids: digits only.
const X_STATUS_RE =
  /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

/**
 * Parse one X status URL strictly: https only, x.com host only,
 * /<handle>/status/<digits> path only — no query string, fragment,
 * trailing slash, or extra path segments.
 * Returns null instead of throwing so callers can report every bad entry.
 */
export function parseXStatusUrl(value: unknown): XStatusRef | null {
  if (typeof value !== "string") return null;
  const match = X_STATUS_RE.exec(value.trim());
  if (!match) return null;
  const [, handle, statusId] = match;
  return { handle, statusId, url: `https://x.com/${handle}/status/${statusId}` };
}

/**
 * Validate the POSTS.json list: exactly `expectedCount` links, every link a
 * well-formed X status URL, no duplicates (by status id, so the same post
 * under a different handle still counts as a duplicate), and every link
 * from the same account (`expectedHandle`, with or without the leading @).
 * Throws one Error listing all problems found; returns the parsed refs.
 */
export function validatePosts(
  links: unknown,
  expectedHandle: string = xAccount,
  expectedCount: number = 4,
): XStatusRef[] {
  const problems: string[] = [];
  if (!Array.isArray(links)) {
    throw new Error("POSTS.json: expected an array of post links");
  }
  if (links.length !== expectedCount) {
    problems.push(`expected exactly ${expectedCount} links, got ${links.length}`);
  }
  const wantHandle = expectedHandle.replace(/^@/, "").toLowerCase();
  const seenIds = new Map<string, number>();
  const refs: XStatusRef[] = [];
  links.forEach((link, index) => {
    const ref = parseXStatusUrl(link);
    if (!ref) {
      problems.push(`link ${index + 1} is not a valid X status URL: ${JSON.stringify(link)}`);
      return;
    }
    if (ref.handle.toLowerCase() !== wantHandle) {
      problems.push(
        `link ${index + 1} is from @${ref.handle}, expected @${wantHandle}: ${ref.url}`,
      );
    }
    const firstSeen = seenIds.get(ref.statusId);
    if (firstSeen !== undefined) {
      problems.push(
        `link ${index + 1} duplicates link ${firstSeen + 1} (status ${ref.statusId})`,
      );
    } else {
      seenIds.set(ref.statusId, index);
    }
    refs.push(ref);
  });
  if (problems.length > 0) {
    throw new Error(`POSTS.json validation failed:\n- ${problems.join("\n- ")}`);
  }
  return refs;
}

export const posts = [
  { topic: "Boost X 20261221 quote 1", quote: "https://x.com/kale_zyy/status/2135110466007408774" },
  { topic: "Boost X 20261221 quote 2", quote: "https://x.com/kale_zyy/status/2135110811974807737" },
  { topic: "Boost X 20261221 quote 3", quote: "https://x.com/kale_zyy/status/2135111150660653322" },
  { topic: "Boost X 20261221 quote 4", quote: "https://x.com/kale_zyy/status/2135111447608692969" },
] as const;

/**
 * Validate the declared quote posts: they must pass the same checks as
 * POSTS.json (four links, well-formed, de-duplicated, all from @kale_zyy).
 */
export function validatePostPairs(): XStatusRef[] {
  return validatePosts(
    posts.map((post) => post.quote),
    xAccount,
    4,
  );
}

/** Load POSTS.json next to this file and validate its `posts` array. */
export function loadAndValidatePostsFile(
  postsPath: string = join(dirname(fileURLToPath(import.meta.url)), "POSTS.json"),
): XStatusRef[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(postsPath, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read/parse ${postsPath}: ${(error as Error).message}`);
  }
  const links =
    parsed !== null && typeof parsed === "object" && "posts" in parsed
      ? (parsed as { posts: unknown }).posts
      : undefined;
  return validatePosts(links, xAccount, 4);
}

/**
 * Play codes are three lowercase words joined by hyphens after the makefun-
 * prefix (e.g. makefun-vase-candy-yogurt); a typo here would make every
 * quote post fail the house check, so refuse to run with a malformed code.
 */
export function validatePlayCode(code: string = playCode): string {
  if (!/^makefun-[a-z]+-[a-z]+-[a-z]+$/.test(code)) {
    throw new Error(`playCode is malformed: ${JSON.stringify(code)}`);
  }
  return code;
}

function main(): void {
  validatePlayCode();
  const declared = validatePostPairs();
  const fromFile = loadAndValidatePostsFile();
  const declaredIds = declared.map((ref) => ref.statusId).sort();
  const fileIds = fromFile.map((ref) => ref.statusId).sort();
  // Quote ids must be strictly increasing in declared order: X status ids
  // grow with time, so a non-increasing list means a stale post from an
  // earlier round was pasted in by mistake.
  const numericIds = declared.map((ref) => BigInt(ref.statusId));
  for (let i = 1; i < numericIds.length; i++) {
    if (numericIds[i]! <= numericIds[i - 1]!) {
      throw new Error(`quote status ids are not strictly increasing at link ${i + 1}`);
    }
  }
  if (declaredIds.join(",") !== fileIds.join(",")) {
    throw new Error(
      `POSTS.json does not match main.ts quotes: file=[${fileIds}] declared=[${declaredIds}]`,
    );
  }
  for (const post of posts) {
    console.log(`${post.topic}: ${post.quote} (${playCode})`);
  }
  console.log(
    `OK: ${fromFile.length} quote posts validated (format, no duplicates, all ${xAccount}); POSTS.json matches main.ts.`,
  );
}

// Only run when executed directly, so the validators stay importable/testable.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
