const express = require('express');
const controller = require('../controllers/submissionController');
const requireRole = require('../middleware/requireRole');

const router = express.Router();
router.use(requireRole('recruiter'));
router.get('/', controller.recruiterList);
router.post('/:id/status', controller.updateStatus);
router.get('/:id/resume', controller.downloadApplicantResume);

module.exports = router;
