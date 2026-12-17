export interface RoadmapStepDef {
  id: string;
  title: string;
  summary: string;
  topics: string[];
}

export interface RoadmapDef {
  key: string;
  title: string;
  category: string;
  summary: string;
  steps: RoadmapStepDef[];
}

export const BUILTIN_ROADMAPS: RoadmapDef[] = [
  {
    key: 'fullstack-web',
    title: 'Full-Stack Web Engineering',
    category: 'Web & Cloud',
    summary: 'Master browser fundamentals, TypeScript, React, REST APIs, and relational PostgreSQL architecture.',
    steps: [
      {
        id: 'fw-1',
        title: 'Semantic HTML & Modern CSS Layout',
        summary: 'Document structure, accessibility landmarks, Flexbox, CSS Grid, and responsive typography.',
        topics: ['Semantic Tags', 'Flexbox & Grid', 'WCAG Contrast', 'Responsive Design'],
      },
      {
        id: 'fw-2',
        title: 'TypeScript & Asynchronous JavaScript',
        summary: 'Closures, promises, async/await, Fetch API, and strict TypeScript interfaces.',
        topics: ['ES Modules', 'Async/Await', 'Type Narrowing', 'DOM Events'],
      },
      {
        id: 'fw-3',
        title: 'Component Architecture with React',
        summary: 'Component composition, state management, custom hooks, and predictable form validation.',
        topics: ['Hooks', 'Controlled Forms', 'State Lifting', 'Routing'],
      },
      {
        id: 'fw-4',
        title: 'Node.js APIs & Authentication',
        summary: 'Express routing, input validation, password hashing, token verification, and error boundaries.',
        topics: ['REST Design', 'Auth Middleware', 'Rate Limiting', 'Status Codes'],
      },
      {
        id: 'fw-5',
        title: 'PostgreSQL & Schema Migrations',
        summary: 'Normalized tables, foreign keys, indexing, parameterized queries, and Drizzle migrations.',
        topics: ['Joins', 'Foreign Keys', 'Transactions', 'Drizzle ORM'],
      },
    ],
  },
  {
    key: 'ai-ml',
    title: 'AI & Machine Learning Foundations',
    category: 'AI & Data',
    summary: 'Build strong Python, linear algebra, data preprocessing, and applied ML/LLM engineering skills.',
    steps: [
      {
        id: 'ai-1',
        title: 'Python & Scientific Computing',
        summary: 'Clean Python functions, virtual environments, NumPy arrays, and Pandas dataframes.',
        topics: ['Data Structures', 'NumPy', 'Pandas', 'CSV/JSON Pipelines'],
      },
      {
        id: 'ai-2',
        title: 'Math for Machine Learning',
        summary: 'Vectors, matrices, derivatives, probability distributions, and evaluation metrics.',
        topics: ['Linear Algebra', 'Probability', 'Gradients', 'Precision/Recall'],
      },
      {
        id: 'ai-3',
        title: 'Supervised & Unsupervised Learning',
        summary: 'Train/validation splits, regression, classification trees, clustering, and overfitting control.',
        topics: ['Regression', 'Classification', 'Cross-Validation', 'Feature Scaling'],
      },
      {
        id: 'ai-4',
        title: 'Applied LLM & Gemini Integrations',
        summary: 'Structured JSON outputs, system instructions, tool calling, and server-side API safety.',
        topics: ['Prompt Design', 'Structured Output', 'Function Calling', 'Evaluation'],
      },
    ],
  },
  {
    key: 'dsa-interviews',
    title: 'DSA & Technical Interview Prep',
    category: 'Algorithms',
    summary: 'Systematic problem-solving progression from arrays and hash maps to graphs and dynamic programming.',
    steps: [
      {
        id: 'dsa-1',
        title: 'Complexity Analysis & Arrays / Strings',
        summary: 'Big-O time/space tradeoffs, two pointers, sliding window, and prefix sums.',
        topics: ['Big-O', 'Two Pointers', 'Sliding Window', 'Prefix Sum'],
      },
      {
        id: 'dsa-2',
        title: 'Hash Maps, Stacks & Queues',
        summary: 'Frequency counting, monotonic stacks, parenthesis validation, and BFS queues.',
        topics: ['Hash Tables', 'Monotonic Stack', 'Ring Buffer', 'Sets'],
      },
      {
        id: 'dsa-3',
        title: 'Trees, Recursion & Binary Search',
        summary: 'DFS traversals, binary search on answer space, BST invariants, and recursion trees.',
        topics: ['Binary Search', 'DFS/BFS', 'BST', 'Backtracking'],
      },
      {
        id: 'dsa-4',
        title: 'Graphs & Dynamic Programming',
        summary: 'Topological sort, shortest paths, memoization, and bottom-up state transitions.',
        topics: ['Adjacency List', 'Dijkstra', '1D/2D DP', 'Memoization'],
      },
    ],
  },
  {
    key: 'python-backend',
    title: 'Backend & Cloud Systems',
    category: 'Systems',
    summary: 'Design resilient APIs, relational data models, caching strategies, and cloud deployments.',
    steps: [
      {
        id: 'be-1',
        title: 'HTTP, REST & API Contracts',
        summary: 'Idempotency, pagination, filtering, status codes, and OpenAPI schema design.',
        topics: ['HTTP Semantics', 'Pagination', 'Validation', 'CORS'],
      },
      {
        id: 'be-2',
        title: 'Relational Modeling & Query Tuning',
        summary: 'B-tree indexes, EXPLAIN plans, N+1 elimination, and connection pooling.',
        topics: ['Indexing', 'Connection Pools', 'Normalization', 'Constraints'],
      },
      {
        id: 'be-3',
        title: 'Security, Secrets & Observability',
        summary: 'Least-privilege access, structured logs, health checks, and secret isolation.',
        topics: ['AuthZ', 'Password Hashing', 'Structured Logging', 'Env Isolation'],
      },
    ],
  },
];

