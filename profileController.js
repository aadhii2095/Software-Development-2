const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const CandidateProfile = require('../models/CandidateProfile');
const User = require('../models/User');
const database = require('../db');

const profiles = new CandidateProfile(database);
const users = new User(database);
const resumeDirectory = path.join(__dirname, '..', 'uploads', 'resumes');
const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, callback) => callback(null, resumeDirectory),
    filename: (req, file, callback) => callback(null, `${crypto.randomUUID()}.pdf`)
  }),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    const isPdf = path.extname(file.originalname).toLowerCase() === '.pdf' && file.mimetype === 'application/pdf';
    if (!isPdf) return callback(new Error('Upload your resume as a PDF file.'), false);
    callback(null, true);
  }
});

fsSync.mkdirSync(resumeDirectory, { recursive: true });

async function getProfileData(userId) {
  const [user, profile] = await Promise.all([
    users.findById(userId),
    profiles.findByUserId(userId)
  ]);
  return { user, profile: profile || {} };
}

function validateInput(input) {
  if (!input.fullName) return 'Enter your name.';
  if (input.fullName.length > 100) return 'Your name must be 100 characters or fewer.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return 'Enter a valid email address.';
  if (input.phone.length > 30 || input.location.length > 150 || input.headline.length > 150) {
    return 'Check the length of your phone, location and headline details.';
  }
  return '';
}

exports.uploadMiddleware = upload.single('resume');

exports.view = async (req, res, next) => {
  try {
    const data = await getProfileData(req.session.user.id);
    if (!data.user) return res.sendStatus(404);
    res.render('profile', { title: 'My profile', ...data, error: '', saved: req.query.saved === '1' });
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  const userId = req.session.user.id;
  const input = {
    fullName: String(req.body.full_name || '').trim(),
    email: String(req.body.email || '').trim().toLowerCase(),
    phone: String(req.body.phone || '').trim(),
    location: String(req.body.location || '').trim(),
    headline: String(req.body.headline || '').trim(),
    summary: String(req.body.summary || '').trim(),
    skills: String(req.body.skills || '').trim()
  };
  const validationError = validateInput(input);
  if (validationError) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    try {
      const data = await getProfileData(userId);
      return res.status(400).render('profile', {
        title: 'My profile', user: { ...data.user, full_name: input.fullName, email: input.email },
        profile: { ...data.profile, phone: input.phone, location: input.location,
          headline: input.headline, summary: input.summary, skills: input.skills },
        error: validationError, saved: false
      });
    } catch (error) { return next(error); }
  }

  try {
    const existing = await profiles.findByUserId(userId) || {};
    const details = {
      phone: input.phone,
      location: input.location,
      headline: input.headline,
      summary: input.summary,
      skills: input.skills,
      resumeStorageName: req.file ? req.file.filename : existing.resume_storage_name,
      resumeOriginalName: req.file ? path.basename(req.file.originalname).slice(0, 255) : existing.resume_original_name
    };
    const connection = await database.getConnection();
    try {
      await connection.beginTransaction();
      await users.updateDetails(connection, userId, input.fullName, input.email);
      await profiles.save(connection, userId, details);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      if (error.code === 'ER_DUP_ENTRY') {
        const data = await getProfileData(userId);
        return res.status(409).render('profile', {
          title: 'My profile', ...data,
          error: 'That email is already used by another account.', saved: false
        });
      }
      throw error;
    } finally {
      connection.release();
    }
    if (req.file && existing.resume_storage_name && existing.resume_storage_name !== req.file.filename) {
      await fs.unlink(path.join(resumeDirectory, existing.resume_storage_name)).catch(() => {});
    }
    req.session.user.fullName = input.fullName;
    req.session.user.email = input.email;
    res.redirect(303, '/profile?saved=1');
  } catch (error) { next(error); }
};

exports.downloadResume = async (req, res, next) => {
  try {
    const profile = await profiles.findByUserId(req.session.user.id);
    if (!profile || !profile.resume_storage_name) return res.sendStatus(404);
    const filePath = path.join(resumeDirectory, path.basename(profile.resume_storage_name));
    res.download(filePath, profile.resume_original_name || 'resume.pdf', (error) => {
      if (error && !res.headersSent) next(error);
    });
  } catch (error) { next(error); }
};
