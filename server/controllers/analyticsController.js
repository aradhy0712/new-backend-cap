const User = require('../models/User');
const ClassGroup = require('../models/ClassGroup');
const Question = require('../models/Question');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const Answer = require('../models/Answer');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { toCsv } = require('../utils/csvExport');

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

exports.getOverview = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    const [
      totalUsers,
      usersByRole,
      totalClasses,
      totalQuestions,
      totalExams,
      totalAttempts,
      pendingGrading,
      recentLogs,
      attemptCredAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      ClassGroup.countDocuments(),
      Question.countDocuments(),
      Exam.countDocuments(),
      ExamAttempt.countDocuments(),
      ExamAttempt.countDocuments({ status: 'submitted' }),
      AuditLog.find()
        .populate('userId', 'name email role')
        .populate('examId', 'title')
        .sort({ timestamp: -1 })
        .limit(8)
        .lean(),
      ExamAttempt.aggregate([
        { $group: { _id: null, avgCred: { $avg: '$credibilityScore' } } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      overview: {
        totalUsers,
        usersByRole,
        totalClasses,
        totalQuestions,
        totalExams,
        totalAttempts,
        pendingGrading,
        averageCredibility: attemptCredAgg[0] ? round2(attemptCredAgg[0].avgCred) : 100,
        recentLogs,
      },
    });
  }

  // Teacher Overview
  const teacherExams = await Exam.find({ createdBy: req.user._id }).lean();
  const examIds = teacherExams.map((e) => e._id);

  const [myQuestionsCount, allAttempts, recentAttempts] = await Promise.all([
    Question.countDocuments({ createdBy: req.user._id }),
    ExamAttempt.find({ examId: { $in: examIds } }).lean(),
    ExamAttempt.find({ examId: { $in: examIds } })
      .populate('studentId', 'name email')
      .populate('examId', 'title totalMarks')
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const evaluated = allAttempts.filter((a) => a.status === 'evaluated');
  const pendingGrading = allAttempts.filter((a) => a.status === 'submitted').length;
  const passCount = evaluated.filter((a) => a.passed).length;
  const avgPercentage =
    evaluated.length > 0
      ? round2(evaluated.reduce((s, a) => s + a.percentage, 0) / evaluated.length)
      : 0;

  res.status(200).json({
    success: true,
    overview: {
      myQuestionsCount,
      myExamsCount: teacherExams.length,
      publishedExamsCount: teacherExams.filter((e) => e.status === 'published').length,
      totalAttempts: allAttempts.length,
      pendingGrading,
      passRate: evaluated.length > 0 ? round2((passCount / evaluated.length) * 100) : 0,
      averagePercentage: avgPercentage,
      recentAttempts,
    },
  });
});

exports.getStudentAnalytics = asyncHandler(async (req, res) => {
  const attempts = await ExamAttempt.find({
    studentId: req.user._id,
    status: { $in: ['submitted', 'evaluated'] },
  })
    .populate('examId', 'title totalMarks passingPercentage')
    .sort({ submittedAt: 1 })
    .lean();

  const evaluated = attempts.filter((a) => a.status === 'evaluated');
  const averagePercentage =
    evaluated.length > 0
      ? round2(evaluated.reduce((s, a) => s + a.percentage, 0) / evaluated.length)
      : 0;
  const bestPercentage =
    evaluated.length > 0 ? Math.max(...evaluated.map((a) => a.percentage)) : 0;
  const passedCount = evaluated.filter((a) => a.passed).length;

  // Subject-wise accuracy across evaluated answers
  const answers = await Answer.find({
    attemptId: { $in: evaluated.map((a) => a._id) },
    isGraded: true,
  })
    .populate('questionId', 'subject type')
    .lean();

  const subjectMap = new Map();
  for (const ans of answers) {
    const subj = ans.questionId?.subject || 'General';
    if (!subjectMap.has(subj)) {
      subjectMap.set(subj, { subject: subj, earned: 0, max: 0, total: 0, correct: 0 });
    }
    const bucket = subjectMap.get(subj);
    bucket.earned += Number(ans.marksAwarded || 0);
    bucket.max += Number(ans.maxMarks || 0);
    bucket.total += 1;
    if (ans.isCorrect) bucket.correct += 1;
  }

  const subjectPerformance = Array.from(subjectMap.values()).map((s) => ({
    subject: s.subject,
    accuracy: s.max > 0 ? Math.max(0, round2((s.earned / s.max) * 100)) : 0,
    questionsAnswered: s.total,
  }));

  const trend = evaluated.map((a) => ({
    exam: a.examId?.title ? a.examId.title.slice(0, 22) : 'Exam',
    percentage: a.percentage,
    credibility: a.credibilityScore,
  }));

  res.status(200).json({
    success: true,
    analytics: {
      totalCompleted: attempts.length,
      evaluatedCount: evaluated.length,
      pendingCount: attempts.length - evaluated.length,
      passedCount,
      averagePercentage,
      bestPercentage,
      subjectPerformance,
      trend,
    },
  });
});

exports.getExamAnalytics = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.examId)
    .populate('classId', 'name code')
    .populate('questions.questionId')
    .lean();

  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role === 'teacher' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to analytics for this exam.', 403));
  }

  const attempts = await ExamAttempt.find({ examId: exam._id })
    .populate('studentId', 'name email')
    .sort({ percentage: -1, submittedAt: 1 })
    .lean();

  const submittedOrEvaluated = attempts.filter((a) => a.status !== 'in_progress');
  const evaluated = attempts.filter((a) => a.status === 'evaluated');

  const percentages = evaluated.map((a) => a.percentage);
  const scores = evaluated.map((a) => a.totalScore);

  const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
  const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;
  const averageScore =
    scores.length > 0 ? round2(scores.reduce((s, v) => s + v, 0) / scores.length) : 0;
  const averagePercentage =
    percentages.length > 0
      ? round2(percentages.reduce((s, v) => s + v, 0) / percentages.length)
      : 0;
  const passCount = evaluated.filter((a) => a.passed).length;
  const failCount = evaluated.length - passCount;
  const pendingCount = attempts.filter((a) => a.status === 'submitted').length;
  const inProgressCount = attempts.filter((a) => a.status === 'in_progress').length;
  const passRate = evaluated.length > 0 ? round2((passCount / evaluated.length) * 100) : 0;
  const averageCredibility =
    submittedOrEvaluated.length > 0
      ? round2(
          submittedOrEvaluated.reduce((s, a) => s + (a.credibilityScore ?? 100), 0) /
            submittedOrEvaluated.length
        )
      : 100;

  // Score distribution buckets
  const buckets = [
    { range: '0-20%', min: 0, max: 20, count: 0 },
    { range: '21-40%', min: 20.01, max: 40, count: 0 },
    { range: '41-60%', min: 40.01, max: 60, count: 0 },
    { range: '61-80%', min: 60.01, max: 80, count: 0 },
    { range: '81-100%', min: 80.01, max: 100, count: 0 },
  ];
  for (const pct of percentages) {
    const b = buckets.find((bk) => pct >= bk.min && pct <= bk.max);
    if (b) b.count += 1;
    else if (pct === 0) buckets[0].count += 1;
  }

  // Question-wise difficulty & accuracy analysis
  const allAnswers = await Answer.find({
    attemptId: { $in: submittedOrEvaluated.map((a) => a._id) },
  }).lean();

  const ansByQuestion = new Map();
  for (const ans of allAnswers) {
    const qId = ans.questionId.toString();
    if (!ansByQuestion.has(qId)) ansByQuestion.set(qId, []);
    ansByQuestion.get(qId).push(ans);
  }

  const questionAnalysis = exam.questions.map((eq, idx) => {
    const q = eq.questionId;
    const qAnswers = ansByQuestion.get(q._id.toString()) || [];
    const total = qAnswers.length;
    const correctCount = qAnswers.filter((a) => a.isCorrect === true).length;
    const incorrectCount = qAnswers.filter((a) => a.isCorrect === false).length;
    const unattemptedCount = qAnswers.filter((a) => a.isCorrect === null).length;
    const avgMarks =
      total > 0
        ? round2(qAnswers.reduce((s, a) => s + Number(a.marksAwarded || 0), 0) / total)
        : 0;
    const accuracyRate = total > 0 ? round2((correctCount / total) * 100) : 0;

    return {
      order: eq.order || idx + 1,
      questionId: q._id,
      prompt: q.prompt,
      subject: q.subject,
      topic: q.topic,
      type: q.type,
      difficulty: q.difficulty,
      maxMarks: eq.marks,
      totalResponses: total,
      correctCount,
      incorrectCount,
      unattemptedCount,
      averageMarks: avgMarks,
      accuracyRate,
      needsAttention: total > 0 && accuracyRate < 45,
    };
  });

  res.status(200).json({
    success: true,
    exam: {
      _id: exam._id,
      title: exam.title,
      classId: exam.classId,
      totalMarks: exam.totalMarks,
      passingPercentage: exam.passingPercentage,
      durationMinutes: exam.durationMinutes,
      status: exam.status,
    },
    summary: {
      totalAttempts: attempts.length,
      evaluatedCount: evaluated.length,
      pendingCount,
      inProgressCount,
      highestScore,
      lowestScore,
      averageScore,
      averagePercentage,
      passCount,
      failCount,
      passRate,
      averageCredibility,
    },
    scoreDistribution: buckets.map(({ range, count }) => ({ range, count })),
    outcomeBreakdown: [
      { name: 'Passed', value: passCount },
      { name: 'Failed', value: failCount },
      { name: 'Pending Grading', value: pendingCount },
    ],
    questionAnalysis,
    attempts: attempts.map((a) => ({
      _id: a._id,
      student: a.studentId,
      status: a.status,
      totalScore: a.totalScore,
      maxScore: a.maxScore,
      percentage: a.percentage,
      passed: a.passed,
      credibilityScore: a.credibilityScore,
      tabSwitchCount: a.tabSwitchCount,
      windowBlurCount: a.windowBlurCount,
      copyAttemptCount: a.copyAttemptCount,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
    })),
  });
});

