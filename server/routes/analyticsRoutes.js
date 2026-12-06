const express = require('express');
const {
  getOverview,
  getStudentAnalytics,
  getExamAnalytics,
  exportExamCsv,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect);

router.get('/overview', authorize('teacher', 'admin'), getOverview);
router.get('/student', authorize('student'), getStudentAnalytics);
router.get('/exam/:examId', authorize('teacher', 'admin'), getExamAnalytics);
router.get('/exam/:examId/export', authorize('teacher', 'admin'), exportExamCsv);

module.exports = router;
