const express = require('express');
const {
  getMyAttempts,
  getGradingQueue,
  getAttemptById,
  saveAnswer,
  recordIntegrityEvent,
  submitAttempt,
  getAttemptResult,
  evaluateAttempt,
} = require('../controllers/attemptController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.get('/my', authorize('student'), getMyAttempts);
router.get('/grading-queue', authorize('teacher', 'admin'), getGradingQueue);

router.get('/:id', getAttemptById);
router.patch('/:id/answer', authorize('student'), saveAnswer);
router.post('/:id/integrity', authorize('student'), recordIntegrityEvent);
router.post('/:id/submit', authorize('student'), submitAttempt);
router.get('/:id/result', getAttemptResult);
router.post('/:id/evaluate', authorize('teacher', 'admin'), evaluateAttempt);

module.exports = router;
