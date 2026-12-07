/**
 * Static interview-prep curriculum. Written once, costs zero AI tokens forever.
 * The roadmap AI call only PICKS module ids and writes short personalized
 * framing — all real content (problems, links, topics) lives here.
 */

export type Area = 'dsa' | 'lld' | 'hld' | 'behavioral' | 'networking';

export interface CurriculumItem {
  name: string;
  link?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
}

export interface CurriculumModule {
  id: string;
  area: Area;
  title: string;
  summary: string;
  items: CurriculumItem[];
}

const lc = (slug: string) => `https://leetcode.com/problems/${slug}/`;

export const CURRICULUM: CurriculumModule[] = [
  // ============================ DSA — Blind 75 ============================
  {
    id: 'dsa-arrays',
    area: 'dsa',
    title: 'Arrays & Hashing',
    summary: 'The bread-and-butter patterns every screen starts with.',
    items: [
      { name: 'Two Sum', link: lc('two-sum'), difficulty: 'Easy' },
      { name: 'Best Time to Buy and Sell Stock', link: lc('best-time-to-buy-and-sell-stock'), difficulty: 'Easy' },
      { name: 'Contains Duplicate', link: lc('contains-duplicate'), difficulty: 'Easy' },
      { name: 'Product of Array Except Self', link: lc('product-of-array-except-self'), difficulty: 'Medium' },
      { name: 'Maximum Subarray', link: lc('maximum-subarray'), difficulty: 'Medium' },
      { name: 'Maximum Product Subarray', link: lc('maximum-product-subarray'), difficulty: 'Medium' },
      { name: 'Find Minimum in Rotated Sorted Array', link: lc('find-minimum-in-rotated-sorted-array'), difficulty: 'Medium' },
      { name: 'Search in Rotated Sorted Array', link: lc('search-in-rotated-sorted-array'), difficulty: 'Medium' },
      { name: '3Sum', link: lc('3sum'), difficulty: 'Medium' },
      { name: 'Container With Most Water', link: lc('container-with-most-water'), difficulty: 'Medium' },
    ],
  },
  {
    id: 'dsa-strings',
    area: 'dsa',
    title: 'Strings & Sliding Window',
    summary: 'Window and frequency-map techniques — heavily asked at product companies.',
    items: [
      { name: 'Longest Substring Without Repeating Characters', link: lc('longest-substring-without-repeating-characters'), difficulty: 'Medium' },
      { name: 'Longest Repeating Character Replacement', link: lc('longest-repeating-character-replacement'), difficulty: 'Medium' },
      { name: 'Minimum Window Substring', link: lc('minimum-window-substring'), difficulty: 'Hard' },
      { name: 'Valid Anagram', link: lc('valid-anagram'), difficulty: 'Easy' },
      { name: 'Group Anagrams', link: lc('group-anagrams'), difficulty: 'Medium' },
      { name: 'Valid Parentheses', link: lc('valid-parentheses'), difficulty: 'Easy' },
      { name: 'Valid Palindrome', link: lc('valid-palindrome'), difficulty: 'Easy' },
      { name: 'Longest Palindromic Substring', link: lc('longest-palindromic-substring'), difficulty: 'Medium' },
      { name: 'Palindromic Substrings', link: lc('palindromic-substrings'), difficulty: 'Medium' },
      { name: 'Encode and Decode Strings', link: lc('encode-and-decode-strings'), difficulty: 'Medium' },
    ],
  },
  {
    id: 'dsa-linked-list',
    area: 'dsa',
    title: 'Linked Lists',
    summary: 'Pointer manipulation under pressure — classic phone-screen material.',
    items: [
      { name: 'Reverse Linked List', link: lc('reverse-linked-list'), difficulty: 'Easy' },
      { name: 'Linked List Cycle', link: lc('linked-list-cycle'), difficulty: 'Easy' },
      { name: 'Merge Two Sorted Lists', link: lc('merge-two-sorted-lists'), difficulty: 'Easy' },
      { name: 'Merge K Sorted Lists', link: lc('merge-k-sorted-lists'), difficulty: 'Hard' },
      { name: 'Remove Nth Node From End of List', link: lc('remove-nth-node-from-end-of-list'), difficulty: 'Medium' },
      { name: 'Reorder List', link: lc('reorder-list'), difficulty: 'Medium' },
    ],
  },
  {
    id: 'dsa-trees',
    area: 'dsa',
    title: 'Trees & Tries',
    summary: 'Recursion, traversals, BST properties, prefix trees.',
    items: [
      { name: 'Maximum Depth of Binary Tree', link: lc('maximum-depth-of-binary-tree'), difficulty: 'Easy' },
      { name: 'Same Tree', link: lc('same-tree'), difficulty: 'Easy' },
      { name: 'Invert Binary Tree', link: lc('invert-binary-tree'), difficulty: 'Easy' },
      { name: 'Binary Tree Maximum Path Sum', link: lc('binary-tree-maximum-path-sum'), difficulty: 'Hard' },
      { name: 'Binary Tree Level Order Traversal', link: lc('binary-tree-level-order-traversal'), difficulty: 'Medium' },
      { name: 'Serialize and Deserialize Binary Tree', link: lc('serialize-and-deserialize-binary-tree'), difficulty: 'Hard' },
      { name: 'Subtree of Another Tree', link: lc('subtree-of-another-tree'), difficulty: 'Easy' },
      { name: 'Construct Binary Tree from Preorder and Inorder', link: lc('construct-binary-tree-from-preorder-and-inorder-traversal'), difficulty: 'Medium' },
      { name: 'Validate Binary Search Tree', link: lc('validate-binary-search-tree'), difficulty: 'Medium' },
      { name: 'Kth Smallest Element in a BST', link: lc('kth-smallest-element-in-a-bst'), difficulty: 'Medium' },
      { name: 'Lowest Common Ancestor of a BST', link: lc('lowest-common-ancestor-of-a-binary-search-tree'), difficulty: 'Medium' },
      { name: 'Implement Trie (Prefix Tree)', link: lc('implement-trie-prefix-tree'), difficulty: 'Medium' },
      { name: 'Design Add and Search Words', link: lc('design-add-and-search-words-data-structure'), difficulty: 'Medium' },
      { name: 'Word Search II', link: lc('word-search-ii'), difficulty: 'Hard' },
    ],
  },
  {
    id: 'dsa-graphs',
    area: 'dsa',
    title: 'Graphs',
    summary: 'BFS/DFS, topological sort, union-find — where FAANG onsites live.',
    items: [
      { name: 'Clone Graph', link: lc('clone-graph'), difficulty: 'Medium' },
      { name: 'Course Schedule', link: lc('course-schedule'), difficulty: 'Medium' },
      { name: 'Pacific Atlantic Water Flow', link: lc('pacific-atlantic-water-flow'), difficulty: 'Medium' },
      { name: 'Number of Islands', link: lc('number-of-islands'), difficulty: 'Medium' },
      { name: 'Longest Consecutive Sequence', link: lc('longest-consecutive-sequence'), difficulty: 'Medium' },
      { name: 'Alien Dictionary (Premium)', link: lc('alien-dictionary'), difficulty: 'Hard' },
      { name: 'Graph Valid Tree (Premium)', link: lc('graph-valid-tree'), difficulty: 'Medium' },
      { name: 'Number of Connected Components (Premium)', link: lc('number-of-connected-components-in-an-undirected-graph'), difficulty: 'Medium' },
    ],
  },
  {
    id: 'dsa-dp',
    area: 'dsa',
    title: 'Dynamic Programming',
    summary: 'The differentiator round at tier-1 companies.',
    items: [
      { name: 'Climbing Stairs', link: lc('climbing-stairs'), difficulty: 'Easy' },
      { name: 'Coin Change', link: lc('coin-change'), difficulty: 'Medium' },
      { name: 'Longest Increasing Subsequence', link: lc('longest-increasing-subsequence'), difficulty: 'Medium' },
      { name: 'Longest Common Subsequence', link: lc('longest-common-subsequence'), difficulty: 'Medium' },
      { name: 'Word Break', link: lc('word-break'), difficulty: 'Medium' },
      { name: 'Combination Sum IV', link: lc('combination-sum-iv'), difficulty: 'Medium' },
      { name: 'House Robber', link: lc('house-robber'), difficulty: 'Medium' },
      { name: 'House Robber II', link: lc('house-robber-ii'), difficulty: 'Medium' },
      { name: 'Decode Ways', link: lc('decode-ways'), difficulty: 'Medium' },
      { name: 'Unique Paths', link: lc('unique-paths'), difficulty: 'Medium' },
      { name: 'Jump Game', link: lc('jump-game'), difficulty: 'Medium' },
    ],
  },
  {
    id: 'dsa-intervals-matrix',
    area: 'dsa',
    title: 'Intervals, Matrix & Heap',
    summary: 'Scheduling-style problems and 2-D array manipulation.',
    items: [
      { name: 'Insert Interval', link: lc('insert-interval'), difficulty: 'Medium' },
      { name: 'Merge Intervals', link: lc('merge-intervals'), difficulty: 'Medium' },
      { name: 'Non-overlapping Intervals', link: lc('non-overlapping-intervals'), difficulty: 'Medium' },
      { name: 'Meeting Rooms (Premium)', link: lc('meeting-rooms'), difficulty: 'Easy' },
      { name: 'Meeting Rooms II (Premium)', link: lc('meeting-rooms-ii'), difficulty: 'Medium' },
      { name: 'Set Matrix Zeroes', link: lc('set-matrix-zeroes'), difficulty: 'Medium' },
      { name: 'Spiral Matrix', link: lc('spiral-matrix'), difficulty: 'Medium' },
      { name: 'Rotate Image', link: lc('rotate-image'), difficulty: 'Medium' },
      { name: 'Word Search', link: lc('word-search'), difficulty: 'Medium' },
      { name: 'Top K Frequent Elements', link: lc('top-k-frequent-elements'), difficulty: 'Medium' },
      { name: 'Find Median from Data Stream', link: lc('find-median-from-data-stream'), difficulty: 'Hard' },
    ],
  },
  {
    id: 'dsa-bits',
    area: 'dsa',
    title: 'Bit Manipulation',
    summary: 'Quick wins — small set, frequently reused.',
    items: [
      { name: 'Sum of Two Integers', link: lc('sum-of-two-integers'), difficulty: 'Medium' },
      { name: 'Number of 1 Bits', link: lc('number-of-1-bits'), difficulty: 'Easy' },
      { name: 'Counting Bits', link: lc('counting-bits'), difficulty: 'Easy' },
      { name: 'Missing Number', link: lc('missing-number'), difficulty: 'Easy' },
      { name: 'Reverse Bits', link: lc('reverse-bits'), difficulty: 'Easy' },
    ],
  },

  // ============================ LLD ============================
  {
    id: 'lld-oops-solid',
    area: 'lld',
    title: 'OOPS & SOLID Foundations',
    summary: 'The vocabulary every LLD round is graded on.',
    items: [
      { name: 'Four pillars: encapsulation, abstraction, inheritance, polymorphism — with code examples' },
      { name: 'SOLID: one violation + fix per principle, in your primary language' },
      { name: 'Composition vs inheritance — when and why' },
      { name: 'Common patterns: Factory, Strategy, Observer, Singleton (and why Singleton is a trap)' },
    ],
  },
  {
    id: 'lld-diagrams',
    area: 'lld',
    title: 'Class & Sequence Diagrams',
    summary: 'Communicating a design before writing code.',
    items: [
      { name: 'Class diagrams: entities, relations (is-a / has-a), multiplicity' },
      { name: 'Sequence diagrams: main request flow across components' },
      { name: 'Practice: draw both for one of YOUR resume projects, from memory' },
    ],
  },
  {
    id: 'lld-contracts',
    area: 'lld',
    title: 'Schema & API Contracts',
    summary: 'Tables and endpoints — the part interviewers poke hardest.',
    items: [
      { name: 'DB schema design: keys, indexes, normalization vs denormalization trade-offs' },
      { name: 'API contract design: REST verbs, status codes, idempotency, versioning, pagination' },
      { name: 'Practice: write the schema + 4 endpoint contracts for your main project' },
    ],
  },
  {
    id: 'lld-faq-problems',
    area: 'lld',
    title: 'Classic LLD Problems (FAQ)',
    summary: 'Design + pseudo-code implementation. Practice 1-2 end-to-end per week.',
    items: [
      { name: 'Parking Lot — classes, pricing strategy, spot allocation' },
      { name: 'Elevator System — state machine, scheduling' },
      { name: 'Splitwise — debt simplification, group balances' },
      { name: 'Rate Limiter — token bucket vs sliding window, thread safety' },
      { name: 'LRU Cache — hashmap + doubly linked list', link: lc('lru-cache') },
      { name: 'BookMyShow — seat locking, concurrency' },
      { name: 'Snake & Ladder / Chess — board game modeling' },
    ],
  },

  // ============================ HLD ============================
  {
    id: 'hld-fundamentals',
    area: 'hld',
    title: 'System Design Fundamentals',
    summary: 'The building blocks — know each one\'s trade-offs cold.',
    items: [
      { name: 'Vertical vs horizontal scaling; stateless services' },
      { name: 'Load balancers (L4 vs L7), health checks' },
      { name: 'Caching: cache-aside, write-through, TTLs, eviction, thundering herd' },
      { name: 'CDN, DNS, edge basics' },
      { name: 'CAP theorem, consistency models — explain with real examples' },
    ],
  },
  {
    id: 'hld-storage',
    area: 'hld',
    title: 'Storage & Data at Scale',
    summary: 'Where senior loops separate candidates.',
    items: [
      { name: 'SQL vs NoSQL: when each wins, with concrete products' },
      { name: 'Sharding strategies, partition keys, hotspots' },
      { name: 'Replication: leader-follower, quorums, failover' },
      { name: 'Indexes: B-tree vs LSM, why writes vs reads differ' },
    ],
  },
  {
    id: 'hld-async',
    area: 'hld',
    title: 'Queues & Async Processing',
    summary: 'Decoupling, retries, and exactly-once myths.',
    items: [
      { name: 'Message queues vs streams (SQS/RabbitMQ vs Kafka)' },
      { name: 'Delivery semantics: at-least-once + idempotent consumers' },
      { name: 'Backpressure, DLQs, retry with exponential backoff' },
    ],
  },
  {
    id: 'hld-faq-problems',
    area: 'hld',
    title: 'Classic HLD Problems (FAQ)',
    summary: 'Practice the standard set — 45 minutes each, out loud.',
    items: [
      { name: 'URL shortener (start here — covers hashing, storage, redirects, analytics)' },
      { name: 'News feed / timeline (fan-out on write vs read)' },
      { name: 'Chat system (WebSockets, presence, message ordering)' },
      { name: 'Notification service (multi-channel, rate limits, dedupe)' },
      { name: 'Ride matching / food delivery (geo-indexing, real-time updates)' },
    ],
  },

  // ============================ BEHAVIORAL ============================
  {
    id: 'behavioral-star',
    area: 'behavioral',
    title: 'STAR Stories',
    summary: 'Prepared stories beat improvisation every time.',
    items: [
      { name: 'Write 6 STAR stories from YOUR projects: conflict, failure, leadership, ambiguity, deadline, disagreement with manager' },
      { name: 'Each story: 90 seconds spoken, with a measurable result' },
      { name: 'Map stories to Amazon Leadership Principles if targeting Amazon' },
    ],
  },
  {
    id: 'behavioral-faq',
    area: 'behavioral',
    title: 'Behavioral FAQ',
    summary: 'The questions that are coming, verbatim.',
    items: [
      { name: '"Tell me about yourself" — 2-minute pitch aligned to the target role' },
      { name: '"Why are you leaving?" / "Why us?" — positive, specific answers' },
      { name: '"Biggest technical challenge" — pick the project with the most depth' },
      { name: 'Salary expectation handling — give a researched range, not a number' },
    ],
  },

  // ============================ NETWORKING / CS ============================
  {
    id: 'networking-basics',
    area: 'networking',
    title: 'Networking & CS Fundamentals',
    summary: 'Screening-round staples, especially at service→product transitions.',
    items: [
      { name: 'TCP vs UDP; the TCP handshake; what happens when you type a URL' },
      { name: 'HTTP/1.1 vs HTTP/2, HTTPS/TLS basics, cookies vs tokens' },
      { name: 'DNS resolution path; WebSockets vs polling' },
      { name: 'Processes vs threads; deadlock conditions; OS scheduling basics' },
    ],
  },
];

