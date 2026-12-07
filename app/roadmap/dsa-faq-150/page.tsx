import Link from 'next/link';
import type { Metadata } from 'next';
import CategoryFaqAccordion, { type CategoryFaqSection } from '@/components/roadmap/CategoryFaqAccordion';
import { PUBLIC_ALL_ROLE_LINKS } from '@/lib/roadmap/publicRoleDirectory';
import { buildPageMetadata, buildFaqJsonLd } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import { ChevronLeftIcon, ArrowRightIcon } from '@/components/icons';

/**
 * Public, unauthenticated "DSA FAQ 150" reference — 150 frequently-asked
 * DSA / CS-fundamentals interview questions with concise answers, grouped by
 * topic. Fully static, hand-authored, zero Supabase/AI calls, same
 * acquisition pattern as the role pages and DSA 75 (registered in
 * lib/roadmap/publicRoleDirectory.ts).
 *
 * Content is grouped into 16 sections and rendered through
 * CategoryFaqAccordion (single-open by section) rather than RoadmapFaq's flat
 * list, since 150 items rendered flat would be a wall of text — see that
 * component's header comment.
 */
const SLUG = 'dsa-faq-150';

export const metadata: Metadata = buildPageMetadata({
  title: 'DSA FAQ 150: 150 DSA & CS Fundamentals Interview Questions | Careermaxxing',
  description:
    'A curated reference of 150 frequently-asked data structures, algorithms, and CS-fundamentals interview questions with concise answers, covering complexity, arrays, trees, graphs, dynamic programming, OOP, operating systems, databases, and networking. Free, no signup required.',
  path: `/roadmap/${SLUG}`,
});

