import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Boost X entry for @kale_zyy.
 *
 * Validates POSTS.json (in the same directory as this file) against the
 * four quote posts declared below. Run with:
 *
 *   node --experimental-strip-types main.ts
 */

export const PLAY_CODE: string = "makefun-vase-candy-yogurt";
export const ACCOUNT: string = "kale_zyy";

export const EXPECTED_POSTS: string[] = [
  "https://x.com/kale_zyy/status/2135110466007408774",
  "https://x.com/kale_zyy/status/2135110811974807737",
  "https://x.com/kale_zyy/status/2135111150660653322",
  "https://x.com/kale_zyy/status/2135111447608692969",
];

const X_STATUS_URL_PATTERN: RegExp =
  /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

/**
 * Validate a list of post URLs for this Boost X entry.
 *
 * Checks:
 * - the play code has a valid format;
 * - there are exactly 4 posts;
 * - every post is a well-formed X status URL;
 * - there are no duplicates;
 * - every post belongs to the same account (@kale_zyy);
 * - the posts match EXPECTED_POSTS exactly, in order;
 * - the status IDs are strictly increasing.
 *
 * Returns the validated posts, or throws an Error describing the problem.
 */
/**
 * Check whether a play code is well-formed: lowercase alphanumeric
 * segments joined by single hyphens, starting with the "makefun-"
 * prefix (for example "makefun-vase-candy-yogurt").
 */
export function validatePlayCode(code: string): boolean {
  return (
    code.startsWith("makefun-") &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) &&
    code.split("-").length >= 2
  );
}

export function validatePosts(posts: unknown): string[] {
  if (!validatePlayCode(PLAY_CODE)) {
    throw new Error(`Invalid play code format: ${PLAY_CODE}`);
  }

  if (!Array.isArray(posts)) {
    throw new Error("POSTS.json must contain a \"posts\" array");
  }

  if (posts.length !== 4) {
    throw new Error(`Expected exactly 4 posts, got ${posts.length}`);
  }

  const seen: Set<string> = new Set<string>();
  let previousStatusId: bigint | null = null;

  for (let index: number = 0; index < posts.length; index += 1) {
    const post: unknown = posts[index];

    if (typeof post !== "string") {
      throw new Error(`Post ${index + 1} is not a string`);
    }

    const match: RegExpExecArray | null = X_STATUS_URL_PATTERN.exec(post);
    if (match === null) {
      throw new Error(`Post ${index + 1} is not a valid X status URL: ${post}`);
    }

    const account: string = match[1];
    const statusId: bigint = BigInt(match[2]);

    if (seen.has(post)) {
      throw new Error(`Duplicate post: ${post}`);
    }
    seen.add(post);

    if (account !== ACCOUNT) {
      throw new Error(
        `Post ${index + 1} belongs to @${account}, expected @${ACCOUNT}: ${post}`,
      );
    }

    if (post !== EXPECTED_POSTS[index]) {
      throw new Error(
        `Post ${index + 1} does not match the declared post: ${post} !== ${EXPECTED_POSTS[index]}`,
      );
    }

    if (previousStatusId !== null && statusId <= previousStatusId) {
      throw new Error(
        `Status IDs must be strictly increasing: ${statusId} <= ${previousStatusId}`,
      );
    }
    previousStatusId = statusId;
  }

  return posts as string[];
}

function main(): void {
  const here: string = dirname(fileURLToPath(import.meta.url));
  const postsPath: string = join(here, "POSTS.json");
  const raw: string = readFileSync(postsPath, "utf8");
  const data: unknown = JSON.parse(raw);

  if (typeof data !== "object" || data === null || !("posts" in data)) {
    throw new Error('POSTS.json must have the shape {"posts": [...]}');
  }

  const posts: string[] = validatePosts(
    (data as { posts: unknown }).posts,
  );

  console.log(`Play code: ${PLAY_CODE}`);
  console.log(`Account: @${ACCOUNT}`);
  for (let index: number = 0; index < posts.length; index += 1) {
    console.log(`${index + 1}. ${posts[index]}`);
  }
  console.log(`OK: ${posts.length} posts validated for @${ACCOUNT} (${PLAY_CODE})`);
}

const entryPath: string | undefined = process.argv[1];
if (entryPath !== undefined && fileURLToPath(import.meta.url) === entryPath) {
  main();
}
