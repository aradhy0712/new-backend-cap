require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const connectDB = require('./config/db');
const User = require('./models/User');
const ClassGroup = require('./models/ClassGroup');
const Question = require('./models/Question');
const Exam = require('./models/Exam');
const ExamAttempt = require('./models/ExamAttempt');
const Answer = require('./models/Answer');
const AuditLog = require('./models/AuditLog');
const { gradeObjectiveAnswer, computeCredibilityScore } = require('./utils/examScoring');

const buildQuestionsData = (teacherId, teacher2Id) => [
  // --- Database Management Systems (8 questions) ---
  {
    subject: 'Database Management Systems',
    topic: 'Normalization',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which normal form eliminates all partial functional dependencies on a composite primary key?',
    options: [
      { text: 'First Normal Form (1NF)', isCorrect: false },
      { text: 'Second Normal Form (2NF)', isCorrect: true },
      { text: 'Third Normal Form (3NF)', isCorrect: false },
      { text: 'Boyce-Codd Normal Form (BCNF)', isCorrect: false },
    ],
    explanation:
      '2NF requires the table to be in 1NF and ensures every non-prime attribute is fully functionally dependent on the entire candidate key, eliminating partial dependencies.',
    marks: 2,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'ACID Properties',
    type: 'mcq',
    allowMultiple: true,
    prompt: 'Select ALL properties guaranteed by database transactions under the ACID model:',
    options: [
      { text: 'Atomicity (all-or-nothing execution)', isCorrect: true },
      { text: 'Availability under network partition', isCorrect: false },
      { text: 'Isolation of concurrent transactions', isCorrect: true },
      { text: 'Durability after committed writes', isCorrect: true },
    ],
    explanation:
      'ACID stands for Atomicity, Consistency, Isolation, and Durability. Partition tolerance and availability belong to the CAP theorem.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'Indexing',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Why do relational databases like PostgreSQL and InnoDB prefer B+ Trees over standard B-Trees for disk-based indexes?',
    options: [
      { text: 'B+ Trees store all row pointers in leaf nodes linked sequentially for fast range scans', isCorrect: true },
      { text: 'B+ Trees guarantee O(1) lookup time without tree traversal', isCorrect: false },
      { text: 'B+ Trees cannot experience node splits on inserts', isCorrect: false },
      { text: 'B+ Trees require zero memory caching', isCorrect: false },
    ],
    explanation:
      'In a B+ Tree, internal nodes store only routing keys (increasing fan-out), while leaf nodes hold data pointers in a doubly linked list, making range queries very fast.',
    marks: 2,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'MongoDB Aggregation',
    type: 'true_false',
    correctAnswer: 'True',
    prompt: 'In MongoDB, compound indexes follow the Leftmost Prefix Rule when optimizing query predicates and sort operations.',
    explanation:
      'True. A compound index on { a: 1, b: 1, c: 1 } supports queries on { a }, { a, b }, and { a, b, c }, but cannot efficiently use the index for { b, c } alone.',
    marks: 1,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'Transactions & Concurrency',
    type: 'true_false',
    correctAnswer: 'False',
    prompt: 'A schedule that is conflict-serializable may still exhibit cascading aborts only if it is strict two-phase locking (Strict 2PL).',
    explanation:
      'False. Strict 2PL holds exclusive write locks until commit/abort, which prevents dirty reads and guarantees cascadeless schedules.',
    marks: 1,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'SQL vs NoSQL Modeling',
    type: 'short_answer',
    prompt:
      'Explain when you should embed vs. reference subdocuments in a MongoDB schema design, providing one concrete example for each approach.',
    correctAnswer:
      'Use embedding when data is read together in a 1-to-few relationship and has bounded size (e.g., order items). Use referencing when relationships are 1-to-many unbounded, many-to-many, or documents are queried and updated independently (e.g., ExamAttempts referencing User and Exam).',
    explanation:
      'Evaluating schema trade-offs involves document size limits (16MB in MongoDB), atomic update boundaries, and read/write access patterns.',
    marks: 4,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'Deadlock Handling',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which concurrency control strategy detects cycles in a Wait-For Graph?',
    options: [
      { text: 'Deadlock Detection', isCorrect: true },
      { text: 'Timestamp Ordering', isCorrect: false },
      { text: 'Optimistic Concurrency Control', isCorrect: false },
      { text: 'Snapshot Isolation', isCorrect: false },
    ],
    explanation:
      'Deadlock detection periodically constructs a Wait-For Graph where edges represent transaction lock waits; a cycle indicates a deadlock.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Database Management Systems',
    topic: 'SQL Joins',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which SQL clause filters grouped rows AFTER aggregate functions like COUNT() or AVG() are computed?',
    options: [
      { text: 'WHERE', isCorrect: false },
      { text: 'HAVING', isCorrect: true },
      { text: 'ORDER BY', isCorrect: false },
      { text: 'DISTINCT', isCorrect: false },
    ],
    explanation:
      'WHERE filters individual rows before grouping, whereas HAVING filters groups produced by GROUP BY.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },

  // --- Data Structures & Algorithms (8 questions) ---
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Time Complexity',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'What is the worst-case time complexity of searching an element in a balanced Binary Search Tree (AVL or Red-Black Tree) with n nodes?',
    options: [
      { text: 'O(1)', isCorrect: false },
      { text: 'O(log n)', isCorrect: true },
      { text: 'O(n)', isCorrect: false },
      { text: 'O(n log n)', isCorrect: false },
    ],
    explanation:
      'Self-balancing BSTs keep tree height strictly O(log n), guaranteeing logarithmic search, insert, and delete bounds.',
    marks: 2,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Graph Algorithms',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which shortest-path algorithm correctly handles negative edge weights and detects negative weight cycles?',
    options: [
      { text: "Dijkstra's Algorithm", isCorrect: false },
      { text: 'Bellman-Ford Algorithm', isCorrect: true },
      { text: "Prim's Algorithm", isCorrect: false },
      { text: 'Breadth-First Search', isCorrect: false },
    ],
    explanation:
      "Bellman-Ford relaxes all edges V-1 times and checks on the V-th pass if any distance can still be reduced, detecting negative cycles. Dijkstra's assumes non-negative weights.",
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Sorting Algorithms',
    type: 'mcq',
    allowMultiple: true,
    prompt: 'Which of the following sorting algorithms are STABLE by default?',
    options: [
      { text: 'Merge Sort', isCorrect: true },
      { text: 'Heap Sort', isCorrect: false },
      { text: 'Insertion Sort', isCorrect: true },
      { text: 'Quick Sort (Lomuto partition)', isCorrect: false },
    ],
    explanation:
      'Merge Sort and Insertion Sort preserve the relative order of equal keys; standard Heap Sort and Quick Sort do not.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Stacks & Queues',
    type: 'true_false',
    correctAnswer: 'True',
    prompt: 'Breadth-First Search (BFS) on an unweighted graph always finds the shortest path in terms of number of edges.',
    explanation:
      'True. BFS explores vertices in non-decreasing order of edge distance from the source using a FIFO queue.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Dynamic Programming',
    type: 'true_false',
    correctAnswer: 'False',
    prompt: 'Greedy algorithms always yield the globally optimal solution for the 0/1 Knapsack problem.',
    explanation:
      'False. Greedy value-to-weight ratio solves Fractional Knapsack, whereas 0/1 Knapsack requires Dynamic Programming due to indivisible items.',
    marks: 1,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Hashing & Collisions',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which collision resolution technique suffers most from primary clustering?',
    options: [
      { text: 'Linear Probing', isCorrect: true },
      { text: 'Separate Chaining', isCorrect: false },
      { text: 'Double Hashing', isCorrect: false },
      { text: 'Cuckoo Hashing', isCorrect: false },
    ],
    explanation:
      'Linear probing inspects consecutive slots (h(k) + i) mod m, causing contiguous runs of occupied slots that grow longer over time (primary clustering).',
    marks: 2,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Heaps & Priority Queues',
    type: 'short_answer',
    prompt:
      'Why does building a binary heap bottom-up run in O(n) time whereas inserting n elements one-by-one takes O(n log n) time?',
    correctAnswer:
      'Building a binary heap bottom-up takes O(n) time because most nodes reside near the bottom of the tree and travel very short distances (only O(1) work for half the nodes, summation of k/2^k converges to O(n)), whereas inserting n items one by one takes O(n log n).',
    explanation:
      'Bottom-up heapify leverages the geometric series sum over tree heights rather than worst-case log n per insertion.',
    marks: 3,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Data Structures & Algorithms',
    topic: 'Recursion & Trees',
    type: 'short_answer',
    prompt:
      'Describe how to validate whether a binary tree is a valid Binary Search Tree (BST), and explain why checking only immediate left and right children is insufficient.',
    correctAnswer:
      'Use an iterative stack or recursion to check if every node falls within a strict (min, max) value range updated as we descend left (max = node.val) and right (min = node.val). Checking only immediate children is insufficient because a deep right grandchild in the left subtree could exceed the root.',
    explanation:
      'Valid BST invariant applies across entire subtrees, not merely parent-child pairs.',
    marks: 3,
    difficulty: 'Medium',
    createdBy: teacherId,
  },

  // --- Operating Systems (6 questions) ---
  {
    subject: 'Operating Systems',
    topic: 'CPU Scheduling',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which CPU scheduling algorithm minimizes average waiting time for a given set of processes with known burst times?',
    options: [
      { text: 'First-Come, First-Served (FCFS)', isCorrect: false },
      { text: 'Shortest Job First (SJF) / SRTF', isCorrect: true },
      { text: 'Round Robin (RR)', isCorrect: false },
      { text: 'Priority Non-Preemptive', isCorrect: false },
    ],
    explanation:
      'SJF (and preemptive SRTF) is provably optimal for minimizing average waiting time when burst times are known.',
    marks: 2,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Operating Systems',
    topic: 'Virtual Memory',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'What causes thrashing in a virtual memory system?',
    options: [
      { text: 'Working set of active processes exceeds available physical frames, causing excessive page faults', isCorrect: true },
      { text: 'CPU clock speed exceeds RAM bandwidth', isCorrect: false },
      { text: 'Too few processes are loaded into the ready queue', isCorrect: false },
      { text: 'TLB hit ratio reaches 99%', isCorrect: false },
    ],
    explanation:
      'When processes do not have enough frames to hold their active working set, the OS spends more time paging than executing instructions.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Operating Systems',
    topic: 'Deadlocks',
    type: 'mcq',
    allowMultiple: true,
    prompt: 'Identify ALL four Coffman conditions required simultaneously for a deadlock to occur:',
    options: [
      { text: 'Mutual Exclusion', isCorrect: true },
      { text: 'Hold and Wait', isCorrect: true },
      { text: 'Preemptive Scheduling', isCorrect: false },
      { text: 'Circular Wait & No Preemption', isCorrect: true },
    ],
    explanation:
      'The four necessary Coffman conditions are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Operating Systems',
    topic: 'Processes vs Threads',
    type: 'true_false',
    correctAnswer: 'True',
    prompt: 'Threads belonging to the same process share the heap and global memory space, while each thread maintains its own stack and program counter.',
    explanation:
      'True. Shared address space enables fast inter-thread communication, while private stacks isolate function call frames.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Operating Systems',
    topic: 'Page Replacement',
    type: 'true_false',
    correctAnswer: 'False',
    prompt: "Belady's Anomaly occurs in Least Recently Used (LRU) page replacement algorithms.",
    explanation:
      "False. LRU is a stack algorithm and never suffers from Belady's Anomaly; FIFO is famous for exhibiting Belady's Anomaly.",
    marks: 1,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Operating Systems',
    topic: 'Synchronization',
    type: 'short_answer',
    prompt:
      'Differentiate between a Mutex and a Semaphore in concurrent operating systems, including thread ownership and typical use cases.',
    correctAnswer:
      'A mutex is a locking mechanism with strict ownership (only the thread that acquired the lock can release it) for mutual exclusion, whereas a semaphore is a signaling integer counter (wait/signal) that can synchronize across threads without single-owner constraints.',
    explanation:
      'Mutex enforces mutual exclusion with ownership; semaphores allow resource counting and producer-consumer signaling.',
    marks: 3,
    difficulty: 'Medium',
    createdBy: teacherId,
  },

  // --- Computer Networks (6 questions) ---
  {
    subject: 'Computer Networks',
    topic: 'TCP vs UDP',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'How many packets are exchanged during a standard TCP connection establishment?',
    options: [
      { text: '2 packets (SYN, ACK)', isCorrect: false },
      { text: '3 packets (SYN, SYN-ACK, ACK)', isCorrect: true },
      { text: '4 packets (SYN, ACK, FIN, ACK)', isCorrect: false },
      { text: '1 packet (CONNECT)', isCorrect: false },
    ],
    explanation:
      'TCP establishes reliable full-duplex sessions via a 3-way handshake: SYN -> SYN-ACK -> ACK.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Computer Networks',
    topic: 'OSI & TCP/IP Layers',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'At which layer of the OSI model do IP routers operate primarily to forward packets across networks?',
    options: [
      { text: 'Data Link Layer (Layer 2)', isCorrect: false },
      { text: 'Network Layer (Layer 3)', isCorrect: true },
      { text: 'Transport Layer (Layer 4)', isCorrect: false },
      { text: 'Session Layer (Layer 5)', isCorrect: false },
    ],
    explanation:
      'Routers examine destination IP addresses and routing tables at Layer 3 (Network Layer); switches operate at Layer 2.',
    marks: 2,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Computer Networks',
    topic: 'HTTP & Web Protocols',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Which HTTP status code indicates that a request is syntactically valid and authenticated, but the user lacks permission for the resource?',
    options: [
      { text: '401 Unauthorized', isCorrect: false },
      { text: '403 Forbidden', isCorrect: true },
      { text: '404 Not Found', isCorrect: false },
      { text: '409 Conflict', isCorrect: false },
    ],
    explanation:
      '401 means missing or invalid authentication; 403 means authenticated identity is known but lacks RBAC authorization.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Computer Networks',
    topic: 'DNS & Routing',
    type: 'true_false',
    correctAnswer: 'True',
    prompt: 'DNS primarily uses UDP port 53 for standard name resolution queries, falling back to TCP for large responses or zone transfers.',
    explanation:
      'True. Small single-packet queries minimize latency over UDP, while responses exceeding DNS UDP payload limits or AXFR zone transfers use TCP.',
    marks: 1,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Computer Networks',
    topic: 'Subnetting',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'How many usable host IPv4 addresses are available in a /26 CIDR subnet?',
    options: [
      { text: '30 hosts', isCorrect: false },
      { text: '62 hosts', isCorrect: true },
      { text: '64 hosts', isCorrect: false },
      { text: '126 hosts', isCorrect: false },
    ],
    explanation:
      'A /26 mask leaves 6 host bits (2^6 = 64 total addresses). Subtracting network and broadcast addresses leaves 62 usable hosts.',
    marks: 2,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
  {
    subject: 'Computer Networks',
    topic: 'TLS & HTTPS',
    type: 'short_answer',
    prompt:
      'Explain how HTTPS combines asymmetric and symmetric cryptography during and after the TLS handshake to protect web traffic.',
    correctAnswer:
      'HTTPS wraps HTTP inside TLS. During the TLS handshake, asymmetric cryptography verifies the server certificate and securely exchanges/derives a shared symmetric session key; subsequent HTTP data is encrypted using fast symmetric encryption (e.g., AES-GCM) for confidentiality and integrity.',
    explanation:
      'Combines asymmetric trust/key-exchange with symmetric bulk data encryption.',
    marks: 3,
    difficulty: 'Medium',
    createdBy: teacherId,
  },

  // --- Web Engineering & Security (6 questions) ---
  {
    subject: 'Web Engineering',
    topic: 'Authentication & JWT',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'Why must passwords ALWAYS be hashed with bcrypt or Argon2 instead of plain SHA-256 before storing in MongoDB?',
    options: [
      { text: 'SHA-256 is reversible whereas bcrypt is one-way', isCorrect: false },
      { text: 'bcrypt integrates per-user random salts and an adaptive cost factor to resist GPU brute-force attacks', isCorrect: true },
      { text: 'bcrypt automatically encrypts the JWT payload as well', isCorrect: false },
      { text: 'MongoDB cannot index SHA-256 strings', isCorrect: false },
    ],
    explanation:
      'Both SHA-256 and bcrypt are one-way, but SHA-256 is fast (billions of hashes/sec on GPUs), whereas bcrypt uses random salts and configurable work factors.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Web Engineering',
    topic: 'React State & Lifecycle',
    type: 'mcq',
    allowMultiple: false,
    prompt: 'What happens if you pass an empty dependency array [] to React.useEffect?',
    options: [
      { text: 'The effect runs on every single re-render', isCorrect: false },
      { text: 'The effect runs once after initial mount, and its cleanup runs on unmount', isCorrect: true },
      { text: 'The effect never runs', isCorrect: false },
      { text: 'React throws a syntax error', isCorrect: false },
    ],
    explanation:
      'An empty dependency array tells React the effect depends on no reactive state/props, running once on mount and cleaning up on unmount.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Web Engineering',
    topic: 'REST API Design',
    type: 'mcq',
    allowMultiple: true,
    prompt: 'Which HTTP methods are considered idempotent under REST semantics?',
    options: [
      { text: 'GET', isCorrect: true },
      { text: 'POST', isCorrect: false },
      { text: 'PUT', isCorrect: true },
      { text: 'DELETE', isCorrect: true },
    ],
    explanation:
      'GET, PUT, and DELETE produce the same server state when repeated identically; POST typically creates a new resource each time.',
    marks: 2,
    difficulty: 'Medium',
    createdBy: teacherId,
  },
  {
    subject: 'Web Engineering',
    topic: 'Security & RBAC',
    type: 'true_false',
    correctAnswer: 'False',
    prompt: 'Hiding admin navigation buttons in the React frontend is sufficient to secure admin-only API actions.',
    explanation:
      'False. Attackers can call REST APIs directly via curl or Postman; strict RBAC middleware must validate JWTs and roles on every backend endpoint.',
    marks: 1,
    difficulty: 'Easy',
    createdBy: teacherId,
  },
  {
    subject: 'Web Engineering',
    topic: 'Express Middleware',
    type: 'true_false',
    correctAnswer: 'True',
    prompt: 'In Express.js, centralized error-handling middleware is identified by having exactly four parameters: (err, req, res, next).',
    explanation:
      'True. Express checks Function.length === 4 to distinguish error-handling middleware from regular 3-argument middleware.',
    marks: 1,
    difficulty: 'Medium',
    createdBy: teacher2Id,
  },
  {
    subject: 'Web Engineering',
    topic: 'Exam Timer Engineering',
    type: 'short_answer',
    prompt:
      'How should an online examination system architect its countdown timer so that refreshing the browser or altering the client clock cannot extend exam time?',
    correctAnswer:
      'Store the authoritative startedAt and expiresAt timestamps in MongoDB when the attempt starts. On page reload, compute remainingSeconds = expiresAt - serverNow on the backend so client clocks or page refreshes cannot reset or extend the exam duration.',
    explanation:
      'Server-authoritative timestamps prevent tampering with localStorage or client system clocks.',
    marks: 4,
    difficulty: 'Hard',
    createdBy: teacherId,
  },
];

async function createSeededAttempt({
  exam,
  student,
  questionDocs,
  startedMinutesAgo,
  submittedMinutesAgo,
  status,
  tabSwitches = 0,
  windowBlurs = 0,
  copyAttempts = 0,
  teacher,
  answerGenerator,
}) {
  const startedAt = new Date(Date.now() - startedMinutesAgo * 60 * 1000);
  const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60 * 1000);
  const submittedAt = new Date(Date.now() - submittedMinutesAgo * 60 * 1000);

  const credibilityScore = computeCredibilityScore({
    tabSwitchCount: tabSwitches,
    windowBlurCount: windowBlurs,
    copyAttemptCount: copyAttempts,
  });

  const attempt = await ExamAttempt.create({
    examId: exam._id,
    studentId: student._id,
    startedAt,
    expiresAt,
    submittedAt,
    status,
    questionOrder: exam.questions.map((eq) => eq.questionId),
    maxScore: exam.totalMarks,
    credibilityScore,
    tabSwitchCount: tabSwitches,
    windowBlurCount: windowBlurs,
    copyAttemptCount: copyAttempts,
    hasPendingSubjective: status === 'submitted',
    evaluatedBy: status === 'evaluated' ? teacher._id : null,
    evaluatedAt: status === 'evaluated' ? submittedAt : null,
  });

  const qMap = new Map(questionDocs.map((q) => [q._id.toString(), q]));
  let totalScore = 0;

  for (const eq of exam.questions) {
    const q = qMap.get(eq.questionId.toString());
    const gen = answerGenerator(q, eq.marks, status);
    let evalResult = {
      isCorrect: gen.isCorrect ?? null,
      marksAwarded: gen.marksAwarded ?? 0,
      isGraded: gen.isGraded ?? false,
    };

    if (q.type !== 'short_answer') {
      evalResult = gradeObjectiveAnswer(
        q,
        { selectedOptions: gen.selectedOptions || [] },
        eq.marks,
        exam.negativeMarkingFactor || 0
      );
    }

    totalScore += evalResult.marksAwarded;

    await Answer.create({
      attemptId: attempt._id,
      questionId: q._id,
      selectedOptions: gen.selectedOptions || [],
      textResponse: gen.textResponse || '',
      isVisited: true,
      isMarkedForReview: Boolean(gen.isMarkedForReview),
      isCorrect: evalResult.isCorrect,
      marksAwarded: evalResult.marksAwarded,
      maxMarks: eq.marks,
      teacherFeedback: gen.teacherFeedback || '',
      isGraded: evalResult.isGraded,
    });
  }

  const roundedTotal = Math.round((totalScore + Number.EPSILON) * 100) / 100;
  const percentage =
    exam.totalMarks > 0
      ? Math.max(0, Math.round(((roundedTotal / exam.totalMarks) * 100 + Number.EPSILON) * 100) / 100)
      : 0;

  attempt.totalScore = roundedTotal;
  attempt.percentage = percentage;
  attempt.passed = status === 'evaluated' ? percentage >= exam.passingPercentage : false;
  await attempt.save();

  // Audit logs for this attempt
  await AuditLog.create({
    userId: student._id,
    examId: exam._id,
    attemptId: attempt._id,
    action: 'EXAM_STARTED',
    severity: 'info',
    metadata: { durationMinutes: exam.durationMinutes },
    timestamp: startedAt,
  });

  for (let i = 0; i < tabSwitches; i += 1) {
    await AuditLog.create({
      userId: student._id,
      examId: exam._id,
      attemptId: attempt._id,
      action: 'TAB_SWITCH',
      severity: 'warning',
      metadata: { credibilityScore },
      timestamp: new Date(startedAt.getTime() + (i + 2) * 60 * 1000),
    });
  }
  for (let i = 0; i < windowBlurs; i += 1) {
    await AuditLog.create({
      userId: student._id,
      examId: exam._id,
      attemptId: attempt._id,
      action: 'WINDOW_BLUR',
      severity: 'warning',
      metadata: { credibilityScore },
      timestamp: new Date(startedAt.getTime() + (i + 4) * 60 * 1000),
    });
  }
  for (let i = 0; i < copyAttempts; i += 1) {
    await AuditLog.create({
      userId: student._id,
      examId: exam._id,
      attemptId: attempt._id,
      action: 'COPY_ATTEMPT',
      severity: 'critical',
      metadata: { credibilityScore },
      timestamp: new Date(startedAt.getTime() + (i + 5) * 60 * 1000),
    });
  }

  await AuditLog.create({
    userId: student._id,
    examId: exam._id,
    attemptId: attempt._id,
    action: 'MANUAL_SUBMITTED',
    severity: 'info',
    metadata: { totalScore: roundedTotal, maxScore: exam.totalMarks },
    timestamp: submittedAt,
  });

  if (status === 'evaluated') {
    await AuditLog.create({
      userId: teacher._id,
      examId: exam._id,
      attemptId: attempt._id,
      action: 'EVALUATED',
      severity: 'info',
      metadata: { studentName: student.name, percentage, passed: attempt.passed },
      timestamp: new Date(submittedAt.getTime() + 10 * 60 * 1000),
    });
  }

  return attempt;
}

