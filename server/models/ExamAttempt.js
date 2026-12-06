const mongoose = require('mongoose');

const examAttemptSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'evaluated'],
      default: 'in_progress',
    },
    questionOrder: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
      },
    ],
    optionOrderMap: {
      type: Map,
      of: [String],
      default: {},
    },
    totalScore: {
      type: Number,
      default: 0,
    },
    maxScore: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    passed: {
      type: Boolean,
      default: false,
    },
    credibilityScore: {
      type: Number,
      default: 100,
      min: 0,
      max: 100,
    },
    tabSwitchCount: {
      type: Number,
      default: 0,
    },
    windowBlurCount: {
      type: Number,
      default: 0,
    },
    copyAttemptCount: {
      type: Number,
      default: 0,
    },
    hasPendingSubjective: {
      type: Boolean,
      default: false,
    },
    evaluatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    evaluatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

examAttemptSchema.index({ examId: 1, studentId: 1 }, { unique: true });
examAttemptSchema.index({ status: 1, examId: 1 });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema);
