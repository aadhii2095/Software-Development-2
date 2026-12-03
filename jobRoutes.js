const express = require('express');
const controller = require('../controllers/jobController');
const submissionController = require('../controllers/submissionController');
const requireRole = require('../middleware/requireRole');

const router = express.Router();
router.get('/', controller.browse);
router.get('/:id/apply', requireRole('candidate'), submissionController.applyForm);
router.post('/:id/apply', requireRole('candidate'), submissionController.submit);

module.exports = router;
