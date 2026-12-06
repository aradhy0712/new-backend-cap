const ExamAttempt = require('../models/ExamAttempt');
const Answer = require('../models/Answer');
const Exam = require('../models/Exam');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');
const {
  round2,
  finalizeAttempt,
  autoSubmitIfExpired,
  computeCredibilityScore,
} = require('../utils/examScoring');

exports.getMyAttempts = asyncHandler(async (req, res) => {
  const rawAttempts = await ExamAttempt.find({ studentId: req.user._id })
    .populate({
      path: 'examId',
      select: 'title durationMinutes totalMarks passingPercentage classId startWindow endWindow',
      populate: { path: 'classId', select: 'name code' },
    })
    .sort({ createdAt: -1 });

  const attempts = [];
  for (const att of rawAttempts) {
    const { attempt } = await autoSubmitIfExpired(att, req);
    attempts.push(attempt);
  }

  res.status(200).json({
    success: true,
    count: attempts.length,
    attempts,
  });
});

exports.getGradingQueue = asyncHandler(async (req, res) => {
  const { status = 'submitted', examId } = req.query;

  let examFilter = {};
  if (req.user.role === 'teacher') {
    const teacherExams = await Exam.find({ createdBy: req.user._id }).select('_id').lean();
    examFilter = { $in: teacherExams.map((e) => e._id) };
  }

  const query = {};
  if (examId) {
    query.examId = examId;
  } else if (req.user.role === 'teacher') {
    query.examId = examFilter;
  }

  if (status && status !== 'all') {
    query.status = status;
  } else {
    query.status = { $in: ['submitted', 'evaluated'] };
  }

  const attempts = await ExamAttempt.find(query)
    .populate('studentId', 'name email classId')
    .populate({
      path: 'examId',
      select: 'title totalMarks passingPercentage classId durationMinutes',
      populate: { path: 'classId', select: 'name code' },
    })
    .sort({ submittedAt: -1, createdAt: -1 })
    .lean();

  // Attach count of ungraded subjective answers per attempt
  const answerCounts = await Answer.aggregate([
    {
      $match: {
        attemptId: { $in: attempts.map((a) => a._id) },
        isGraded: false,
      },
    },
    { $group: { _id: '$attemptId', pendingCount: { $sum: 1 } } },
  ]);
  const pendingMap = new Map(answerCounts.map((c) => [c._id.toString(), c.pendingCount]));

  const enriched = attempts.map((a) => ({
    ...a,
    pendingSubjectiveCount: pendingMap.get(a._id.toString()) || 0,
  }));

  res.status(200).json({
    success: true,
    count: enriched.length,
    attempts: enriched,
  });
});

