const express = require('express');
const controller = require('../controllers/applicationController');
const requireRole = require('../middleware/requireRole');

const router = express.Router();
router.use(requireRole('candidate'));
router.get('/', controller.list);
router.get('/new', controller.newForm);
router.post('/', controller.create);
router.get('/:id/edit', controller.editForm);
router.post('/:id/edit', controller.update);
router.post('/:id/delete', controller.remove);

module.exports = router;
