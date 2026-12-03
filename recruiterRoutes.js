const express = require('express');
const controller = require('../controllers/jobController');
const requireRole = require('../middleware/requireRole');

const router = express.Router();
router.use(requireRole('recruiter'));
router.get('/', controller.recruiterList);
router.get('/new', controller.newRecruiterForm);
router.post('/', controller.create);
router.get('/:id/edit', controller.editForm);
router.post('/:id/edit', controller.update);
router.post('/:id/status', controller.changeStatus);

module.exports = router;
