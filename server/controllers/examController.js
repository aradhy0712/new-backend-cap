const Exam = require('../models/Exam');
const Question = require('../models/Question');
const ClassGroup = require('../models/ClassGroup');
const ExamAttempt = require('../models/ExamAttempt');
const Answer = require('../models/Answer');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../utils/auditLogger');
const { autoSubmitIfExpired } = require('../utils/examScoring');

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const computePhase = (exam, now = new Date()) => {
  if (exam.status === 'draft') return 'draft';
  if (exam.status === 'completed') return 'ended';
  const start = new Date(exam.startWindow);
  const end = new Date(exam.endWindow);
  if (now < start) return 'upcoming';
  if (now > end) return 'ended';
  return 'active';
};

exports.listExams = asyncHandler(async (req, res) => {
  const now = new Date();

  if (req.user.role === 'student') {
    const classId = req.user.classId?._id || req.user.classId;
    if (!classId) {
      return res.status(200).json({ success: true, exams: [] });
    }

    const exams = await Exam.find({
      classId,
      status: { $in: ['published', 'completed'] },
    })
      .select('-questions')
      .populate('classId', 'name code')
      .populate('createdBy', 'name')
      .sort({ startWindow: -1 })
      .lean();

    // Fetch counts of questions cleanly
    const fullCounts = await Exam.find({ _id: { $in: exams.map((e) => e._id) } })
      .select('_id questions')
      .lean();
    const qCountMap = new Map(fullCounts.map((e) => [e._id.toString(), e.questions.length]));

    const rawAttempts = await ExamAttempt.find({
      studentId: req.user._id,
      examId: { $in: exams.map((e) => e._id) },
    });

    // Ensure expired in_progress attempts auto-submit seamlessly
    const attempts = [];
    for (const att of rawAttempts) {
      const { attempt } = await autoSubmitIfExpired(att, req);
      attempts.push(attempt.toObject());
    }
    const attemptMap = new Map(attempts.map((a) => [a.examId.toString(), a]));

    const enriched = exams.map((exam) => {
      const att = attemptMap.get(exam._id.toString()) || null;
      return {
        ...exam,
        questionCount: qCountMap.get(exam._id.toString()) || 0,
        phase: computePhase(exam, now),
        myAttempt: att
          ? {
              _id: att._id,
              status: att.status,
              startedAt: att.startedAt,
              expiresAt: att.expiresAt,
              submittedAt: att.submittedAt,
              totalScore: att.totalScore,
              maxScore: att.maxScore,
              percentage: att.percentage,
              passed: att.passed,
              credibilityScore: att.credibilityScore,
              hasPendingSubjective: att.hasPendingSubjective,
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      count: enriched.length,
      exams: enriched,
    });
  }

  // Teacher / Admin
  const filter = {};
  if (req.user.role === 'teacher') {
    filter.createdBy = req.user._id;
  }
  if (req.query.status && ['draft', 'published', 'completed'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.classId) {
    filter.classId = req.query.classId;
  }

  const exams = await Exam.find(filter)
    .populate('classId', 'name code')
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  const attemptStats = await ExamAttempt.aggregate([
    { $match: { examId: { $in: exams.map((e) => e._id) } } },
    {
      $group: {
        _id: '$examId',
        totalAttempts: { $sum: 1 },
        pendingGrading: {
          $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] },
        },
        evaluatedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'evaluated'] }, 1, 0] },
        },
      },
    },
  ]);

  const statMap = new Map(attemptStats.map((s) => [s._id.toString(), s]));

  const enriched = exams.map((exam) => {
    const st = statMap.get(exam._id.toString()) || {
      totalAttempts: 0,
      pendingGrading: 0,
      evaluatedCount: 0,
    };
    return {
      ...exam,
      questionCount: (exam.questions || []).length,
      phase: computePhase(exam, now),
      stats: st,
    };
  });

  res.status(200).json({
    success: true,
    count: enriched.length,
    exams: enriched,
  });
});