export const MODULE_INDEX: Record<string, CurriculumModule> = Object.fromEntries(
  CURRICULUM.map((m) => [m.id, m])
);

/** Compact catalog string passed to the roadmap prompt (ids + titles only). */
export function moduleCatalog(): string {
  return CURRICULUM.map((m) => `${m.id}: ${m.title} [${m.area}]`).join('\n');
}

/**
 * ======================== Trusted resource catalog (schema v4) ========================
 * Flat, id-indexed view over CURRICULUM's items — this is the ONLY source of
 * external practice links the Interview Sprint v4 Gemini call is allowed to
 * cite (via `resource_id`). The model is never allowed to write a raw URL:
 * it may only reference one of these ids, and validation
 * (lib/roadmap/validate.ts's validateInterviewDaysV4) rejects any
 * `resource_id` that doesn't resolve here. Most CS/LLD/HLD/behavioral items
 * (and virtually all non-engineering-role content) have no `url` — those
 * stay self-contained via the task's own `question` text, no link needed.
 */
export interface ResourceEntry {
  id: string;
  title: string;
  url?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  area: Area;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '');
}

export const RESOURCE_CATALOG: ResourceEntry[] = CURRICULUM.flatMap((m) =>
  m.items.map((it) => ({
    id: `${m.area}:${slugify(it.name)}`,
    title: it.name,
    url: it.link,
    difficulty: it.difficulty,
    area: m.area,
  }))
);