export interface CodingProblemDef {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  statement: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string[];
  functionName: string;
  starterCode: string;
  tests: Array<{ args: unknown[]; expected: unknown }>;
  hint: string;
}

export const CODING_PROBLEMS: CodingProblemDef[] = [
  {
    id: 'two-sum',
    title: 'Two Sum Indices',
    difficulty: 'Easy',
    topic: 'Arrays & Hash Maps',
    statement:
      'Given an array of integers nums and an integer target, return the two indices [i, j] (with i < j) such that nums[i] + nums[j] === target. Assume exactly one valid pair exists.',
    examples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]' },
      { input: 'nums = [3, 2, 4], target = 6', output: '[1, 2]' },
    ],
    constraints: ['2 <= nums.length <= 10^4', 'One valid answer exists'],
    functionName: 'twoSum',
    starterCode: `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const needed = target - nums[i];\n    if (seen.has(needed)) {\n      return [seen.get(needed), i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
    ],
    hint: 'Store each visited value and its index in a Map for O(1) complement lookups.',
  },
  {
    id: 'valid-parentheses',
    title: 'Balanced Brackets',
    difficulty: 'Easy',
    topic: 'Stacks',
    statement:
      'Given a string s containing only the characters "(", ")", "{", "}", "[", and "]", determine if the input string has valid balanced brackets.',
    examples: [
      { input: 's = "()[]{}"', output: 'true' },
      { input: 's = "(]"', output: 'false' },
    ],
    constraints: ['1 <= s.length <= 10^4'],
    functionName: 'isValidBrackets',
    starterCode: `function isValidBrackets(s) {\n  const pairs = { ')': '(', '}': '{', ']': '[' };\n  const stack = [];\n  for (const ch of s) {\n    if (ch === '(' || ch === '{' || ch === '[') {\n      stack.push(ch);\n    } else if (stack.pop() !== pairs[ch]) {\n      return false;\n    }\n  }\n  return stack.length === 0;\n}`,
    tests: [
      { args: ['()[]{}'], expected: true },
      { args: ['(]'], expected: false },
      { args: ['({[]})'], expected: true },
      { args: ['(('], expected: false },
    ],
    hint: 'Push opening brackets onto a stack and verify every closing bracket matches the top of the stack.',
  },
  {
    id: 'max-subarray',
    title: 'Maximum Subarray Sum',
    difficulty: 'Medium',
    topic: 'Dynamic Programming',
    statement:
      'Given an integer array nums, find the contiguous subarray (containing at least one number) which has the largest sum and return its sum.',
    examples: [
      {
        input: 'nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]',
        output: '6',
        explanation: 'Subarray [4, -1, 2, 1] has the largest sum 6.',
      },
    ],
    constraints: ['1 <= nums.length <= 10^5'],
    functionName: 'maxSubArray',
    starterCode: `function maxSubArray(nums) {\n  let current = nums[0];\n  let best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    current = Math.max(nums[i], current + nums[i]);\n    best = Math.max(best, current);\n  }\n  return best;\n}`,
    tests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
    ],
    hint: "Use Kadane's algorithm: at each index, either extend the previous subarray or start fresh at nums[i].",
  },
  {
    id: 'binary-search',
    title: 'Binary Search Target',
    difficulty: 'Easy',
    topic: 'Binary Search',
    statement:
      'Given a sorted array of distinct integers nums in ascending order and a target value, return the index of target if found, or -1 otherwise.',
    examples: [
      { input: 'nums = [-1, 0, 3, 5, 9, 12], target = 9', output: '4' },
      { input: 'nums = [-1, 0, 3, 5, 9, 12], target = 2', output: '-1' },
    ],
    constraints: ['1 <= nums.length <= 10^4', 'O(log n) runtime'],
    functionName: 'binarySearch',
    starterCode: `function binarySearch(nums, target) {\n  let left = 0;\n  let right = nums.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}`,
    tests: [
      { args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
      { args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
      { args: [[5], 5], expected: 0 },
    ],
    hint: 'Maintain inclusive left/right bounds and halve the search interval on every comparison.',
  },
  {
    id: 'longest-unique-substring',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'Medium',
    topic: 'Sliding Window',
    statement:
      'Given a string s, find the length of the longest substring without repeating characters.',
    examples: [
      { input: 's = "abcabcbb"', output: '3', explanation: '"abc" has length 3.' },
      { input: 's = "bbbbb"', output: '1' },
    ],
    constraints: ['0 <= s.length <= 5 * 10^4'],
    functionName: 'lengthOfLongestSubstring',
    starterCode: `function lengthOfLongestSubstring(s) {\n  const lastSeen = new Map();\n  let left = 0;\n  let best = 0;\n  for (let right = 0; right < s.length; right++) {\n    const ch = s[right];\n    if (lastSeen.has(ch) && lastSeen.get(ch) >= left) {\n      left = lastSeen.get(ch) + 1;\n    }\n    lastSeen.set(ch, right);\n    best = Math.max(best, right - left + 1);\n  }\n  return best;\n}`,
    tests: [
      { args: ['abcabcbb'], expected: 3 },
      { args: ['bbbbb'], expected: 1 },
      { args: ['pwwkew'], expected: 3 },
      { args: [''], expected: 0 },
    ],
    hint: 'Slide the left boundary past the previous occurrence whenever a duplicate enters the window.',
  },
  {
    id: 'merge-intervals',
    title: 'Merge Overlapping Intervals',
    difficulty: 'Medium',
    topic: 'Sorting & Intervals',
    statement:
      'Given an array of intervals where intervals[i] = [start, end], merge all overlapping intervals and return the sorted non-overlapping intervals.',
    examples: [
      { input: 'intervals = [[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' },
    ],
    constraints: ['1 <= intervals.length <= 10^4'],
    functionName: 'mergeIntervals',
    starterCode: `function mergeIntervals(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const merged = [[...sorted[0]]];\n  for (let i = 1; i < sorted.length; i++) {\n    const prev = merged[merged.length - 1];\n    const curr = sorted[i];\n    if (curr[0] <= prev[1]) {\n      prev[1] = Math.max(prev[1], curr[1]);\n    } else {\n      merged.push([...curr]);\n    }\n  }\n  return merged;\n}`,
    tests: [
      { args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
    ],
    hint: 'Sort intervals by start time first so overlapping intervals are always adjacent.',
  },
];

export interface AptitudeQuestion {
  id: string;
  category: 'Quantitative' | 'Logical' | 'Verbal';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const APTITUDE_QUESTIONS: AptitudeQuestion[] = [
  {
    id: 'q1',
    category: 'Quantitative',
    question: 'A student completes 60% of a 25-module course. How many modules remain?',
    options: ['8 modules', '10 modules', '12 modules', '15 modules'],
    correctIndex: 1,
    explanation: '60% of 25 is 15 completed modules, leaving 25 - 15 = 10 modules.',
  },
  {
    id: 'q2',
    category: 'Quantitative',
    question: 'An API server handles 450 requests in 3 minutes. At the same rate, how many requests does it handle in 10 minutes?',
    options: ['1,200', '1,350', '1,500', '1,800'],
    correctIndex: 2,
    explanation: '450 / 3 = 150 requests per minute. 150 * 10 = 1,500 requests.',
  },
  {
    id: 'q3',
    category: 'Quantitative',
    question: 'If a project budget of $1,200 is reduced by 15% and then increased by 10%, what is the final amount?',
    options: ['$1,122', '$1,140', '$1,188', '$1,260'],
    correctIndex: 0,
    explanation: '$1,200 * 0.85 = $1,020. Increasing by 10% gives $1,020 * 1.10 = $1,122.',
  },
  {
    id: 'l1',
    category: 'Logical',
    question: 'Find the next number in the sequence: 3, 7, 15, 31, 63, ?',
    options: ['95', '111', '127', '129'],
    correctIndex: 2,
    explanation: 'Each term equals (previous * 2) + 1: 63 * 2 + 1 = 127.',
  },
  {
    id: 'l2',
    category: 'Logical',
    question: 'All database indexes speed up read queries. Some indexes slow down writes. Which statement MUST be true?',
    options: [
      'All indexes slow down writes',
      'Some things that speed up read queries also slow down writes',
      'No read optimization affects writes',
      'Every write operation requires an index',
    ],
    correctIndex: 1,
    explanation: 'Since every index speeds up reads and some indexes slow down writes, at least some read-speeding mechanisms slow down writes.',
  },
  {
    id: 'l3',
    category: 'Logical',
    question: 'In a 4-person hackathon team (A, B, C, D), B sits to the immediate right of A, and D is opposite A. Who sits opposite B in a circular table?',
    options: ['A', 'C', 'D', 'Cannot be determined'],
    correctIndex: 1,
    explanation: 'In a 4-seat circle, A and D are opposite each other, so B and C occupy the remaining opposite pair.',
  },
  {
    id: 'v1',
    category: 'Verbal',
    question: 'Choose the clearest, most concise replacement for: "In order to be able to successfully deploy the build, we need to verify tests."',
    options: [
      'For the purpose of deploying the build, tests must be verified by us.',
      'To deploy the build, we need to verify the tests.',
      'In order to deploy successfully, verifying tests is needed.',
      'We need verification of tests in order for deployment.',
    ],
    correctIndex: 1,
    explanation: '"To deploy the build, we need to verify the tests" eliminates wordy filler while keeping active voice.',
  },
  {
    id: 'v2',
    category: 'Verbal',
    question: 'Which word is closest in meaning to "resilient" in software architecture?',
    options: ['Fragile', 'Fault-tolerant', 'Verbose', 'Ephemeral'],
    correctIndex: 1,
    explanation: 'A resilient system recovers gracefully from faults and remains operational.',
  },
];

export const BEHAVIORAL_PROMPTS = [
  'Tell me about a challenging bug or technical blocker you resolved under a deadline.',
  'Describe a time you disagreed with a teammate on an engineering decision.',
  'Explain a project where you had to learn an unfamiliar stack quickly.',
  'Share an example of taking ownership when something broke in production or a demo.',
];

export const OFFICIAL_HACKATHON_PORTALS = [
  {
    name: 'Devpost',
    url: 'https://devpost.com/hackathons',
    focus: 'Global student and developer hackathons across web, AI, and hardware.',
  },
  {
    name: 'Major League Hacking (MLH)',
    url: 'https://mlh.io/seasons/2026/events',
    focus: 'Official collegiate hackathon league with verified campus and online events.',
  },
  {
    name: 'DoraHacks',
    url: 'https://dorahacks.io/hackathon',
    focus: 'Global open-source, AI, and systems builder hackathons.',
  },
  {
    name: 'Unstop',
    url: 'https://unstop.com/hackathons',
    focus: 'University engineering competitions, coding challenges, and campus hackathons.',
  },
];
