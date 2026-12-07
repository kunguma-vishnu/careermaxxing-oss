import Link from 'next/link';
import type { Metadata } from 'next';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import RoadmapDiagram, { type RoadmapDiagramNode } from '@/components/roadmap/RoadmapDiagram';
import RoadmapFaq from '@/components/roadmap/RoadmapFaq';
import { PUBLIC_ALL_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import {
  ChevronLeftIcon,
  ArrowRightIcon,
  ListIcon,
  RouteIcon,
  ZapIcon,
  RouteIcon as SearchIcon,
  LinkIcon,
  RocketIcon,
  BookIcon,
  TrophyIcon,
  TrendingUpIcon,
  SparkleIcon,
  ShieldIcon,
  TargetIcon,
} from '@/components/icons';

/**
 * Public, unauthenticated "DSA 75" practice list — 75 curated data
 * structures & algorithms problems grouped by pattern, foundational to
 * advanced. Fully static, hand-authored, zero Supabase/AI calls, same
 * acquisition pattern as app/roadmap/[role-slug]/page.tsx (registered in
 * lib/roadmap/publicRoleDirectory.ts so it shows up on the /roadmap hub and
 * every role page's "Other roles" cross-links).
 *
 * Reuses RoadmapDiagram for the visual chrome (node-graph spine + sidebar),
 * same as the role pages: each node here is one pattern/category rather than one skill
 * stage, and its `points` are individual problems ("Problem name: difficulty,
 * one-line technique hint") instead of prose.
 *
 * Deliberately does not link out to LeetCode/other judges per-problem — the
 * house rule against generating unverified URLs, and it keeps this page a
 * pure reference list rather than a maintenance burden against link rot.
 * Problem names and difficulties are flagged for manual review before ship.
 */
const SLUG = 'dsa-75';

export const metadata: Metadata = buildPageMetadata({
  title: 'DSA 75: 75 Essential Coding Interview Problems by Pattern | Careermaxxing',
  description:
    'A curated list of 75 data structures & algorithms practice problems, grouped by pattern: arrays, two pointers, sliding window, stacks, trees, graphs, dynamic programming, and more. Free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const iconClass = 'h-4 w-4';

interface Problem {
  label: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  hint: string;
}

function points(problems: Problem[]) {
  return problems.map((p) => ({ label: p.label, text: `${p.difficulty}. ${p.hint}` }));
}

const NODES: RoadmapDiagramNode[] = [
  {
    step: '01',
    title: 'Arrays & hashing: 8 problems',
    icon: <ListIcon className={iconClass} />,
    summary:
      'The base layer of almost every interview. A hash map turns most "have I seen this before" or "what pairs up to a target" questions from O(n squared) into O(n).',
    points: points([
      { label: 'Two Sum', difficulty: 'Easy', hint: 'Hash map of value to index, one pass.' },
      { label: 'Contains Duplicate', difficulty: 'Easy', hint: 'Hash set, return true on a repeat.' },
      { label: 'Valid Anagram', difficulty: 'Easy', hint: 'Compare character-frequency counts.' },
      { label: 'Group Anagrams', difficulty: 'Medium', hint: 'Sorted string (or letter count tuple) as the map key.' },
      { label: 'Top K Frequent Elements', difficulty: 'Medium', hint: 'Frequency map plus a heap or bucket sort.' },
      {
        label: 'Product of Array Except Self',
        difficulty: 'Medium',
        hint: 'Prefix products from the left, suffix products from the right, no division.',
      },
      { label: 'Valid Sudoku', difficulty: 'Medium', hint: 'Hash sets per row, column, and 3x3 box.' },
      {
        label: 'Longest Consecutive Sequence',
        difficulty: 'Medium',
        hint: 'Hash set, only start counting from a number with no left neighbor.',
      },
    ]),
    chips: ['Hash map', 'Hash set', 'Prefix sums'],
  },
  {
    step: '02',
    title: 'Two pointers: 5 problems',
    icon: <TargetIcon className={iconClass} />,
    summary: 'Two indices moving toward or away from each other on sorted data, avoiding a nested loop.',
    points: points([
      { label: 'Valid Palindrome', difficulty: 'Easy', hint: 'Pointers from both ends, skip non-alphanumeric.' },
      {
        label: 'Two Sum II - Input Array Is Sorted',
        difficulty: 'Medium',
        hint: 'Move the low pointer up or the high pointer down based on the sum.',
      },
      { label: '3Sum', difficulty: 'Medium', hint: 'Sort, fix one number, two-pointer the rest, skip duplicates.' },
      {
        label: 'Container With Most Water',
        difficulty: 'Medium',
        hint: 'Always move the pointer at the shorter line inward.',
      },
      {
        label: 'Trapping Rain Water',
        difficulty: 'Hard',
        hint: 'Track the running max height from each side as the pointers close in.',
      },
    ]),
    chips: ['Two pointers', 'Sorted array'],
  },
  {
    step: '03',
    title: 'Sliding window: 5 problems',
    icon: <ZapIcon className={iconClass} />,
    summary: 'A window that expands and shrinks over a contiguous range, tracking a running condition as it moves.',
    points: points([
      {
        label: 'Best Time to Buy and Sell Stock',
        difficulty: 'Easy',
        hint: 'Track the minimum seen so far and the best profit against it.',
      },
      {
        label: 'Longest Substring Without Repeating Characters',
        difficulty: 'Medium',
        hint: 'Shrink the window from the left whenever a character repeats.',
      },
      {
        label: 'Longest Repeating Character Replacement',
        difficulty: 'Medium',
        hint: 'Window valid while (window length minus most-frequent-char count) is at most k.',
      },
      { label: 'Permutation in String', difficulty: 'Medium', hint: 'Fixed-size window, compare character counts.' },
      {
        label: 'Minimum Window Substring',
        difficulty: 'Hard',
        hint: 'Expand until valid, then shrink from the left to find the smallest valid window.',
      },
    ]),
    chips: ['Sliding window', 'Two pointers'],
  },
  {
    step: '04',
    title: 'Stack: 5 problems',
    icon: <RouteIcon className={iconClass} />,
    summary: 'Last-in-first-out order fits matching, undo, and "next greater element" style problems cleanly.',
    points: points([
      { label: 'Valid Parentheses', difficulty: 'Easy', hint: 'Push opens, pop and match on closes.' },
      { label: 'Min Stack', difficulty: 'Medium', hint: 'A second stack tracking the running minimum.' },
      {
        label: 'Evaluate Reverse Polish Notation',
        difficulty: 'Medium',
        hint: 'Push numbers, pop two and apply the operator on each operator token.',
      },
      { label: 'Generate Parentheses', difficulty: 'Medium', hint: 'Backtrack, only add a close when opens exceed closes.' },
      {
        label: 'Daily Temperatures',
        difficulty: 'Medium',
        hint: 'Monotonic decreasing stack of indices, pop when a warmer day appears.',
      },
    ]),
    chips: ['Stack', 'Monotonic stack'],
  },
  {
    step: '05',
    title: 'Binary search: 5 problems',
    icon: <SearchIcon className={iconClass} />,
    summary: 'Halving a sorted (or monotonic) search space every step, not only on plain sorted arrays.',
    points: points([
      { label: 'Binary Search', difficulty: 'Easy', hint: 'Classic low/high/mid loop on a sorted array.' },
      { label: 'Search a 2D Matrix', difficulty: 'Medium', hint: 'Treat the grid as one flattened sorted array.' },
      {
        label: 'Koko Eating Bananas',
        difficulty: 'Medium',
        hint: 'Binary search the eating speed, not the array.',
      },
      {
        label: 'Find Minimum in Rotated Sorted Array',
        difficulty: 'Medium',
        hint: 'Compare mid against the right end to tell which half is sorted.',
      },
      {
        label: 'Search in Rotated Sorted Array',
        difficulty: 'Medium',
        hint: 'Identify the sorted half first, then decide which half to search.',
      },
    ]),
    chips: ['Binary search', 'Search on answer'],
  },
  {
    step: '06',
    title: 'Linked list: 7 problems',
    icon: <LinkIcon className={iconClass} />,
    summary: 'Pointer manipulation without an index. Draw the nodes on paper before touching code.',
    points: points([
      { label: 'Reverse Linked List', difficulty: 'Easy', hint: 'Track previous, current, and next while flipping pointers.' },
      { label: 'Merge Two Sorted Lists', difficulty: 'Easy', hint: 'Dummy head, attach the smaller current node each step.' },
      {
        label: 'Reorder List',
        difficulty: 'Medium',
        hint: 'Find the middle, reverse the second half, then interleave the two halves.',
      },
      {
        label: 'Remove Nth Node From End of List',
        difficulty: 'Medium',
        hint: 'Two pointers n apart, move both until the lead hits the end.',
      },
      {
        label: 'Copy List with Random Pointer',
        difficulty: 'Medium',
        hint: 'Hash map from original node to its copy, then wire up next and random.',
      },
      { label: 'Linked List Cycle', difficulty: 'Easy', hint: "Floyd's slow and fast pointers." },
      { label: 'LRU Cache', difficulty: 'Medium', hint: 'Doubly linked list plus a hash map of key to node.' },
    ]),
    chips: ['Linked list', 'Fast & slow pointers', 'Dummy node'],
  },
  {
    step: '07',
    title: 'Trees: 10 problems',
    icon: <RouteIcon className={iconClass} />,
    summary: 'Recursion is the default tool. Most tree problems fall out of a clean base case plus a recursive case.',
    points: points([
      { label: 'Invert Binary Tree', difficulty: 'Easy', hint: 'Swap left and right at every node, recursively.' },
      { label: 'Maximum Depth of Binary Tree', difficulty: 'Easy', hint: '1 plus the larger of the two subtree depths.' },
      {
        label: 'Diameter of Binary Tree',
        difficulty: 'Easy',
        hint: 'At each node, track left depth plus right depth as a candidate answer.',
      },
      { label: 'Balanced Binary Tree', difficulty: 'Easy', hint: 'Return -1 up the recursion the moment a subtree is unbalanced.' },
      { label: 'Same Tree', difficulty: 'Easy', hint: 'Recursively compare values and both children.' },
      { label: 'Subtree of Another Tree', difficulty: 'Easy', hint: 'Same Tree check run at every node of the larger tree.' },
      {
        label: 'Binary Tree Level Order Traversal',
        difficulty: 'Medium',
        hint: 'BFS with a queue, processing one full level per loop iteration.',
      },
      { label: 'Validate Binary Search Tree', difficulty: 'Medium', hint: 'Carry a valid (low, high) range down the recursion.' },
      {
        label: 'Kth Smallest Element in a BST',
        difficulty: 'Medium',
        hint: 'Inorder traversal visits BST values in sorted order.',
      },
      {
        label: 'Lowest Common Ancestor of a Binary Search Tree',
        difficulty: 'Medium',
        hint: 'Go left or right based on where both target values fall relative to the current node.',
      },
    ]),
    chips: ['Recursion', 'DFS', 'BFS', 'BST property'],
  },
  {
    step: '08',
    title: 'Tries: 3 problems',
    icon: <BookIcon className={iconClass} />,
    summary: 'A tree built for prefixes. Reach for it whenever a problem is about searching by string prefix.',
    points: points([
      {
        label: 'Implement Trie (Prefix Tree)',
        difficulty: 'Medium',
        hint: 'Each node holds child links per character and an end-of-word flag.',
      },
      {
        label: 'Design Add and Search Words Data Structure',
        difficulty: 'Medium',
        hint: 'Trie plus DFS branching at wildcard characters.',
      },
      {
        label: 'Word Search II',
        difficulty: 'Hard',
        hint: 'Build a trie of the words, then DFS the grid, pruning branches the trie rules out.',
      },
    ]),
    chips: ['Trie', 'Prefix search'],
  },
  {
    step: '09',
    title: 'Heap / priority queue: 5 problems',
    icon: <TrendingUpIcon className={iconClass} />,
    summary: 'Whenever a problem only cares about the k smallest or largest values, a heap beats a full sort.',
    points: points([
      {
        label: 'Kth Largest Element in a Stream',
        difficulty: 'Easy',
        hint: 'Min-heap capped at size k; the root is the answer.',
      },
      { label: 'Last Stone Weight', difficulty: 'Easy', hint: 'Max-heap, repeatedly pop the two heaviest and push the difference.' },
      { label: 'K Closest Points to Origin', difficulty: 'Medium', hint: 'Max-heap of size k keyed by distance.' },
      {
        label: 'Kth Largest Element in an Array',
        difficulty: 'Medium',
        hint: 'Min-heap of size k, or quickselect for average O(n).',
      },
      {
        label: 'Task Scheduler',
        difficulty: 'Medium',
        hint: 'Max-heap by frequency, filling cooldown slots greedily.',
      },
    ]),
    chips: ['Heap', 'Priority queue', 'Quickselect'],
  },
  {
    step: '10',
    title: 'Backtracking: 5 problems',
    icon: <RouteIcon className={iconClass} />,
    summary: 'Explore a choice, recurse, undo the choice. The template barely changes between problems.',
    points: points([
      { label: 'Subsets', difficulty: 'Medium', hint: 'At each element, branch into include and exclude.' },
      { label: 'Combination Sum', difficulty: 'Medium', hint: 'Branch on each candidate, allow reuse, prune once the running sum passes the target.' },
      { label: 'Permutations', difficulty: 'Medium', hint: 'Swap-based backtracking or a used-elements set.' },
      { label: 'Word Search', difficulty: 'Medium', hint: 'DFS from every cell, mark visited, backtrack the mark on the way out.' },
      {
        label: 'Palindrome Partitioning',
        difficulty: 'Medium',
        hint: 'Branch on every prefix that is itself a palindrome.',
      },
    ]),
    chips: ['Backtracking', 'DFS', 'Recursion tree'],
  },
  {
    step: '11',
    title: 'Graphs: 7 problems',
    icon: <ShieldIcon className={iconClass} />,
    summary: 'BFS for shortest paths on unweighted graphs, DFS for reachability, connectivity, and cycle checks.',
    points: points([
      { label: 'Number of Islands', difficulty: 'Medium', hint: 'DFS or BFS flood fill from every unvisited land cell.' },
      { label: 'Clone Graph', difficulty: 'Medium', hint: 'DFS or BFS with a hash map from original node to its clone.' },
      {
        label: 'Pacific Atlantic Water Flow',
        difficulty: 'Medium',
        hint: 'DFS inward from each ocean\'s border cells, then intersect the two reachable sets.',
      },
      { label: 'Course Schedule', difficulty: 'Medium', hint: 'Cycle detection on a directed graph, prerequisite as an edge.' },
      {
        label: 'Number of Connected Components in an Undirected Graph',
        difficulty: 'Medium',
        hint: 'Union-find, or DFS from every unvisited node, counting components.',
      },
      {
        label: 'Graph Valid Tree',
        difficulty: 'Medium',
        hint: 'A valid tree needs exactly n-1 edges and no cycle, check both.',
      },
      {
        label: 'Word Ladder',
        difficulty: 'Hard',
        hint: 'BFS over words, an edge exists between words one letter apart.',
      },
    ]),
    chips: ['BFS', 'DFS', 'Union-find', 'Topological order'],
  },
  {
    step: '12',
    title: '1-D dynamic programming: 7 problems',
    icon: <SparkleIcon className={iconClass} />,
    summary: 'Build the answer for position i from the answers to smaller positions, usually i-1 and i-2.',
    points: points([
      { label: 'Climbing Stairs', difficulty: 'Easy', hint: 'ways(i) = ways(i-1) + ways(i-2), same shape as Fibonacci.' },
      { label: 'House Robber', difficulty: 'Medium', hint: 'At each house, take the better of skip it or rob it plus i-2.' },
      { label: 'House Robber II', difficulty: 'Medium', hint: 'Run House Robber twice, once excluding the first house and once excluding the last.' },
      {
        label: 'Longest Palindromic Substring',
        difficulty: 'Medium',
        hint: 'Expand outward from every center (odd and even length).',
      },
      { label: 'Decode Ways', difficulty: 'Medium', hint: 'At each digit, add ways using one digit and, if valid, ways using two digits.' },
      { label: 'Coin Change', difficulty: 'Medium', hint: 'Bottom-up table of minimum coins for every amount up to the target.' },
      {
        label: 'Longest Increasing Subsequence',
        difficulty: 'Medium',
        hint: 'O(n squared) table, or O(n log n) with a patience-sorting array.',
      },
    ]),
    chips: ['1-D DP', 'Memoization', 'Tabulation'],
  },
  {
    step: '13',
    title: 'Greedy & intervals: 3 problems',
    icon: <TrophyIcon className={iconClass} />,
    summary: 'Make the locally best choice at each step and prove (or trust) it leads to a globally best answer.',
    points: points([
      { label: 'Maximum Subarray', difficulty: 'Medium', hint: "Kadane's algorithm: reset the running sum to zero whenever it goes negative." },
      { label: 'Jump Game', difficulty: 'Medium', hint: 'Track the furthest reachable index while scanning left to right.' },
      { label: 'Merge Intervals', difficulty: 'Medium', hint: 'Sort by start time, merge whenever the next interval overlaps the last one kept.' },
    ]),
    chips: ['Greedy', 'Intervals'],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is 75 problems actually enough to prepare for interviews?',
    a: 'For most mid-level interviews, yes, if you understand the pattern behind each problem rather than memorizing the solution. These 75 cover every pattern that shows up repeatedly across real interviews; a much longer list mostly adds more of the same pattern rather than new ones.',
  },
  {
    q: 'What order should I solve these in?',
    a: 'Top to bottom. The categories are ordered from foundational (arrays, two pointers) to more advanced (graphs, dynamic programming), and later categories lean on comfort with earlier ones, especially recursion for trees, backtracking, and DP.',
  },
  {
    q: 'Should I read the hint before attempting a problem?',
    a: 'Try the problem cold for at least fifteen to twenty minutes first. The hint here is a nudge toward the pattern, not a full solution, and struggling with it for a while before checking is what builds the skill.',
  },
  {
    q: 'Do I need to solve every problem in a category before moving on?',
    a: 'No. If a pattern clicks after three or four problems, move to the next category and come back later. Revisiting a category after a break, once you have more pattern recognition, is often more useful than grinding it in one sitting.',
  },
  {
    q: "What if I can't solve a problem at all?",
    a: 'Read an editorial or explanation, understand the approach fully, then close it and re-solve it from scratch a day or two later without looking. Copying a solution without re-deriving it later rarely sticks.',
  },
  {
    q: 'How does this list relate to Interview Ready on Careermaxxing?',
    a: 'This is a free, general-purpose practice list. Interview Ready builds a personalized 30-day plan around your resume and a specific target role, sequencing DSA practice with system design and behavioural prep in the right order for that role.',
  },
];

export default function Dsa75Page() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roadmaps
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">DSA 75</h1>
        <p className="mt-4 max-w-2xl text-slate">
          75 data structures & algorithms problems, grouped by the pattern they teach and ordered from
          foundational to advanced: arrays and hashing through two pointers, sliding window, stacks, binary
          search, linked lists, trees, tries, heaps, backtracking, graphs, dynamic programming, and greedy.
          Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          work down the list in order. Each problem lists its difficulty and a one-line hint toward the
          technique, not the full solution. Attempt a problem before reading its hint, and revisit a category
          once the pattern clicks rather than grinding every problem in one sitting.
        </div>

        <RoadmapDiagram nodes={NODES} />

        <RoadmapFaq items={FAQ_ITEMS} />
        <JsonLd data={buildFaqJsonLd(FAQ_ITEMS)} />

        {/* Bridge CTA into the paid Interview Ready product. */}
        <div className="panel mt-12 overflow-hidden p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-navy sm:text-2xl">
            Want these sequenced into a full interview plan?
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate">
            This list is the practice set. <strong className="text-ink">Interview Ready</strong> turns it into a
            personalized 30-day plan built around your resume and a specific target role: DSA in the right
            order, plus system design and behavioural prep, with a guided Build-a-Project track alongside it.
            Start free.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90"
            >
              Build my free plan
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/roadmap/dsa-faq-150" className="text-sm font-medium text-primary hover:underline">
              DSA FAQ 150
            </Link>
            <Link href="/roadmap" className="text-sm font-medium text-primary hover:underline">
              Browse other roles
            </Link>
          </div>
        </div>

        {otherRoles.length > 0 && (
          <div className="mt-12">
            <h2 className="text-sm font-semibold text-navy">Other roadmaps</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {otherRoles.map((r) => (
                <Link
                  key={r.slug}
                  href={`/roadmap/${r.slug}`}
                  className="rounded-full border border-hairline px-3 py-1.5 text-xs text-slate hover:border-primary hover:text-primary"
                >
                  {r.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