exports.getExam = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  if (req.user.role === 'student') {
    const exam = await Exam.findById(id)
      .populate('classId', 'name code')
      .populate('createdBy', 'name')
      .lean();

    if (!exam) {
      return next(new AppError('Exam not found.', 404));
    }

    const userClassId = (req.user.classId?._id || req.user.classId || '').toString();
    if (exam.classId._id.toString() !== userClassId) {
      return next(new AppError('You are not eligible for this exam.', 403));
    }
    if (exam.status === 'draft') {
      return next(new AppError('This exam is not published yet.', 403));
    }

    let attempt = await ExamAttempt.findOne({ examId: exam._id, studentId: req.user._id });
    if (attempt) {
      const resAuto = await autoSubmitIfExpired(attempt, req);
      attempt = resAuto.attempt;
    }

    // Never expose actual question prompts or options in the pre-exam lobby
    const sanitizedExam = {
      _id: exam._id,
      title: exam.title,
      description: exam.description,
      instructions: exam.instructions,
      durationMinutes: exam.durationMinutes,
      startWindow: exam.startWindow,
      endWindow: exam.endWindow,
      classId: exam.classId,
      passingPercentage: exam.passingPercentage,
      negativeMarkingFactor: exam.negativeMarkingFactor,
      shuffleQuestions: exam.shuffleQuestions,
      status: exam.status,
      totalMarks: exam.totalMarks,
      questionCount: (exam.questions || []).length,
      createdBy: exam.createdBy,
      phase: computePhase(exam),
      myAttempt: attempt
        ? {
            _id: attempt._id,
            status: attempt.status,
            startedAt: attempt.startedAt,
            expiresAt: attempt.expiresAt,
            submittedAt: attempt.submittedAt,
            totalScore: attempt.totalScore,
            maxScore: attempt.maxScore,
            percentage: attempt.percentage,
            passed: attempt.passed,
          }
        : null,
    };

    return res.status(200).json({
      success: true,
      exam: sanitizedExam,
    });
  }

  const exam = await Exam.findById(id)
    .populate('classId', 'name code')
    .populate('createdBy', 'name email')
    .populate('questions.questionId');

  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role === 'teacher' &&
    exam.createdBy._id.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied to this exam.', 403));
  }

  res.status(200).json({
    success: true,
    exam,
  });
});

exports.createExam = asyncHandler(async (req, res, next) => {
  const {
    title,
    description = '',
    instructions,
    durationMinutes,
    startWindow,
    endWindow,
    classId,
    passingPercentage = 40,
    negativeMarkingFactor = 0,
    shuffleQuestions = false,
    shuffleOptions = false,
    status = 'draft',
    questions = [],
  } = req.body;

  const classGroup = await ClassGroup.findById(classId);
  if (!classGroup) {
    return next(new AppError('Target class/batch not found.', 400));
  }

  if (status === 'published' && (!Array.isArray(questions) || questions.length === 0)) {
    return next(new AppError('Add at least one question before publishing an exam.', 400));
  }

  // Verify every questionId exists
  const qIds = questions.map((q) => q.questionId);
  const foundQuestions = await Question.find({ _id: { $in: qIds } }).lean();
  const qMap = new Map(foundQuestions.map((q) => [q._id.toString(), q]));

  const normalizedQuestions = [];
  for (let i = 0; i < questions.length; i += 1) {
    const item = questions[i];
    const qDoc = qMap.get(String(item.questionId));
    if (!qDoc) {
      return next(new AppError(`Question ID ${item.questionId} does not exist.`, 400));
    }
    normalizedQuestions.push({
      questionId: qDoc._id,
      order: Number(item.order || i + 1),
      marks: Number(item.marks || qDoc.marks || 1),
    });
  }

  const exam = await Exam.create({
    title,
    description,
    instructions:
      instructions ||
      '1. Read every question carefully before answering.\n2. Answers are auto-saved continuously.\n3. Tab switches, window blurs, and copy attempts are logged.\n4. The test auto-submits when the timer reaches 00:00.',
    durationMinutes: Number(durationMinutes),
    startWindow,
    endWindow,
    classId: classGroup._id,
    passingPercentage: Number(passingPercentage),
    negativeMarkingFactor: Number(negativeMarkingFactor || 0),
    shuffleQuestions: Boolean(shuffleQuestions),
    shuffleOptions: Boolean(shuffleOptions),
    status: status === 'published' ? 'published' : 'draft',
    questions: normalizedQuestions,
    createdBy: req.user._id,
  });

  if (exam.status === 'published') {
    await logAudit({
      userId: req.user._id,
      examId: exam._id,
      action: 'EXAM_PUBLISHED',
      severity: 'info',
      metadata: { title: exam.title, totalMarks: exam.totalMarks },
      req,
    });
  }

  await exam.populate('classId', 'name code');

  res.status(201).json({
    success: true,
    message: 'Exam created successfully.',
    exam,
  });
});