exports.getAttemptById = asyncHandler(async (req, res, next) => {
  let attempt = await ExamAttempt.findById(req.params.id)
    .populate('studentId', 'name email')
    .populate('examId');

  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }

  const exam = await Exam.findById(attempt.examId._id)
    .populate('classId', 'name code')
    .populate('questions.questionId');

  if (!exam) {
    return next(new AppError('Associated exam not found.', 404));
  }

  // Ownership / RBAC checks
  if (req.user.role === 'student') {
    if (attempt.studentId._id.toString() !== req.user._id.toString()) {
      return next(new AppError('Access denied to this attempt.', 403));
    }
    const autoRes = await autoSubmitIfExpired(attempt, req);
    attempt = autoRes.attempt;

    if (attempt.status !== 'in_progress') {
      return res.status(200).json({
        success: true,
        alreadySubmitted: true,
        attempt: {
          _id: attempt._id,
          status: attempt.status,
          submittedAt: attempt.submittedAt,
          examId: exam._id,
          examTitle: exam.title,
        },
      });
    }

    const answers = await Answer.find({ attemptId: attempt._id }).lean();
    const answerMap = new Map(answers.map((a) => [a.questionId.toString(), a]));

    const examQuestionMap = new Map(
      exam.questions.map((eq) => [eq.questionId._id.toString(), eq])
    );

    const orderedIds =
      attempt.questionOrder && attempt.questionOrder.length > 0
        ? attempt.questionOrder.map((id) => id.toString())
        : exam.questions.map((eq) => eq.questionId._id.toString());

    const questionsForRunner = orderedIds
      .map((qIdStr, idx) => {
        const eq = examQuestionMap.get(qIdStr);
        if (!eq || !eq.questionId) return null;
        const q = eq.questionId;

        let sanitizedOptions = [];
        if (q.type === 'mcq') {
          const rawOpts = q.options.map((o) => ({ _id: o._id.toString(), text: o.text }));
          const customOrder = attempt.optionOrderMap?.get(qIdStr);
          if (Array.isArray(customOrder) && customOrder.length === rawOpts.length) {
            const optMap = new Map(rawOpts.map((o) => [o._id, o]));
            sanitizedOptions = customOrder.map((oid) => optMap.get(oid)).filter(Boolean);
          } else {
            sanitizedOptions = rawOpts;
          }
        } else if (q.type === 'true_false') {
          sanitizedOptions = [
            { _id: 'True', text: 'True' },
            { _id: 'False', text: 'False' },
          ];
        }

        const ans = answerMap.get(qIdStr);

        return {
          index: idx,
          questionId: q._id,
          subject: q.subject,
          topic: q.topic,
          type: q.type,
          allowMultiple: q.allowMultiple,
          prompt: q.prompt,
          difficulty: q.difficulty,
          marks: eq.marks,
          options: sanitizedOptions,
          answer: ans
            ? {
                _id: ans._id,
                selectedOptions: ans.selectedOptions || [],
                textResponse: ans.textResponse || '',
                isMarkedForReview: Boolean(ans.isMarkedForReview),
                isVisited: Boolean(ans.isVisited),
              }
            : {
                selectedOptions: [],
                textResponse: '',
                isMarkedForReview: false,
                isVisited: idx === 0,
              },
        };
      })
      .filter(Boolean);

    const remainingSeconds = Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
    );

    return res.status(200).json({
      success: true,
      alreadySubmitted: false,
      serverNow: new Date(),
      remainingSeconds,
      attempt: {
        _id: attempt._id,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        credibilityScore: attempt.credibilityScore,
        tabSwitchCount: attempt.tabSwitchCount,
        windowBlurCount: attempt.windowBlurCount,
        copyAttemptCount: attempt.copyAttemptCount,
      },
      exam: {
        _id: exam._id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        negativeMarkingFactor: exam.negativeMarkingFactor,
        passingPercentage: exam.passingPercentage,
        classId: exam.classId,
      },
      questions: questionsForRunner,
    });
  }

  // Teacher / Admin evaluation detail view
  if (
    req.user.role === 'teacher' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to evaluate this exam attempt.', 403));
  }

  const [answers, auditEvents] = await Promise.all([
    Answer.find({ attemptId: attempt._id }).lean(),
    AuditLog.find({ attemptId: attempt._id }).sort({ timestamp: 1 }).lean(),
  ]);
  const answerMap = new Map(answers.map((a) => [a.questionId.toString(), a]));

  const items = exam.questions.map((eq, idx) => {
    const q = eq.questionId;
    const ans = answerMap.get(q._id.toString()) || null;
    return {
      order: eq.order || idx + 1,
      questionId: q._id,
      subject: q.subject,
      topic: q.topic,
      type: q.type,
      allowMultiple: q.allowMultiple,
      prompt: q.prompt,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      maxMarks: eq.marks,
      answer: ans,
    };
  });

  res.status(200).json({
    success: true,
    attempt,
    exam: {
      _id: exam._id,
      title: exam.title,
      totalMarks: exam.totalMarks,
      passingPercentage: exam.passingPercentage,
      negativeMarkingFactor: exam.negativeMarkingFactor,
      classId: exam.classId,
    },
    items,
    auditEvents,
  });
});

exports.saveAnswer = asyncHandler(async (req, res, next) => {
  const attempt = await ExamAttempt.findById(req.params.id);
  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }
  if (attempt.studentId.toString() !== req.user._id.toString()) {
    return next(new AppError('Access denied.', 403));
  }

  const { attempt: checkedAttempt, autoSubmitted } = await autoSubmitIfExpired(attempt, req);
  if (autoSubmitted || checkedAttempt.status !== 'in_progress') {
    return res.status(409).json({
      success: false,
      code: 'ATTEMPT_CLOSED',
      autoSubmitted: true,
      attemptId: checkedAttempt._id,
      message: 'Exam session has closed and was submitted.',
    });
  }

  const {
    questionId,
    selectedOptions = [],
    textResponse = '',
    isMarkedForReview = false,
    isVisited = true,
  } = req.body;

  if (!questionId) {
    return next(new AppError('questionId is required.', 400));
  }

  const answer = await Answer.findOneAndUpdate(
    { attemptId: checkedAttempt._id, questionId },
    {
      $set: {
        selectedOptions: Array.isArray(selectedOptions) ? selectedOptions : [],
        textResponse: String(textResponse || ''),
        isMarkedForReview: Boolean(isMarkedForReview),
        isVisited: Boolean(isVisited),
      },
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    answer,
  });
});