async function seed() {
  try {
    await connectDB();
    console.log('Clearing existing ExamPulse collections...');

    await Promise.all([
      AuditLog.deleteMany({}),
      Answer.deleteMany({}),
      ExamAttempt.deleteMany({}),
      Exam.deleteMany({}),
      Question.deleteMany({}),
      User.deleteMany({}),
      ClassGroup.deleteMany({}),
    ]);

    const [adminHash, teacherHash, studentHash] = await Promise.all([
      bcrypt.hash('Admin@123', 10),
      bcrypt.hash('Teacher@123', 10),
      bcrypt.hash('Student@123', 10),
    ]);

    // 1. Seed Admin first (needed as createdBy for ClassGroups)
    const admin = await User.create({
      name: 'Dr. Vikram Malhotra',
      email: 'admin@exampulse.edu',
      passwordHash: adminHash,
      role: 'admin',
      bio: 'Controller of Examinations & System Administrator',
      phone: '+91-98100-00101',
    });

    // 2. Seed Classes / Batches
    const [bbaBatch, btechBatch, mcaBatch] = await ClassGroup.insertMany([
      {
        name: 'BBA-IT Batch 2026',
        code: 'BBAIT-2026',
        description: 'Bachelor of Business Administration in Information Technology — Cohort 2026',
        createdBy: admin._id,
      },
      {
        name: 'B.Tech Computer Science 2026',
        code: 'BTCS-2026',
        description: 'Undergraduate Computer Science & Engineering Senior Batch',
        createdBy: admin._id,
      },
      {
        name: 'MCA AI & Data Science 2026',
        code: 'MCA-2026',
        description: 'Master of Computer Applications specializing in AI & Systems',
        createdBy: admin._id,
      },
    ]);

    // 3. Seed Teachers & Students
    const [teacher1, teacher2] = await User.insertMany([
      {
        name: 'Prof. Ananya Sharma',
        email: 'teacher@exampulse.edu',
        passwordHash: teacherHash,
        role: 'teacher',
        bio: 'Associate Professor — Databases, Algorithms & Full-Stack Engineering',
        phone: '+91-98100-00201',
      },
      {
        name: 'Prof. Rohit Verma',
        email: 'rohit.verma@exampulse.edu',
        passwordHash: teacherHash,
        role: 'teacher',
        bio: 'Assistant Professor — Operating Systems & Cloud Security',
        phone: '+91-98100-00202',
      },
    ]);

    const [studentDemo, priya, kabir, sneha, dev, zoya] = await User.insertMany([
      {
        name: 'Aarav Mehta',
        email: 'student@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: bbaBatch._id,
        bio: 'Final-year BBA-IT Honors Student',
      },
      {
        name: 'Priya Nair',
        email: 'priya.nair@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: bbaBatch._id,
      },
      {
        name: 'Kabir Kapoor',
        email: 'kabir.kapoor@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: bbaBatch._id,
      },
      {
        name: 'Sneha Iyer',
        email: 'sneha.iyer@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: bbaBatch._id,
      },
      {
        name: 'Dev Patel',
        email: 'dev.patel@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: btechBatch._id,
      },
      {
        name: 'Zoya Khan',
        email: 'zoya.khan@exampulse.edu',
        passwordHash: studentHash,
        role: 'student',
        classId: mcaBatch._id,
      },
    ]);

    // 4. Seed 34 Questions across subjects, types & difficulties
    const rawQuestions = buildQuestionsData(teacher1._id, teacher2._id);
    const questionDocs = [];
    for (const q of rawQuestions) {
      const created = await Question.create(q);
      questionDocs.push(created);
    }

    const dbmsQs = questionDocs.filter((q) => q.subject === 'Database Management Systems');
    const dsaQs = questionDocs.filter((q) => q.subject === 'Data Structures & Algorithms');
    const osQs = questionDocs.filter((q) => q.subject === 'Operating Systems');
    const cnQs = questionDocs.filter((q) => q.subject === 'Computer Networks');
    const webQs = questionDocs.filter((q) => q.subject === 'Web Engineering');

    const now = Date.now();
    const days = (d) => d * 24 * 60 * 60 * 1000;

    // 5. Seed 5 Realistic Exams
    // Exam 1: Active Live Exam ready for Demo Student to start immediately!
    const exam1Qs = [
      dbmsQs[0],
      dbmsQs[1],
      dbmsQs[2],
      dbmsQs[3],
      dbmsQs[5], // short answer
      webQs[0],
      webQs[1],
      webQs[2],
      webQs[3],
      webQs[5], // short answer
    ];
    const exam1 = await Exam.create({
      title: 'Mid-Semester Full-Stack & DBMS Assessment',
      description:
        'Comprehensive timed assessment covering relational normalization, ACID properties, REST API security, and React state architecture.',
      instructions:
        '1. Total duration is 30 minutes. Timer runs continuously on the server.\n2. Wrong objective answers incur a -25% negative marking deduction; unanswered questions carry zero penalty.\n3. Short-answer questions will be reviewed manually by your examiner.\n4. Avoid switching browser tabs or copying prompts; all window focus events are logged.',
      durationMinutes: 30,
      startWindow: new Date(now - days(1)),
      endWindow: new Date(now + days(14)),
      classId: bbaBatch._id,
      passingPercentage: 40,
      negativeMarkingFactor: 0.25,
      shuffleQuestions: false,
      shuffleOptions: false,
      status: 'published',
      questions: exam1Qs.map((q, idx) => ({
        questionId: q._id,
        order: idx + 1,
        marks: q.marks,
      })),
      createdBy: teacher1._id,
    });

    // Exam 2: Active Practice Assessment
    const exam2Qs = [cnQs[0], cnQs[1], cnQs[2], cnQs[3], osQs[0], osQs[3], cnQs[5]];
    const exam2 = await Exam.create({
      title: 'Computer Networks & OS Fundamentals Check',
      description:
        'Core systems check covering TCP handshakes, OSI routing, CPU scheduling, and TLS security.',
      durationMinutes: 20,
      startWindow: new Date(now - days(1)),
      endWindow: new Date(now + days(7)),
      classId: bbaBatch._id,
      passingPercentage: 50,
      negativeMarkingFactor: 0,
      shuffleQuestions: true,
      shuffleOptions: true,
      status: 'published',
      questions: exam2Qs.map((q, idx) => ({
        questionId: q._id,
        order: idx + 1,
        marks: q.marks,
      })),
      createdBy: teacher1._id,
    });

    // Exam 3: Upcoming Scheduled Exam
    const exam3Qs = [osQs[1], osQs[2], osQs[4], osQs[5], cnQs[4], dbmsQs[4], dbmsQs[6], dsaQs[5]];
    const exam3 = await Exam.create({
      title: 'End-Semester Comprehensive Systems Engineering Exam',
      description: 'Final proctored assessment across OS internals, concurrency, and network subnetting.',
      durationMinutes: 60,
      startWindow: new Date(now + days(3)),
      endWindow: new Date(now + days(10)),
      classId: bbaBatch._id,
      passingPercentage: 45,
      negativeMarkingFactor: 0.25,
      shuffleQuestions: true,
      shuffleOptions: true,
      status: 'published',
      questions: exam3Qs.map((q, idx) => ({
        questionId: q._id,
        order: idx + 1,
        marks: q.marks,
      })),
      createdBy: teacher1._id,
    });

    // Exam 4: Completed Diagnostic Exam with evaluated + pending attempts!
    const exam4Qs = [
      dsaQs[0],
      dsaQs[1],
      dsaQs[2],
      dsaQs[3],
      dsaQs[4],
      dbmsQs[7],
      dsaQs[6], // short answer (3 marks)
      dsaQs[7], // short answer (3 marks)
    ];
    const exam4 = await Exam.create({
      title: 'Algorithms & Data Structures Diagnostic Test',
      description:
        'Evaluated diagnostic test assessing asymptotic analysis, graph traversal, sorting stability, and tree invariants.',
      durationMinutes: 25,
      startWindow: new Date(now - days(8)),
      endWindow: new Date(now - days(1)),
      classId: bbaBatch._id,
      passingPercentage: 40,
      negativeMarkingFactor: 0.25,
      shuffleQuestions: false,
      shuffleOptions: false,
      status: 'completed',
      questions: exam4Qs.map((q, idx) => ({
        questionId: q._id,
        order: idx + 1,
        marks: q.marks,
      })),
      createdBy: teacher1._id,
    });

    // Exam 5: Draft Exam for B.Tech
    const exam5 = await Exam.create({
      title: 'Cloud Architecture & API Security Mock Test',
      description: 'Draft exam ready for final review and publishing.',
      durationMinutes: 45,
      startWindow: new Date(now + days(1)),
      endWindow: new Date(now + days(14)),
      classId: btechBatch._id,
      passingPercentage: 50,
      negativeMarkingFactor: 0.25,
      status: 'draft',
      questions: [webQs[0], webQs[2], webQs[3], webQs[4], webQs[5]].map((q, idx) => ({
        questionId: q._id,
        order: idx + 1,
        marks: q.marks,
      })),
      createdBy: teacher1._id,
    });

    // Helper functions to build realistic student responses
    const getCorrectSelected = (q) => {
      if (q.type === 'mcq') {
        return q.options.filter((o) => o.isCorrect).map((o) => o._id.toString());
      }
      if (q.type === 'true_false') {
        return [q.correctAnswer];
      }
      return [];
    };

    const getWrongSelected = (q) => {
      if (q.type === 'mcq') {
        const wrong = q.options.find((o) => !o.isCorrect);
        return wrong ? [wrong._id.toString()] : [];
      }
      if (q.type === 'true_false') {
        return [q.correctAnswer === 'True' ? 'False' : 'True'];
      }
      return [];
    };

    // Seed Exam 4 Attempts:
    // 1. Aarav Mehta (Demo Student) -> Evaluated High Pass (87.5%)
    await createSeededAttempt({
      exam: exam4,
      student: studentDemo,
      questionDocs,
      startedMinutesAgo: 3200,
      submittedMinutesAgo: 3180,
      status: 'evaluated',
      tabSwitches: 0,
      windowBlurs: 0,
      copyAttempts: 0,
      teacher: teacher1,
      answerGenerator: (q, marks) => {
        if (q._id.equals(dsaQs[4]._id)) {
          // Intentionally miss 1 T/F question so review shows wrong + negative deduction!
          return { selectedOptions: getWrongSelected(q) };
        }
        if (q.type === 'short_answer') {
          const isHeap = q._id.equals(dsaQs[6]._id);
          return {
            textResponse: isHeap
              ? 'Bottom-up heapify runs in O(n) because half of the nodes are leaves requiring 0 swaps, and nodes higher up travel proportional to h - level, forming a convergent geometric series.'
              : 'You must pass down valid (min, max) bounds recursively for every node rather than only checking direct left and right children.',
            marksAwarded: isHeap ? marks : 2.5,
            isCorrect: true,
            isGraded: true,
            teacherFeedback: isHeap
              ? 'Clear explanation referencing the geometric series bound.'
              : 'Good reasoning; mention how null bounds work at the root for full marks.',
          };
        }
        return { selectedOptions: getCorrectSelected(q) };
      },
    });

    // 2. Priya Nair -> Evaluated Top Scorer (93.75%)
    await createSeededAttempt({
      exam: exam4,
      student: priya,
      questionDocs,
      startedMinutesAgo: 3100,
      submittedMinutesAgo: 3082,
      status: 'evaluated',
      tabSwitches: 0,
      windowBlurs: 0,
      copyAttempts: 0,
      teacher: teacher1,
      answerGenerator: (q, marks) => {
        if (q.type === 'short_answer') {
          return {
            textResponse: q.correctAnswer,
            marksAwarded: q._id.equals(dsaQs[6]._id) ? marks : 2,
            isCorrect: true,
            isGraded: true,
            teacherFeedback: 'Well structured answer.',
          };
        }
        return { selectedOptions: getCorrectSelected(q) };
      },
    });

    // 3. Kabir Kapoor -> Submitted (PENDING subjective grading!) + integrity flags
    await createSeededAttempt({
      exam: exam4,
      student: kabir,
      questionDocs,
      startedMinutesAgo: 2800,
      submittedMinutesAgo: 2778,
      status: 'submitted',
      tabSwitches: 2,
      windowBlurs: 1,
      copyAttempts: 1,
      teacher: teacher1,
      answerGenerator: (q) => {
        if (q._id.equals(dsaQs[1]._id) || q._id.equals(dsaQs[2]._id)) {
          return { selectedOptions: getWrongSelected(q) };
        }
        if (q.type === 'short_answer') {
          return {
            textResponse: q._id.equals(dsaQs[6]._id)
              ? 'Heapify checks children and swaps down from the last non-leaf node, taking linear time overall.'
              : 'Do an inorder traversal and make sure the values are strictly increasing.',
            marksAwarded: 0,
            isCorrect: null,
            isGraded: false,
          };
        }
        return { selectedOptions: getCorrectSelected(q) };
      },
    });

    // 4. Sneha Iyer -> Evaluated Fail (demonstrates fail distribution & negative marking)
    await createSeededAttempt({
      exam: exam4,
      student: sneha,
      questionDocs,
      startedMinutesAgo: 2900,
      submittedMinutesAgo: 2876,
      status: 'evaluated',
      tabSwitches: 1,
      windowBlurs: 0,
      copyAttempts: 0,
      teacher: teacher1,
      answerGenerator: (q) => {
        if (q.type === 'short_answer') {
          return {
            textResponse: 'It uses a loop over array elements.',
            marksAwarded: 1,
            isCorrect: true,
            isGraded: true,
            teacherFeedback: 'Incomplete explanation; needs formal complexity justification.',
          };
        }
        if (q._id.equals(dsaQs[0]._id) || q._id.equals(dbmsQs[7]._id)) {
          return { selectedOptions: getCorrectSelected(q) };
        }
        return { selectedOptions: getWrongSelected(q) };
      },
    });

    // Add an evaluated attempt for Priya on Exam 2 so analytics also exist on active quiz
    await createSeededAttempt({
      exam: exam2,
      student: priya,
      questionDocs,
      startedMinutesAgo: 600,
      submittedMinutesAgo: 588,
      status: 'evaluated',
      tabSwitches: 0,
      windowBlurs: 0,
      copyAttempts: 0,
      teacher: teacher1,
      answerGenerator: (q, marks) => {
        if (q.type === 'short_answer') {
          return {
            textResponse:
              'HTTPS uses TLS where asymmetric certificates verify identity and exchange a shared symmetric key for encrypting the HTTP payload.',
            marksAwarded: marks,
            isCorrect: true,
            isGraded: true,
            teacherFeedback: 'Spot-on explanation of hybrid TLS encryption.',
          };
        }
        return { selectedOptions: getCorrectSelected(q) };
      },
    });

    // Publish audit events for exams
    await AuditLog.insertMany([
      {
        userId: teacher1._id,
        examId: exam1._id,
        action: 'EXAM_PUBLISHED',
        severity: 'info',
        metadata: { title: exam1.title, totalMarks: exam1.totalMarks },
        timestamp: new Date(now - days(1)),
      },
      {
        userId: teacher1._id,
        examId: exam2._id,
        action: 'EXAM_PUBLISHED',
        severity: 'info',
        metadata: { title: exam2.title, totalMarks: exam2.totalMarks },
        timestamp: new Date(now - days(1)),
      },
      {
        userId: teacher1._id,
        examId: exam3._id,
        action: 'EXAM_PUBLISHED',
        severity: 'info',
        metadata: { title: exam3.title, totalMarks: exam3.totalMarks },
        timestamp: new Date(now - 3600 * 1000),
      },
    ]);

    console.log('Seed completed successfully!');
    console.log('-------------------------------------------');
    console.log('Demo Credentials:');
    console.log('  Admin:   admin@exampulse.edu   / Admin@123');
    console.log('  Teacher: teacher@exampulse.edu / Teacher@123');
    console.log('  Student: student@exampulse.edu / Student@123');
    console.log('-------------------------------------------');
    console.log(
      `Seeded ${questionDocs.length} questions, 5 exams, 3 classes, 9 users, and 5 sample attempts.`
    );
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
