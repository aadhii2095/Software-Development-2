const express = require('express');
const controller = require('../controllers/profileController');
const requireRole = require('../middleware/requireRole');

const router = express.Router();
router.use(requireRole('candidate'));
router.get('/', controller.view);
router.get('/resume', controller.downloadResume);
router.post('/', controller.uploadMiddleware, controller.update);

module.exports = router;
