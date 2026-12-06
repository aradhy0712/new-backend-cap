const express = require('express');
const {
  listExams,
  getExam,
  createExam,
  updateExam,
  togglePublishExam,
  deleteExam,
  startExam,
} = require('../controllers/examController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', listExams);
router.get('/:id', getExam);

router.post('/', authorize('teacher', 'admin'), createExam);
router.put('/:id', authorize('teacher', 'admin'), updateExam);
router.patch('/:id/publish', authorize('teacher', 'admin'), togglePublishExam);
router.delete('/:id', authorize('teacher', 'admin'), deleteExam);

router.post('/:id/start', authorize('student'), startExam);

module.exports = router;
