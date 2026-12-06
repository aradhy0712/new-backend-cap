const Question = require('../models/Question');
const Exam = require('../models/Exam');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getQuestionsMeta = asyncHandler(async (req, res) => {
  const [subjects, topics, typeStats] = await Promise.all([
    Question.distinct('subject'),
    Question.distinct('topic'),
    Question.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
  ]);

  res.status(200).json({
    success: true,
    subjects: subjects.sort(),
    topics: topics.sort(),
    typeStats,
  });
});

exports.listQuestions = asyncHandler(async (req, res) => {
  const { subject, topic, type, difficulty, search, mine } = req.query;
  const filter = {};

  if (subject) filter.subject = subject;
  if (topic) filter.topic = topic;
  if (type && ['mcq', 'true_false', 'short_answer'].includes(type)) filter.type = type;
  if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) filter.difficulty = difficulty;
  if (mine === 'true') filter.createdBy = req.user._id;
  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    filter.$or = [{ prompt: regex }, { topic: regex }, { subject: regex }];
  }

  const questions = await Question.find(filter)
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: questions.length,
    questions,
  });
});

exports.getQuestion = asyncHandler(async (req, res, next) => {
  const question = await Question.findById(req.params.id).populate('createdBy', 'name email');
  if (!question) {
    return next(new AppError('Question not found.', 404));
  }
  res.status(200).json({
    success: true,
    question,
  });
});

exports.createQuestion = asyncHandler(async (req, res) => {
  const {
    subject,
    topic,
    type,
    allowMultiple = false,
    prompt,
    options = [],
    correctAnswer = '',
    explanation = '',
    marks = 1,
    difficulty = 'Medium',
  } = req.body;

  const question = await Question.create({
    subject,
    topic,
    type,
    allowMultiple: Boolean(allowMultiple),
    prompt,
    options,
    correctAnswer,
    explanation,
    marks: Number(marks),
    difficulty,
    createdBy: req.user._id,
  });

  await question.populate('createdBy', 'name email');

  res.status(201).json({
    success: true,
    message: 'Question created successfully.',
    question,
  });
});

exports.updateQuestion = asyncHandler(async (req, res, next) => {
  const question = await Question.findById(req.params.id);
  if (!question) {
    return next(new AppError('Question not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    question.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only edit questions you created.', 403));
  }

  const fields = [
    'subject',
    'topic',
    'type',
    'allowMultiple',
    'prompt',
    'options',
    'correctAnswer',
    'explanation',
    'marks',
    'difficulty',
  ];

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      question[field] = req.body[field];
    }
  }

  await question.save();
  await question.populate('createdBy', 'name email');

  res.status(200).json({
    success: true,
    message: 'Question updated successfully.',
    question,
  });
});

exports.deleteQuestion = asyncHandler(async (req, res, next) => {
  const question = await Question.findById(req.params.id);
  if (!question) {
    return next(new AppError('Question not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    question.createdBy.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only delete questions you created.', 403));
  }

  const referencingExams = await Exam.find({ 'questions.questionId': question._id })
    .select('title status')
    .lean();

  if (referencingExams.length > 0) {
    const names = referencingExams.map((e) => e.title).slice(0, 3).join(', ');
    return next(
      new AppError(
        `Cannot delete question because it is used in existing exam(s): ${names}. Remove it from those exams first.`,
        409
      )
    );
  }

  await question.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Question deleted from bank.',
  });
});
