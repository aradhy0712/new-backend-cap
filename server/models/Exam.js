const mongoose = require('mongoose');

const examQuestionSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    marks: {
      type: Number,
      required: true,
      min: 0.5,
    },
  },
  { _id: false }
);

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Exam title is required'],
      trim: true,
      minlength: [3, 'Exam title must be at least 3 characters'],
      maxlength: [160, 'Exam title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    instructions: {
      type: String,
      required: [true, 'Exam instructions are required'],
      default:
        '1. Read every question carefully before responding.\n2. Your answers are auto-saved continuously to the server.\n3. Tab switches, window blurs, and copy attempts are logged for integrity verification.\n4. The exam will auto-submit automatically when the countdown timer expires.',
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [1, 'Duration must be at least 1 minute'],
      max: [360, 'Duration cannot exceed 360 minutes'],
    },
    startWindow: {
      type: Date,
      required: [true, 'Start window is required'],
    },
    endWindow: {
      type: Date,
      required: [true, 'End window is required'],
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassGroup',
      required: [true, 'Target class/batch is required'],
    },
    passingPercentage: {
      type: Number,
      required: true,
      min: [0, 'Passing percentage cannot be negative'],
      max: [100, 'Passing percentage cannot exceed 100'],
      default: 40,
    },
    negativeMarkingFactor: {
      type: Number,
      min: [0, 'Negative marking factor cannot be negative'],
      max: [1, 'Negative marking factor cannot exceed 1'],
      default: 0,
    },
    shuffleQuestions: {
      type: Boolean,
      default: false,
    },
    shuffleOptions: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'completed'],
      default: 'draft',
    },
    questions: {
      type: [examQuestionSchema],
      default: [],
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

examSchema.index({ classId: 1, status: 1, startWindow: 1, endWindow: 1 });

examSchema.pre('validate', function (next) {
  if (this.startWindow && this.endWindow && new Date(this.endWindow) <= new Date(this.startWindow)) {
    return next(new Error('End window must be after start window'));
  }
  this.totalMarks = (this.questions || []).reduce((sum, q) => sum + Number(q.marks || 0), 0);
  next();
});

module.exports = mongoose.model('Exam', examSchema);