exports.updateExam = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only edit exams you created.', 403));
  }

  const existingAttempts = await ExamAttempt.countDocuments({ examId: exam._id });

  const {
    title,
    description,
    instructions,
    durationMinutes,
    startWindow,
    endWindow,
    classId,
    passingPercentage,
    negativeMarkingFactor,
    shuffleQuestions,
    shuffleOptions,
    status,
    questions,
  } = req.body;

  if (existingAttempts > 0 && questions !== undefined) {
    return next(
      new AppError(
        'Cannot change exam questions after students have started attempts. Create a new exam instead.',
        409
      )
    );
  }

  if (title !== undefined) exam.title = title;
  if (description !== undefined) exam.description = description;
  if (instructions !== undefined) exam.instructions = instructions;
  if (durationMinutes !== undefined) exam.durationMinutes = Number(durationMinutes);
  if (startWindow !== undefined) exam.startWindow = startWindow;
  if (endWindow !== undefined) exam.endWindow = endWindow;
  if (classId !== undefined) {
    const cls = await ClassGroup.findById(classId);
    if (!cls) return next(new AppError('Target class/batch not found.', 400));
    exam.classId = cls._id;
  }
  if (passingPercentage !== undefined) exam.passingPercentage = Number(passingPercentage);
  if (negativeMarkingFactor !== undefined)
    exam.negativeMarkingFactor = Number(negativeMarkingFactor);
  if (shuffleQuestions !== undefined) exam.shuffleQuestions = Boolean(shuffleQuestions);
  if (shuffleOptions !== undefined) exam.shuffleOptions = Boolean(shuffleOptions);

  if (questions !== undefined) {
    const qIds = questions.map((q) => q.questionId);
    const foundQuestions = await Question.find({ _id: { $in: qIds } }).lean();
    const qMap = new Map(foundQuestions.map((q) => [q._id.toString(), q]));

    const normalizedQuestions = [];
    for (let i = 0; i < questions.length; i += 1) {
      const item = questions[i];
      const qDoc = qMap.get(String(item.questionId));
      if (!qDoc) {
        return next(new AppError(`Question ID ${item.questionId} does not exist.`, 400));
      }
      normalizedQuestions.push({
        questionId: qDoc._id,
        order: Number(item.order || i + 1),
        marks: Number(item.marks || qDoc.marks || 1),
      });
    }
    exam.questions = normalizedQuestions;
  }

  if (status !== undefined) {
    if (status === 'published' && exam.questions.length === 0) {
      return next(new AppError('Cannot publish an exam with zero questions.', 400));
    }
    exam.status = status;
  }

  await exam.save();
  await exam.populate('classId', 'name code');

  res.status(200).json({
    success: true,
    message: 'Exam updated successfully.',
    exam,
  });
});

exports.togglePublishExam = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only modify exams you created.', 403));
  }

  const nextStatus = req.body.status || (exam.status === 'published' ? 'draft' : 'published');
  if (!['draft', 'published', 'completed'].includes(nextStatus)) {
    return next(new AppError('Invalid exam status.', 400));
  }

  if (nextStatus === 'published' && exam.questions.length === 0) {
    return next(new AppError('Add at least one question before publishing this exam.', 400));
  }

  exam.status = nextStatus;
  await exam.save();

  if (nextStatus === 'published') {
    await logAudit({
      userId: req.user._id,
      examId: exam._id,
      action: 'EXAM_PUBLISHED',
      severity: 'info',
      metadata: { title: exam.title },
      req,
    });
  }

  res.status(200).json({
    success: true,
    message: `Exam status changed to ${nextStatus}.`,
    exam,
  });
});