exports.recordIntegrityEvent = asyncHandler(async (req, res, next) => {
  const attempt = await ExamAttempt.findById(req.params.id);
  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }
  if (attempt.studentId.toString() !== req.user._id.toString()) {
    return next(new AppError('Access denied.', 403));
  }
  if (attempt.status !== 'in_progress') {
    return res.status(200).json({
      success: true,
      ignored: true,
      credibilityScore: attempt.credibilityScore,
    });
  }

  const { type, details = {} } = req.body;
  if (!['TAB_SWITCH', 'WINDOW_BLUR', 'COPY_ATTEMPT'].includes(type)) {
    return next(new AppError('Invalid integrity event type.', 400));
  }

  if (type === 'TAB_SWITCH') attempt.tabSwitchCount += 1;
  if (type === 'WINDOW_BLUR') attempt.windowBlurCount += 1;
  if (type === 'COPY_ATTEMPT') attempt.copyAttemptCount += 1;

  attempt.credibilityScore = computeCredibilityScore(attempt);
  await attempt.save();

  await logAudit({
    userId: req.user._id,
    examId: attempt.examId,
    attemptId: attempt._id,
    action: type,
    severity: attempt.credibilityScore < 60 ? 'critical' : 'warning',
    metadata: {
      ...details,
      credibilityScore: attempt.credibilityScore,
      tabSwitchCount: attempt.tabSwitchCount,
      windowBlurCount: attempt.windowBlurCount,
      copyAttemptCount: attempt.copyAttemptCount,
    },
    req,
  });

  res.status(200).json({
    success: true,
    credibilityScore: attempt.credibilityScore,
    tabSwitchCount: attempt.tabSwitchCount,
    windowBlurCount: attempt.windowBlurCount,
    copyAttemptCount: attempt.copyAttemptCount,
  });
});

exports.submitAttempt = asyncHandler(async (req, res, next) => {
  const attempt = await ExamAttempt.findById(req.params.id);
  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }
  if (attempt.studentId.toString() !== req.user._id.toString()) {
    return next(new AppError('Access denied.', 403));
  }

  if (attempt.status !== 'in_progress') {
    return res.status(200).json({
      success: true,
      alreadySubmitted: true,
      attempt,
    });
  }

  const reason =
    req.body?.reason === 'AUTO_SUBMITTED' ? 'AUTO_SUBMITTED' : 'MANUAL_SUBMITTED';

  const finalized = await finalizeAttempt(attempt, { reason, req });

  res.status(200).json({
    success: true,
    message:
      reason === 'AUTO_SUBMITTED'
        ? 'Time expired — exam auto-submitted successfully.'
        : 'Exam submitted successfully.',
    attempt: finalized,
  });
});

