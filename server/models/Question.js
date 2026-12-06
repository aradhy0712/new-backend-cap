const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, 'Option text is required'],
    trim: true,
  },
  isCorrect: {
    type: Boolean,
    default: false,
  },
});

const questionSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      maxlength: [80, 'Subject cannot exceed 80 characters'],
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
      maxlength: [100, 'Topic cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: ['mcq', 'true_false', 'short_answer'],
      required: [true, 'Question type is required'],
    },
    allowMultiple: {
      type: Boolean,
      default: false,
    },
    prompt: {
      type: String,
      required: [true, 'Question prompt is required'],
      trim: true,
      minlength: [5, 'Question prompt must be at least 5 characters'],
    },
    options: {
      type: [optionSchema],
      default: [],
    },
    correctAnswer: {
      type: String,
      default: '',
      trim: true,
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
    },
    marks: {
      type: Number,
      required: [true, 'Marks are required'],
      min: [0.5, 'Marks must be at least 0.5'],
      max: [100, 'Marks cannot exceed 100'],
      default: 1,
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium',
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

questionSchema.index({ subject: 1, topic: 1, type: 1, difficulty: 1 });

questionSchema.pre('validate', function (next) {
  if (this.type === 'mcq') {
    if (!Array.isArray(this.options) || this.options.length < 2) {
      return next(new Error('MCQ questions must have at least 2 options'));
    }
    const correctOptions = this.options.filter((opt) => opt.isCorrect);
    if (correctOptions.length === 0) {
      return next(new Error('MCQ questions must mark at least one correct option'));
    }
    if (!this.allowMultiple && correctOptions.length > 1) {
      return next(
        new Error('Single-choice MCQ can only have 1 correct option (enable allowMultiple for multi-select)')
      );
    }
    this.correctAnswer = correctOptions.map((o) => o.text).join(', ');
  } else if (this.type === 'true_false') {
    const normalized = String(this.correctAnswer || '').trim().toLowerCase();
    if (normalized !== 'true' && normalized !== 'false') {
      return next(new Error('True/False questions must specify "True" or "False" as correctAnswer'));
    }
    const canonical = normalized === 'true' ? 'True' : 'False';
    this.correctAnswer = canonical;
    this.allowMultiple = false;
    this.options = [
      { text: 'True', isCorrect: canonical === 'True' },
      { text: 'False', isCorrect: canonical === 'False' },
    ];
  } else if (this.type === 'short_answer') {
    this.allowMultiple = false;
    this.options = [];
  }
  next();
});

module.exports = mongoose.model('Question', questionSchema);