const SECTIONS: CategoryFaqSection[] = [
  {
    id: 'complexity',
    title: 'Complexity & Big-O',
    items: [
      {
        q: 'What does Big-O notation describe?',
        a: "Big-O describes how an algorithm's running time or memory use grows as the input size grows, focusing on the worst case and dropping constants and lower-order terms.",
      },
      {
        q: 'What is the difference between O(n) and O(log n)?',
        a: 'O(n) time grows in direct proportion to input size, while O(log n) time grows much more slowly because the algorithm shrinks the problem at each step, like binary search halving the range.',
      },
      {
        q: 'What is the time complexity of accessing an array element by index?',
        a: 'O(1). Arrays store elements in contiguous memory, so the address of any index is computed directly.',
      },
      {
        q: 'What is the time complexity of searching an unsorted array?',
        a: 'O(n) in the worst case, since every element may need to be checked.',
      },
      {
        q: 'What is amortized time complexity?',
        a: 'The average time per operation over a sequence of operations, even if a single operation is occasionally expensive, as with dynamic array resizing during append.',
      },
      {
        q: 'What is the difference between time complexity and space complexity?',
        a: 'Time complexity measures how runtime scales with input size; space complexity measures how memory use scales with input size, including any extra structures the algorithm allocates.',
      },
      {
        q: 'Why do we usually care about worst-case complexity rather than best-case?',
        a: 'Worst-case complexity gives a reliable upper bound on how an algorithm will behave, which matters more for planning and guarantees than a best case that might rarely occur.',
      },
      {
        q: 'What is the time complexity of a nested loop over the same array?',
        a: 'O(n squared) in general, since the inner loop runs n times for each of the n iterations of the outer loop.',
      },
    ],
  },
  {
    id: 'arrays-strings',
    title: 'Arrays & Strings',
    items: [
      {
        q: 'What is the time complexity of inserting an element at the beginning of an array?',
        a: 'O(n), because every existing element has to shift over by one position.',
      },
      {
        q: 'How do you reverse a string in place?',
        a: 'Use two pointers starting at each end, swapping characters and moving inward until they meet.',
      },
      {
        q: 'What is a sliding window and when is it useful?',
        a: 'A technique that maintains a moving subrange of a sequence and expands or shrinks it as it scans, useful for problems about contiguous subarrays or substrings such as longest substring without repeats.',
      },
      {
        q: 'How do you detect if two strings are anagrams?',
        a: 'Sort both strings and compare, or count character frequencies with a hash map and check they match, in O(n log n) or O(n) respectively.',
      },
      {
        q: 'What is the two-pointer technique?',
        a: 'Using two indices that move through a sequence, often from opposite ends or at different speeds, to avoid nested loops in problems like pair-sum or palindrome checks.',
      },
      {
        q: 'How is a dynamic array (like a Python list or Java ArrayList) different from a fixed-size array?',
        a: "A dynamic array resizes itself by allocating a larger underlying array and copying elements over once it runs out of capacity, giving amortized O(1) append instead of a fixed size.",
      },
      {
        q: 'What is the difference between a shallow copy and a deep copy of an array?',
        a: 'A shallow copy duplicates the array structure but keeps references to the same nested objects, while a deep copy recursively duplicates the nested objects too.',
      },
      {
        q: 'How do you find the maximum subarray sum?',
        a: "Kadane's algorithm scans once, keeping a running sum that resets to zero whenever it goes negative, and tracks the best sum seen, all in O(n).",
      },
      {
        q: 'What is string immutability and why does it matter?',
        a: 'In languages like Java and Python, strings cannot be modified after creation. Every "modification" creates a new string, which affects performance in loops that build strings repeatedly.',
      },
      {
        q: 'How do you check if a string is a palindrome efficiently?',
        a: 'Compare characters from both ends moving inward with two pointers, stopping early on a mismatch, in O(n) time and O(1) extra space.',
      },
      {
        q: 'What is the difference between a substring and a subsequence?',
        a: 'A substring is a contiguous block of characters, while a subsequence keeps relative order but does not need to be contiguous.',
      },
      {
        q: 'How would you find all pairs in an array that sum to a target value?',
        a: 'Use a hash set to track seen values while scanning once, checking for each element whether target minus that element has already been seen, giving O(n) time.',
      },
      {
        q: 'What causes an off-by-one error in array indexing?',
        a: 'Miscounting the loop boundary, commonly using <= instead of < against a length, which reads or writes one past the valid range.',
      },
      {
        q: 'How do you rotate an array by k positions efficiently?',
        a: 'Reverse the whole array, then reverse the first k elements and the remaining n-k elements separately, which rotates it in O(n) time and O(1) extra space.',
      },
    ],
  },
  {
    id: 'linked-lists',
    title: 'Linked Lists',
    items: [
      {
        q: 'What is the difference between a singly and a doubly linked list?',
        a: 'A singly linked list stores a pointer to the next node only, while a doubly linked list also stores a pointer to the previous node, allowing traversal in both directions at the cost of extra memory.',
      },
      {
        q: 'How do you detect a cycle in a linked list?',
        a: "Floyd's tortoise-and-hare algorithm uses two pointers moving at different speeds; if they ever meet, a cycle exists, in O(n) time and O(1) space.",
      },
      {
        q: 'What is the time complexity of inserting a node at the head of a linked list?',
        a: "O(1), since it only requires updating a couple of pointers, unlike an array where the same operation is O(n).",
      },
      {
        q: 'How do you reverse a singly linked list?',
        a: "Walk through the list once, reversing each node's next pointer to point at the previous node, tracking the previous, current, and next nodes as you go.",
      },
      {
        q: 'What is a sentinel or dummy node used for?',
        a: 'A placeholder node before the real head that simplifies edge cases like inserting or deleting the first element, avoiding special-case code for an empty list.',
      },
      {
        q: 'How do you find the middle node of a linked list in one pass?',
        a: 'Use a slow and a fast pointer, moving the fast pointer two steps for every one step of the slow pointer; when the fast pointer reaches the end, the slow pointer is at the middle.',
      },
      {
        q: 'Why is random access slower on a linked list than an array?',
        a: 'A linked list has no contiguous memory layout, so reaching the nth node requires walking node by node from the head, giving O(n) access instead of an array\'s O(1).',
      },
      {
        q: 'How would you merge two sorted linked lists?',
        a: 'Walk both lists with two pointers, repeatedly attaching the smaller current node to the result and advancing that pointer, then attach whatever remains of the longer list.',
      },
    ],
  },
  {
    id: 'stacks-queues',
    title: 'Stacks & Queues',
    items: [
      {
        q: 'What is the core property of a stack?',
        a: 'Last in, first out (LIFO). The most recently added element is the first one removed.',
      },
      {
        q: 'What is the core property of a queue?',
        a: 'First in, first out (FIFO). The earliest added element is the first one removed.',
      },
      {
        q: 'How would you implement a queue using two stacks?',
        a: 'Push new elements onto an "in" stack; when dequeuing, if the "out" stack is empty, pop everything from "in" onto "out" and pop from there, giving amortized O(1) operations.',
      },
      {
        q: 'What is a common use case for a stack?',
        a: 'Matching parentheses or brackets, undo functionality, and tracking function calls during recursion (the call stack).',
      },
      {
        q: 'What is a monotonic stack and when is it used?',
        a: 'A stack kept in strictly increasing or decreasing order, used to solve problems like "next greater element" or daily temperatures in O(n) instead of a naive O(n squared).',
      },
      {
        q: 'What is the difference between a queue and a deque?',
        a: 'A queue only allows insertion at one end and removal at the other, while a deque (double-ended queue) allows insertion and removal at both ends.',
      },
      {
        q: 'How is a stack typically implemented in memory?',
        a: 'With a dynamic array or linked list, tracking a "top" pointer or index; push and pop both operate at that end in O(1).',
      },
      {
        q: 'What is a priority queue, and how does it differ from a normal queue?',
        a: 'A priority queue serves elements by priority rather than insertion order, usually backed by a heap, so the highest (or lowest) priority element is always removed first regardless of when it was added.',
      },
    ],
  },
  {
    id: 'recursion-backtracking',
    title: 'Recursion & Backtracking',
    items: [
      {
        q: 'What are the two essential parts of a correct recursive function?',
        a: 'A base case that stops the recursion, and a recursive case that reduces the problem and calls itself on the smaller version.',
      },
      {
        q: 'What is a stack overflow in the context of recursion?',
        a: "When recursive calls go too deep without reaching a base case, exhausting the call stack's memory and crashing the program.",
      },
      {
        q: 'What is the difference between backtracking and plain recursion?',
        a: 'Backtracking explores a solution space step by step and explicitly undoes ("backtracks") a choice when it leads to a dead end, while plain recursion just breaks a problem into subproblems without that undo step.',
      },
      {
        q: 'What is memoization and how does it help recursive algorithms?',
        a: 'Caching the results of expensive recursive calls keyed by their inputs, so repeated calls with the same arguments return instantly instead of recomputing, turning exponential recursion into polynomial time.',
      },
      {
        q: 'How does recursion relate to the call stack?',
        a: 'Each recursive call pushes a new frame onto the call stack holding its local variables and return address; frames pop off as calls return, unwinding back to the original call.',
      },
      {
        q: 'What is tail recursion?',
        a: 'A recursive call that is the very last operation in a function, which some languages or compilers can optimize into a loop to avoid growing the call stack.',
      },
      {
        q: 'How would you generate all subsets of a set using backtracking?',
        a: "At each element, recursively branch into two choices, include it or exclude it, and collect the current subset at the leaves of that recursion tree.",
      },
    ],
  },
  {
    id: 'sorting-searching',
    title: 'Sorting & Searching',
    items: [
      {
        q: 'What is the average time complexity of quicksort?',
        a: 'O(n log n) on average, though it degrades to O(n squared) in the worst case on already-sorted or adversarial input without good pivot selection.',
      },
      {
        q: 'What is the time complexity of merge sort, and why is it stable?',
        a: 'O(n log n) in all cases. It is stable because when merging two sorted halves, elements from the left half are taken first whenever values are equal, preserving their original relative order.',
      },
      {
        q: 'What is the difference between a stable and an unstable sort?',
        a: 'A stable sort preserves the relative order of elements that compare as equal; an unstable sort makes no such guarantee.',
      },
      {
        q: 'What is binary search and what does it require?',
        a: 'An O(log n) algorithm that repeatedly halves a search range by comparing the target to the middle element. It requires the data to be sorted.',
      },
      {
        q: 'What is the time complexity of binary search?',
        a: 'O(log n), since each comparison eliminates half of the remaining elements.',
      },
      {
        q: 'When would you choose insertion sort over quicksort?',
        a: "For small or nearly-sorted inputs, where insertion sort's low overhead and O(n) best case on nearly sorted data beat quicksort's higher constant factor.",
      },
      {
        q: 'What is the difference between comparison-based sorting and counting/radix sort?',
        a: 'Comparison-based sorts (like quicksort, merge sort) are bounded by O(n log n) because they compare elements pairwise; counting and radix sort avoid comparisons entirely and can reach O(n) for suitable data like bounded-range integers.',
      },
      {
        q: 'What is heap sort and what is its time complexity?',
        a: 'An in-place sort that builds a max-heap and repeatedly extracts the maximum element, running in O(n log n) time with O(1) extra space.',
      },
      {
        q: 'How does binary search adapt to finding the first or last occurrence of a value in a sorted array with duplicates?',
        a: 'Instead of stopping at the first match, keep narrowing the search range further in one direction after a match to find the boundary, still in O(log n).',
      },
      {
        q: 'What is the time complexity of building a hash-based frequency count for search purposes?',
        a: 'O(n) to build the map, then O(1) average-case lookup per query afterward.',
      },
    ],
  },
  {
    id: 'trees-bsts',
    title: 'Trees & BSTs',
    items: [
      {
        q: 'What is a binary search tree?',
        a: "A binary tree where every node's left subtree contains only smaller values and its right subtree contains only larger values, enabling O(log n) average search, insert, and delete when balanced.",
      },
      {
        q: 'What is the difference between preorder, inorder, and postorder traversal?',
        a: 'Preorder visits root then left then right; inorder visits left then root then right (which yields sorted order for a BST); postorder visits left then right then root.',
      },
      {
        q: 'What is the difference between depth-first and breadth-first tree traversal?',
        a: 'Depth-first goes as deep as possible down one branch before backtracking (using a stack or recursion); breadth-first visits level by level (using a queue).',
      },
      {
        q: 'How do you check if a binary tree is balanced?',
        a: "Recursively compute each subtree's height, and at every node confirm the height difference between left and right subtrees is at most 1, failing fast if any subtree is already unbalanced.",
      },
      {
        q: 'What is the worst-case time complexity of search in an unbalanced BST?',
        a: 'O(n), because a degenerate BST can devolve into a linked list, for example when values are inserted in sorted order.',
      },
      {
        q: 'What is a self-balancing binary search tree?',
        a: 'A BST that automatically maintains a bounded height through rotations after insertions and deletions, such as an AVL tree or a red-black tree, keeping operations at O(log n).',
      },
      {
        q: 'How do you find the lowest common ancestor of two nodes in a BST?',
        a: 'Starting at the root, move left if both target values are smaller than the current node, right if both are larger, and stop at the first node where the values split, since that node is the LCA.',
      },
      {
        q: 'What is a trie used for?',
        a: 'Storing and searching strings efficiently by sharing common prefixes across branches, which makes prefix search, autocomplete, and dictionary lookups fast.',
      },
      {
        q: 'What is the height of a balanced binary tree with n nodes?',
        a: 'O(log n), since each level roughly doubles the number of nodes it can hold.',
      },
      {
        q: 'How do you serialize and deserialize a binary tree?',
        a: 'Traverse the tree (commonly preorder), recording each node\'s value and using a sentinel marker for null children, then rebuild the tree by reading that same sequence back recursively.',
      },
      {
        q: 'What is a complete binary tree?',
        a: 'A binary tree where every level is fully filled except possibly the last, which is filled from left to right, a property heaps rely on.',
      },
      {
        q: 'What distinguishes a binary tree from a general tree?',
        a: 'A binary tree restricts every node to at most two children (left and right); a general tree allows any number of children per node.',
      },
    ],
  },
  {
    id: 'heaps',
    title: 'Heaps & Priority Queues',
    items: [
      {
        q: 'What is a heap?',
        a: 'A complete binary tree stored in an array where every parent satisfies the heap property relative to its children, either always greater (max-heap) or always smaller (min-heap).',
      },
      {
        q: 'What is the time complexity of inserting into a heap?',
        a: "O(log n), since the new element bubbles up to its correct position through at most the tree's height.",
      },
      {
        q: 'What is the time complexity of extracting the minimum (or maximum) from a heap?',
        a: 'O(log n): the root is removed, the last element takes its place, and it sifts down to restore the heap property.',
      },
      {
        q: 'How is a binary heap typically stored?',
        a: 'In a plain array, where a node at index i has children at indices 2i+1 and 2i+2, avoiding the overhead of explicit pointers.',
      },
      {
        q: 'When would you use a heap instead of sorting the whole array?',
        a: 'When you only need the k smallest or largest elements repeatedly, a heap gives O(n log k) instead of paying O(n log n) to fully sort everything.',
      },
      {
        q: 'What is the time complexity of building a heap from an unsorted array?',
        a: 'O(n), which is faster than it looks because most nodes near the bottom need very little sifting.',
      },
    ],
  },
  {
    id: 'hashing',
    title: 'Hashing',
    items: [
      {
        q: 'How does a hash map achieve average O(1) lookup?',
        a: 'A hash function converts a key into an array index, so lookup, insert, and delete jump straight to (roughly) the right bucket instead of scanning.',
      },
      {
        q: 'What is a hash collision and how is it handled?',
        a: 'Two different keys mapping to the same bucket. Common fixes are chaining (storing a list of entries per bucket) or open addressing (probing for the next free slot).',
      },
      {
        q: 'Why is the worst-case time complexity of a hash map operation O(n)?',
        a: 'If many keys collide into the same bucket, that bucket degenerates into a list that must be scanned linearly, though a good hash function makes this rare in practice.',
      },
      {
        q: 'What makes a good hash function?',
        a: 'It distributes keys uniformly across buckets, is fast to compute, and produces very different outputs for similar inputs to minimize clustering.',
      },
      {
        q: 'What is the difference between a HashMap and a HashSet?',
        a: 'A HashMap stores key-value pairs; a HashSet stores unique keys only, effectively a HashMap where the values are ignored.',
      },
      {
        q: 'Why do hash maps typically resize (rehash) as they grow?',
        a: 'To keep the load factor (entries per bucket) low, which keeps collisions rare and lookups close to O(1); resizing reallocates a larger bucket array and reinserts every entry.',
      },
      {
        q: 'How would you use a hash map to find the first non-repeating character in a string?',
        a: 'Count character frequencies in one pass with a hash map, then scan the string again in order and return the first character whose count is 1.',
      },
    ],
  },
  {
    id: 'graphs',
    title: 'Graphs',
    items: [
      {
        q: 'What is the difference between a directed and an undirected graph?',
        a: 'In a directed graph, edges have a direction (A to B does not imply B to A); in an undirected graph, an edge connects both nodes symmetrically.',
      },
      {
        q: 'What is the difference between an adjacency list and an adjacency matrix?',
        a: "An adjacency list stores each node's neighbors in a list, using O(V+E) space and fast iteration over neighbors; an adjacency matrix uses a V by V grid, giving O(1) edge lookup but O(V squared) space.",
      },
      {
        q: 'What is the difference between BFS and DFS on a graph?',
        a: 'BFS explores level by level using a queue and finds the shortest path in an unweighted graph; DFS explores as deep as possible down one path using a stack or recursion before backtracking.',
      },
      {
        q: 'What is the time complexity of BFS and DFS?',
        a: 'Both run in O(V+E), visiting every vertex and edge once.',
      },
      {
        q: 'How do you detect a cycle in a directed graph?',
        a: 'Run DFS while tracking nodes currently on the recursion stack; if a DFS edge points to a node still on that stack, a cycle exists.',
      },
      {
        q: 'What is topological sorting and when does it apply?',
        a: "An ordering of a directed acyclic graph's nodes so that every edge points from an earlier node to a later one, used for scheduling tasks with dependencies.",
      },
      {
        q: 'What algorithm finds the shortest path in a weighted graph with non-negative edges?',
        a: "Dijkstra's algorithm, which greedily expands the closest unvisited node using a priority queue, in roughly O((V+E) log V).",
      },
      {
        q: 'When would you use Bellman-Ford instead of Dijkstra?',
        a: "When the graph can have negative edge weights, since Bellman-Ford correctly handles them (and can detect negative cycles), at the cost of a slower O(V times E) runtime.",
      },
      {
        q: 'What is a minimum spanning tree?',
        a: "A subset of a weighted, connected, undirected graph's edges that connects all vertices with the minimum total edge weight and no cycles.",
      },
      {
        q: "What is the difference between Kruskal's and Prim's algorithm for minimum spanning trees?",
        a: "Kruskal's sorts all edges and greedily adds the smallest one that does not form a cycle, using a union-find structure; Prim's grows a single tree outward, always adding the cheapest edge connecting the tree to a new vertex.",
      },
      {
        q: 'What is a connected component?',
        a: 'A maximal set of vertices in an undirected graph that are all reachable from one another, found by running BFS or DFS from each unvisited node.',
      },
      {
        q: 'How would you detect a cycle in an undirected graph?',
        a: 'Run DFS or BFS, and if you reach an already-visited vertex that is not the immediate parent of the current vertex, a cycle exists; union-find flags a cycle when an edge connects two vertices already in the same set.',
      },
    ],
  },
  {
    id: 'dynamic-programming',
    title: 'Dynamic Programming',
    items: [
      {
        q: 'What is dynamic programming?',
        a: 'A technique for solving problems by breaking them into overlapping subproblems, solving each subproblem once, and reusing the stored result instead of recomputing it.',
      },
      {
        q: 'What are the two main approaches to implementing dynamic programming?',
        a: 'Top-down with memoization (recursion plus a cache) and bottom-up with tabulation (iteratively filling a table from the smallest subproblems up).',
      },
      {
        q: 'What two properties must a problem have to be solved with dynamic programming?',
        a: 'Optimal substructure (an optimal solution can be built from optimal solutions to subproblems) and overlapping subproblems (the same subproblems recur many times).',
      },
      {
        q: 'How does dynamic programming differ from plain divide and conquer?',
        a: 'Divide and conquer splits a problem into independent subproblems solved separately (like merge sort); dynamic programming targets subproblems that overlap and reuses cached results to avoid redundant work.',
      },
      {
        q: 'What is the classic example of overlapping subproblems?',
        a: 'Computing Fibonacci numbers naively with recursion, where fib(n-2) gets recomputed many times across different branches unless the result is cached.',
      },
      {
        q: 'How would you solve the coin change (minimum coins) problem with DP?',
        a: 'Build a table where entry i holds the minimum coins needed to make amount i, computed from the best of (1 plus table[i minus coin]) over every coin denomination, working up from 0.',
      },
      {
        q: 'What is the 0/1 knapsack problem?',
        a: 'Given items with weights and values and a weight capacity, choose a subset (each item used at most once) that maximizes total value without exceeding capacity, typically solved with a 2D DP table over items and capacity.',
      },
      {
        q: 'How do you find the longest common subsequence of two strings with DP?',
        a: 'Build a 2D table where entry (i, j) holds the LCS length of the first i and j characters of each string, extending by 1 on a character match or taking the best of skipping a character from either string otherwise.',
      },
      {
        q: 'What space optimization is commonly used in DP problems that use a 2D table?',
        a: 'If a row only depends on the previous row, keep just two rows (or one, updated carefully) instead of the full table, cutting space from O(n times m) to O(m) or O(1).',
      },
      {
        q: 'What is the difference between the longest increasing subsequence problem and the longest common subsequence problem?',
        a: 'LIS finds the longest subsequence of one array that is strictly increasing; LCS finds the longest subsequence shared between two different sequences, regardless of order.',
      },
    ],
  },
  {
    id: 'bit-manipulation',
    title: 'Bit Manipulation',
    items: [
      {
        q: 'How do you check if a number is even or odd using bitwise operations?',
        a: 'Check the least significant bit with n & 1; if it is 0 the number is even, if it is 1 the number is odd.',
      },
      {
        q: 'How do you check if a number is a power of two?',
        a: 'A power of two has exactly one set bit, so n > 0 and (n & (n - 1)) == 0 is true only for powers of two.',
      },
      {
        q: 'What does the XOR operator do, and why is it useful for finding a single non-duplicate in an array of pairs?',
        a: 'XOR returns 1 only where bits differ; XOR-ing every number together cancels out all pairs (since x XOR x is 0), leaving only the one number without a pair.',
      },
      {
        q: 'What is the effect of a left shift and a right shift?',
        a: 'A left shift moves bits toward the higher end, equivalent to multiplying by 2 per shift; a right shift moves bits toward the lower end, equivalent to integer division by 2 per shift.',
      },
      {
        q: 'How would you count the number of set bits (1s) in an integer?',
        a: 'Repeatedly clear the lowest set bit with n & (n - 1) and count how many times this can be done before n becomes 0, which takes time proportional to the number of set bits.',
      },
      {
        q: "What is two's complement and why do computers use it to represent negative numbers?",
        a: 'A binary representation where negating a number is done by inverting all bits and adding 1; it lets addition and subtraction use the same hardware circuit for both positive and negative numbers.',
      },
    ],
  },
  {
    id: 'oop',
    title: 'Object-Oriented Programming',
    items: [
      {
        q: 'What are the four pillars of object-oriented programming?',
        a: 'Encapsulation, abstraction, inheritance, and polymorphism.',
      },
      {
        q: 'What is encapsulation?',
        a: 'Bundling data and the methods that operate on it inside a class, while restricting direct access to internal state from outside code.',
      },
      {
        q: 'What is the difference between abstraction and encapsulation?',
        a: 'Abstraction hides complexity by exposing only the essential behavior through an interface; encapsulation hides the internal data and implementation details behind that interface.',
      },
      {
        q: 'What is inheritance?',
        a: 'A mechanism where a class (subclass) acquires the properties and behavior of another class (superclass), enabling code reuse and a hierarchical relationship between types.',
      },
      {
        q: 'What is polymorphism, and what is the difference between compile-time and runtime polymorphism?',
        a: 'Polymorphism lets the same interface behave differently depending on the object. Compile-time polymorphism is method overloading, resolved at compile time; runtime polymorphism is method overriding, resolved via the actual object type at runtime.',
      },
      {
        q: 'What is the difference between an abstract class and an interface?',
        a: 'An abstract class can hold shared state and partially implemented methods and supports single inheritance; an interface (in most languages) defines only a contract of method signatures, and a class can implement multiple interfaces.',
      },
      {
        q: 'What is method overriding versus method overloading?',
        a: 'Overriding redefines a superclass method in a subclass with the same signature to change its behavior; overloading defines multiple methods in the same class with the same name but different parameters.',
      },
      {
        q: 'What is composition, and why is "favor composition over inheritance" common advice?',
        a: 'Composition builds objects out of other objects rather than through class hierarchies. It is favored because deep inheritance chains get rigid and fragile, while composition keeps relationships flexible and easier to change.',
      },
      {
        q: 'What is a constructor and what is its purpose?',
        a: "A special method called when an object is created, used to initialize the object's state, often setting required fields or validating input.",
      },
      {
        q: 'What does "programming to an interface, not an implementation" mean?',
        a: "Writing code that depends on an abstract type's contract rather than a specific concrete class, so implementations can be swapped without changing the code that uses them.",
      },
    ],
  },
  {
    id: 'operating-systems',
    title: 'Operating Systems',
    items: [
      {
        q: 'What is the difference between a process and a thread?',
        a: "A process is an independent program instance with its own memory space; a thread is a unit of execution within a process that shares that process's memory with other threads in it.",
      },
      {
        q: 'What is a deadlock?',
        a: 'A situation where two or more processes or threads are each waiting on a resource the other holds, so none of them can proceed.',
      },
      {
        q: 'What are the four necessary conditions for deadlock?',
        a: 'Mutual exclusion, hold and wait, no preemption, and circular wait; all four must hold simultaneously for a deadlock to occur.',
      },
      {
        q: 'What is the difference between multitasking and multithreading?',
        a: "Multitasking runs multiple processes concurrently on a system; multithreading runs multiple threads concurrently within a single process, sharing its memory.",
      },
      {
        q: 'What is a context switch?',
        a: 'The operating system saving the state of a currently running process or thread and loading the state of another, allowing the CPU to switch between them.',
      },
      {
        q: 'What is virtual memory?',
        a: 'An abstraction that gives each process the illusion of a large, contiguous private address space, backed by physical memory and disk, managed by the OS through paging.',
      },
      {
        q: 'What is paging?',
        a: "Dividing memory into fixed-size blocks (pages) so a process's memory can be scattered across non-contiguous physical frames while still appearing contiguous to the process.",
      },
      {
        q: 'What is a race condition?',
        a: 'A bug where the outcome of concurrent operations depends on the unpredictable timing or order of execution, typically arising from unsynchronized access to shared data.',
      },
      {
        q: 'What is a mutex and how does it prevent race conditions?',
        a: 'A mutual-exclusion lock that only one thread can hold at a time, used to guard a critical section so only one thread modifies shared state at once.',
      },
      {
        q: 'What is the difference between a mutex and a semaphore?',
        a: 'A mutex allows only one thread to access a resource and is typically owned and released by the same thread; a semaphore maintains a count and can allow a fixed number of threads to access a resource, and can be signaled by a different thread than the one that waited.',
      },
      {
        q: 'What is thrashing?',
        a: 'A state where a system spends more time swapping pages in and out of memory than doing actual work, usually caused by too many processes competing for too little physical memory.',
      },
      {
        q: "What is the difference between a process's stack and heap memory?",
        a: 'The stack holds function call frames, local variables, and return addresses with automatic, fast allocation and deallocation; the heap holds dynamically allocated memory that persists until explicitly freed (or garbage collected) and is slower to manage.',
      },
    ],
  },
  {
    id: 'databases',
    title: 'Databases & SQL',
    items: [
      {
        q: 'What does ACID stand for in database transactions?',
        a: 'Atomicity, consistency, isolation, and durability, the guarantees that keep transactions reliable even under failures or concurrent access.',
      },
      {
        q: 'What is the difference between INNER JOIN and LEFT JOIN?',
        a: 'INNER JOIN returns only rows with matches in both tables; LEFT JOIN returns all rows from the left table plus matching rows from the right table, with nulls where there is no match.',
      },
      {
        q: 'What is database normalization and why is it used?',
        a: 'Organizing tables to reduce data redundancy and avoid update anomalies, typically by splitting data into related tables following normal forms (1NF, 2NF, 3NF).',
      },
      {
        q: 'What is a primary key versus a foreign key?',
        a: 'A primary key uniquely identifies each row in its own table; a foreign key is a column referencing a primary key in another table, enforcing a relationship between them.',
      },
      {
        q: 'What is an index, and what is its trade-off?',
        a: 'A separate data structure (commonly a B-tree) that speeds up lookups on a column, at the cost of extra storage and slower writes since every insert or update also has to update the index.',
      },
      {
        q: 'What is the difference between SQL and NoSQL databases?',
        a: 'SQL databases are relational, with fixed schemas and strong consistency, suited to structured data and complex joins; NoSQL databases are typically schema-flexible and built for horizontal scale or specific access patterns like documents, key-value, or graphs.',
      },
      {
        q: 'What is a transaction?',
        a: 'A sequence of database operations treated as a single unit: either every operation succeeds and is committed, or if any fails, all of them are rolled back.',
      },
      {
        q: 'What is the N+1 query problem?',
        a: "Fetching a list of N items with one query, then running a separate query for each item's related data, resulting in N+1 total queries instead of one efficient join or batched query.",
      },
      {
        q: 'What is the difference between GROUP BY and HAVING in SQL?',
        a: 'GROUP BY groups rows sharing a column value so aggregate functions can be applied to each group; HAVING filters those groups after aggregation, unlike WHERE which filters rows before grouping.',
      },
      {
        q: 'What is database isolation level, and what problem does a lower level risk?',
        a: "How strictly transactions are kept from seeing each other's uncommitted changes. Lower isolation levels risk anomalies like dirty reads (seeing uncommitted data) or non-repeatable reads (a value changing between two reads in the same transaction).",
      },
    ],
  },
  {
    id: 'networking',
    title: 'Networking',
    items: [
      {
        q: 'What is the difference between TCP and UDP?',
        a: 'TCP is connection-oriented and guarantees ordered, reliable delivery with retransmission; UDP is connectionless, faster, and does not guarantee delivery or order, which suits use cases like video streaming or DNS.',
      },
      {
        q: 'What happens during a TCP three-way handshake?',
        a: 'The client sends SYN, the server responds with SYN-ACK, and the client replies with ACK, establishing a reliable connection before any data is sent.',
      },
      {
        q: 'What is the difference between HTTP and HTTPS?',
        a: "HTTPS is HTTP layered over TLS/SSL encryption, so data in transit is encrypted and the server's identity is verified via a certificate; plain HTTP sends data unencrypted.",
      },
      {
        q: 'What does DNS do?',
        a: 'Translates human-readable domain names into IP addresses so browsers and other clients know which server to connect to.',
      },
      {
        q: 'What is the difference between a 4xx and a 5xx HTTP status code?',
        a: 'A 4xx code means the client made a bad request (like 404 Not Found or 401 Unauthorized); a 5xx code means the server failed while handling an otherwise valid request (like 500 Internal Server Error).',
      },
      {
        q: 'What is the purpose of a load balancer?',
        a: 'Distributing incoming traffic across multiple servers so no single server is overwhelmed, improving reliability and letting a system scale horizontally.',
      },
      {
        q: 'What is the difference between a stateless and a stateful protocol?',
        a: 'A stateless protocol like HTTP treats each request independently with no memory of prior requests; a stateful protocol maintains context across a sequence of interactions, such as an open TCP connection.',
      },
      {
        q: 'What is a REST API?',
        a: 'An architectural style for web APIs built around resources identified by URLs, manipulated through standard HTTP methods (GET, POST, PUT, DELETE), and typically stateless.',
      },
      {
        q: 'What is CORS and why does it exist?',
        a: "Cross-Origin Resource Sharing is a browser security mechanism that blocks a web page from making requests to a different origin unless that origin's server explicitly allows it via response headers.",
      },
      {
        q: 'What is the OSI model, at a high level?',
        a: 'A conceptual 7-layer model (physical, data link, network, transport, session, presentation, application) describing how network communication is broken into layers, each handling a distinct responsibility.',
      },
    ],
  },
];