exports.exportExamCsv = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.examId).lean();
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }
  if (
    req.user.role === 'teacher' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied.', 403));
  }

  const attempts = await ExamAttempt.find({ examId: exam._id })
    .populate('studentId', 'name email')
    .sort({ percentage: -1 })
    .lean();

  const headers = [
    'Student Name',
    'Email',
    'Status',
    'Total Score',
    'Max Score',
    'Percentage (%)',
    'Outcome',
    'Credibility Score (%)',
    'Tab Switches',
    'Window Blurs',
    'Copy Attempts',
    'Started At',
    'Submitted At',
  ];

  const rows = attempts.map((a) => [
    a.studentId?.name || 'Unknown',
    a.studentId?.email || '',
    a.status,
    a.totalScore,
    a.maxScore,
    a.percentage,
    a.status === 'evaluated' ? (a.passed ? 'PASS' : 'FAIL') : 'PENDING',
    a.credibilityScore,
    a.tabSwitchCount,
    a.windowBlurCount,
    a.copyAttemptCount,
    a.startedAt ? new Date(a.startedAt).toISOString() : '',
    a.submittedAt ? new Date(a.submittedAt).toISOString() : '',
  ]);

  const csvContent = toCsv(headers, rows);
  const safeSlug = exam.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="exampulse-${safeSlug || exam._id}.csv"`
  );
  res.status(200).send(csvContent);
});