exports.deleteExam = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    exam.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only delete exams you created.', 403));
  }

  const attempts = await ExamAttempt.countDocuments({ examId: exam._id });
  if (attempts > 0) {
    return next(
      new AppError(
        `Cannot delete exam because ${attempts} student attempt(s) exist. Mark it as Completed instead.`,
        409
      )
    );
  }

  await exam.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Exam deleted successfully.',
  });
});

exports.startExam = asyncHandler(async (req, res, next) => {
  const exam = await Exam.findById(req.params.id).populate('questions.questionId');
  if (!exam) {
    return next(new AppError('Exam not found.', 404));
  }

  const userClassId = (req.user.classId?._id || req.user.classId || '').toString();
  if (!userClassId || exam.classId.toString() !== userClassId) {
    return next(new AppError('You are not enrolled in the eligible batch for this exam.', 403));
  }

  if (exam.status !== 'published') {
    return next(new AppError('This exam is not currently open for attempts.', 403));
  }

  const existing = await ExamAttempt.findOne({
    examId: exam._id,
    studentId: req.user._id,
  });

  if (existing) {
    if (existing.status === 'in_progress') {
      const { attempt, autoSubmitted } = await autoSubmitIfExpired(existing, req);
      if (autoSubmitted) {
        return res.status(409).json({
          success: false,
          code: 'ATTEMPT_EXPIRED',
          attemptId: attempt._id,
          message: 'Your exam time has expired and the attempt was automatically submitted.',
        });
      }
      return res.status(200).json({
        success: true,
        resumed: true,
        attemptId: attempt._id,
        message: 'Resuming your active exam session.',
      });
    }

    return res.status(409).json({
      success: false,
      code: 'ALREADY_SUBMITTED',
      attemptId: existing._id,
      message: 'You have already submitted this exam.',
    });
  }

  const now = new Date();
  if (now < new Date(exam.startWindow)) {
    return next(new AppError('This exam has not started yet.', 403));
  }
  if (now > new Date(exam.endWindow)) {
    return next(new AppError('The availability window for this exam has closed.', 403));
  }
  if (!exam.questions || exam.questions.length === 0) {
    return next(new AppError('This exam contains no questions.', 400));
  }

  const sortedQuestions = [...exam.questions].sort((a, b) => a.order - b.order);
  const orderedQuestionItems = exam.shuffleQuestions
    ? shuffleArray(sortedQuestions)
    : sortedQuestions;

  const questionOrder = orderedQuestionItems.map((q) => q.questionId._id);
  const optionOrderMap = {};

  if (exam.shuffleOptions) {
    for (const item of orderedQuestionItems) {
      const q = item.questionId;
      if (q && q.type === 'mcq' && Array.isArray(q.options)) {
        optionOrderMap[q._id.toString()] = shuffleArray(
          q.options.map((o) => o._id.toString())
        );
      }
    }
  }

  const startedAt = now;
  const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60 * 1000);

  const attempt = await ExamAttempt.create({
    examId: exam._id,
    studentId: req.user._id,
    startedAt,
    expiresAt,
    status: 'in_progress',
    questionOrder,
    optionOrderMap,
    maxScore: exam.totalMarks,
  });

  // Pre-create blank Answer documents for every question
  const answerDocs = orderedQuestionItems.map((item, idx) => ({
    attemptId: attempt._id,
    questionId: item.questionId._id,
    maxMarks: item.marks,
    isVisited: idx === 0,
  }));
  await Answer.insertMany(answerDocs);

  await logAudit({
    userId: req.user._id,
    examId: exam._id,
    attemptId: attempt._id,
    action: 'EXAM_STARTED',
    severity: 'info',
    metadata: {
      durationMinutes: exam.durationMinutes,
      expiresAt,
    },
    req,
  });

  res.status(201).json({
    success: true,
    resumed: false,
    attemptId: attempt._id,
    message: 'Exam started. Good luck!',
  });
});