const TOTAL_QUESTIONS = SECTIONS.reduce((sum, s) => sum + s.items.length, 0);

export default function DsaFaq150Page() {
  const otherRoles = PUBLIC_ALL_ROLE_LINKS.filter((r) => r.slug !== SLUG);

  return (
    <>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-8">
        <Link href="/roadmap" className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy">
          <ChevronLeftIcon className="h-4 w-4" />
          All roadmaps
        </Link>

        <h1 className="mt-3 text-3xl font-semibold text-navy sm:text-4xl">DSA FAQ {TOTAL_QUESTIONS}</h1>
        <p className="mt-4 max-w-2xl text-slate">
          {TOTAL_QUESTIONS} frequently-asked data structures, algorithms, and CS-fundamentals interview
          questions with concise answers, grouped by topic: complexity, arrays and strings, linked lists,
          stacks and queues, trees, graphs, dynamic programming, object-oriented programming, operating
          systems, databases, and networking. Free to read, no signup required.
        </p>

        <div className="panel mt-6 p-4 text-sm leading-relaxed text-slate">
          <span className="font-medium text-ink">How to use this: </span>
          each section starts collapsed, so tap a topic to open it. Use the answers as a quick refresher for concepts you already understand. They don’t replace solving problems. If a topic feels shaky, go practice it instead of memorizing the answer here.
        </div>

        <CategoryFaqAccordion sections={SECTIONS} />
        <JsonLd data={buildFaqJsonLd(SECTIONS.flatMap((s) => s.items))} />

        {/* Bridge CTA into the paid Interview Ready product. */}
        <div className="panel mt-12 overflow-hidden p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-navy sm:text-2xl">
            Want a plan built around your actual gaps?
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate">
            This reference covers the concepts. <strong className="text-ink">Interview Ready</strong> turns
            practice into a personalized 30-day plan built around your resume and a specific target role,
            with real questions in the right order and a guided Build-a-Project track alongside it. Start
            free.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90"
            >
              Build my free plan
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/roadmap/dsa-75" className="text-sm font-medium text-primary hover:underline">
              DSA 75 practice problems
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