exports.getAttemptResult = asyncHandler(async (req, res, next) => {
  let attempt = await ExamAttempt.findById(req.params.id)
    .populate('studentId', 'name email classId')
    .populate('evaluatedBy', 'name email');

  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }

  if (attempt.status === 'in_progress') {
    const autoRes = await autoSubmitIfExpired(attempt, req);
    attempt = autoRes.attempt;
    if (attempt.status === 'in_progress') {
      return next(
        new AppError('Results are not available until the exam attempt is submitted.', 403)
      );
    }
  }

  const exam = await Exam.findById(attempt.examId)
    .populate('classId', 'name code')
    .populate('questions.questionId')
    .populate('createdBy', 'name email');

  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role === 'student' &&
    attempt.studentId._id.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to another student result.', 403));
  }

  if (
    req.user.role === 'teacher' &&
    exam.createdBy._id.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to this exam result.', 403));
  }

  const answers = await Answer.find({ attemptId: attempt._id }).lean();
  const answerMap = new Map(answers.map((a) => [a.questionId.toString(), a]));

  const breakdown = exam.questions.map((eq, idx) => {
    const q = eq.questionId;
    const ans = answerMap.get(q._id.toString()) || {};
    return {
      order: eq.order || idx + 1,
      questionId: q._id,
      subject: q.subject,
      topic: q.topic,
      type: q.type,
      allowMultiple: q.allowMultiple,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      maxMarks: eq.marks,
      selectedOptions: ans.selectedOptions || [],
      textResponse: ans.textResponse || '',
      isCorrect: ans.isCorrect !== undefined ? ans.isCorrect : null,
      marksAwarded: ans.marksAwarded || 0,
      teacherFeedback: ans.teacherFeedback || '',
      isGraded: Boolean(ans.isGraded),
    };
  });

  const timeTakenSeconds =
    attempt.submittedAt && attempt.startedAt
      ? Math.max(
          0,
          Math.floor(
            (new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) /
              1000
          )
        )
      : 0;

  res.status(200).json({
    success: true,
    attempt,
    timeTakenSeconds,
    exam: {
      _id: exam._id,
      title: exam.title,
      durationMinutes: exam.durationMinutes,
      totalMarks: exam.totalMarks,
      passingPercentage: exam.passingPercentage,
      negativeMarkingFactor: exam.negativeMarkingFactor,
      classId: exam.classId,
      createdBy: exam.createdBy,
    },
    breakdown,
  });
});

exports.evaluateAttempt = asyncHandler(async (req, res, next) => {
  const attempt = await ExamAttempt.findById(req.params.id);
  if (!attempt) {
    return next(new AppError('Exam attempt not found.', 404));
  }

  if (attempt.status === 'in_progress') {
    return next(new AppError('Cannot evaluate an exam while it is still in progress.', 400));
  }

  const exam = await Exam.findById(attempt.examId);
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role === 'teacher' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only evaluate attempts for exams you created.', 403));
  }

  const { grades = [] } = req.body;
  if (!Array.isArray(grades)) {
    return next(new AppError('grades must be an array.', 400));
  }

  const answers = await Answer.find({ attemptId: attempt._id });
  const answerById = new Map(answers.map((a) => [a._id.toString(), a]));

  for (const item of grades) {
    const ans = answerById.get(String(item.answerId));
    if (!ans) {
      return next(new AppError(`Answer ${item.answerId} not found in this attempt.`, 404));
    }
    const award = Number(item.marksAwarded);
    if (Number.isNaN(award) || award < 0 || award > ans.maxMarks) {
      return next(
        new AppError(
          `Marks awarded (${item.marksAwarded}) must be between 0 and ${ans.maxMarks}.`,
          400
        )
      );
    }

    ans.marksAwarded = round2(award);
    ans.teacherFeedback = String(item.teacherFeedback || '').trim();
    ans.isGraded = true;
    ans.isCorrect = award > 0;
    await ans.save();
  }

  // Recompute total score across all answers
  const allAnswers = await Answer.find({ attemptId: attempt._id }).lean();
  const totalScore = round2(allAnswers.reduce((s, a) => s + Number(a.marksAwarded || 0), 0));
  const maxScore = round2(allAnswers.reduce((s, a) => s + Number(a.maxMarks || 0), 0));
  const percentage =
    maxScore > 0 ? Math.max(0, round2((totalScore / maxScore) * 100)) : 0;
  const stillPending = allAnswers.some((a) => !a.isGraded);

  attempt.totalScore = totalScore;
  attempt.maxScore = maxScore;
  attempt.percentage = percentage;
  attempt.hasPendingSubjective = stillPending;
  attempt.status = stillPending ? 'submitted' : 'evaluated';
  attempt.passed = !stillPending ? percentage >= exam.passingPercentage : false;
  attempt.evaluatedBy = req.user._id;
  attempt.evaluatedAt = new Date();
  await attempt.save();

  await logAudit({
    userId: req.user._id,
    examId: exam._id,
    attemptId: attempt._id,
    action: 'EVALUATED',
    severity: 'info',
    metadata: {
      studentId: attempt.studentId,
      totalScore,
      maxScore,
      percentage,
      passed: attempt.passed,
    },
    req,
  });

  res.status(200).json({
    success: true,
    message: 'Evaluation saved and score finalized.',
    attempt,
  });
});