export const RESOURCE_INDEX: Record<string, ResourceEntry> = Object.fromEntries(
  RESOURCE_CATALOG.map((r) => [r.id, r])
);

/** Resolves a trusted resource_id to its catalog entry — undefined if the
 *  model cited an id that isn't in the catalog (never trust an unresolved id). */
export function getResource(id: string): ResourceEntry | undefined {
  return RESOURCE_INDEX[id];
}

/** Compact id+title(+difficulty) catalog string for the roadmap prompt,
 *  filtered to the areas relevant to one track — keeps the prompt from
 *  offering (and the model from citing) resources outside the track's topic. */
export function resourceCatalogForAreas(areas: readonly Area[]): string {
  if (areas.length === 0) return '(none — do not include a resource_id for this track)';
  return RESOURCE_CATALOG.filter((r) => areas.includes(r.area))
    .map((r) => `${r.id}: ${r.title}${r.difficulty ? ` [${r.difficulty}]` : ''}`)
    .join('\n');
}

/** Company tier used to calibrate difficulty expectations. */
export function companyTier(name: string): 'faang' | 'tier1' | 'product' | 'other' {
  const n = name.toLowerCase();
  if (/google|amazon|meta|facebook|apple|netflix|microsoft/.test(n)) return 'faang';
  if (/uber|stripe|atlassian|airbnb|linkedin|nvidia|databricks|snowflake|salesforce|adobe|twitter|x corp/.test(n)) return 'tier1';
  if (/flipkart|swiggy|zomato|cred|razorpay|phonepe|zerodha|meesho|groww|paytm|ola|freshworks|zoho|myntra|dream11/.test(n)) return 'product';
  return 'other';
}
