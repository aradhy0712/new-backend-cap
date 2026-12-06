const ExamAttempt = require('../models/ExamAttempt');
const Answer = require('../models/Answer');
const Exam = require('../models/Exam');
const { logAudit } = require('./auditLogger');

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/**
 * Evaluates a single objective answer (MCQ or True/False) against the Question definition.
 */
function gradeObjectiveAnswer(question, answerDoc, maxMarks, negativeMarkingFactor = 0) {
  const selected = Array.isArray(answerDoc.selectedOptions)
    ? answerDoc.selectedOptions.map((s) => String(s).trim()).filter(Boolean)
    : [];

  if (selected.length === 0) {
    return {
      isCorrect: null,
      marksAwarded: 0,
      isGraded: true,
    };
  }

  let isMatch = false;

  if (question.type === 'mcq') {
    const correctIds = question.options
      .filter((opt) => opt.isCorrect)
      .map((opt) => opt._id.toString());
    const correctTexts = question.options
      .filter((opt) => opt.isCorrect)
      .map((opt) => opt.text.trim().toLowerCase());

    const uniqueSelected = [...new Set(selected)];
    const matchesById =
      uniqueSelected.length === correctIds.length &&
      uniqueSelected.every((val) => correctIds.includes(val));

    const matchesByText =
      uniqueSelected.length === correctTexts.length &&
      uniqueSelected.every((val) => correctTexts.includes(val.toLowerCase()));

    isMatch = matchesById || matchesByText;
  } else if (question.type === 'true_false') {
    const chosen = selected[0].toLowerCase();
    const expected = String(question.correctAnswer || '').trim().toLowerCase();
    // Accept either 'true'/'false' text or matching option _id
    const matchingOpt = question.options.find((o) => o._id.toString() === selected[0]);
    const normalizedChosen = matchingOpt ? matchingOpt.text.trim().toLowerCase() : chosen;
    isMatch = normalizedChosen === expected;
  }

  if (isMatch) {
    return {
      isCorrect: true,
      marksAwarded: round2(maxMarks),
      isGraded: true,
    };
  }

  const penalty =
    negativeMarkingFactor > 0 ? -round2(maxMarks * Number(negativeMarkingFactor)) : 0;

  return {
    isCorrect: false,
    marksAwarded: penalty,
    isGraded: true,
  };
}

/**
 * Finalizes an attempt (manual or auto-submit), auto-grades objective questions,
 * calculates score totals, and marks status as 'submitted' (pending subjective) or 'evaluated'.
 */
async function finalizeAttempt(attempt, { reason = 'MANUAL_SUBMITTED', req = null } = {}) {
  if (attempt.status !== 'in_progress') {
    return attempt;
  }

  const exam = await Exam.findById(attempt.examId).populate('questions.questionId');
  if (!exam) {
    throw new Error('Exam associated with attempt not found');
  }

  const answers = await Answer.find({ attemptId: attempt._id });
  const answerMap = new Map(answers.map((a) => [a.questionId.toString(), a]));

  let totalScore = 0;
  let maxScore = 0;
  let hasSubjective = false;

  const bulkOps = [];

  for (const eq of exam.questions) {
    const q = eq.questionId;
    if (!q) continue;

    const qIdStr = q._id.toString();
    const qMaxMarks = Number(eq.marks || q.marks || 1);
    maxScore += qMaxMarks;

    let ans = answerMap.get(qIdStr);
    if (!ans) {
      ans = await Answer.create({
        attemptId: attempt._id,
        questionId: q._id,
        maxMarks: qMaxMarks,
      });
    }

    if (q.type === 'short_answer') {
      hasSubjective = true;
      bulkOps.push({
        updateOne: {
          filter: { _id: ans._id },
          update: {
            $set: {
              maxMarks: qMaxMarks,
              isGraded: false,
              isCorrect: null,
              marksAwarded: 0,
            },
          },
        },
      });
    } else {
      const result = gradeObjectiveAnswer(
        q,
        ans,
        qMaxMarks,
        exam.negativeMarkingFactor || 0
      );
      totalScore += result.marksAwarded;
      bulkOps.push({
        updateOne: {
          filter: { _id: ans._id },
          update: {
            $set: {
              maxMarks: qMaxMarks,
              isCorrect: result.isCorrect,
              marksAwarded: result.marksAwarded,
              isGraded: true,
            },
          },
        },
      });
    }
  }

  if (bulkOps.length > 0) {
    await Answer.bulkWrite(bulkOps);
  }

  const roundedTotal = round2(totalScore);
  const roundedMax = round2(maxScore);
  const percentage =
    roundedMax > 0 ? Math.max(0, round2((roundedTotal / roundedMax) * 100)) : 0;

  attempt.submittedAt = new Date();
  attempt.totalScore = roundedTotal;
  attempt.maxScore = roundedMax;
  attempt.percentage = percentage;
  attempt.hasPendingSubjective = hasSubjective;
  attempt.status = hasSubjective ? 'submitted' : 'evaluated';
  attempt.passed = !hasSubjective ? percentage >= exam.passingPercentage : false;
  if (!hasSubjective) {
    attempt.evaluatedAt = new Date();
  }

  await attempt.save();

  await logAudit({
    userId: attempt.studentId,
    examId: attempt.examId,
    attemptId: attempt._id,
    action: reason === 'AUTO_SUBMITTED' ? 'AUTO_SUBMITTED' : 'MANUAL_SUBMITTED',
    severity: reason === 'AUTO_SUBMITTED' ? 'warning' : 'info',
    metadata: {
      totalScore: roundedTotal,
      maxScore: roundedMax,
      hasPendingSubjective: hasSubjective,
      credibilityScore: attempt.credibilityScore,
    },
    req,
  });

  return attempt;
}

/**
 * Checks if an in_progress attempt has passed its server expiration window (+5s grace)
 * and auto-submits it if expired.
 */
async function autoSubmitIfExpired(attempt, req = null) {
  if (!attempt || attempt.status !== 'in_progress') {
    return { attempt, autoSubmitted: false };
  }
  const now = Date.now();
  const expiresMs = new Date(attempt.expiresAt).getTime();
  if (now >= expiresMs) {
    const finalized = await finalizeAttempt(attempt, {
      reason: 'AUTO_SUBMITTED',
      req,
    });
    return { attempt: finalized, autoSubmitted: true };
  }
  return { attempt, autoSubmitted: false };
}

function computeCredibilityScore({ tabSwitchCount = 0, windowBlurCount = 0, copyAttemptCount = 0 }) {
  const penalty = tabSwitchCount * 10 + windowBlurCount * 5 + copyAttemptCount * 7;
  return Math.max(0, Math.min(100, 100 - penalty));
}

module.exports = {
  round2,
  gradeObjectiveAnswer,
  finalizeAttempt,
  autoSubmitIfExpired,
  computeCredibilityScore,
};
