require('dotenv').config();

const express = require('express');
const session = require('express-session');
const multer = require('multer');
const { randomBytes } = require('node:crypto');
const path = require('path');
const database = require('./db');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const jobRoutes = require('./routes/jobRoutes');
const profileRoutes = require('./routes/profileRoutes');
const recruiterRoutes = require('./routes/recruiterRoutes');
const recruiterApplicationRoutes = require('./routes/recruiterApplicationRoutes');

const app = express();
const port = Number(process.env.PORT || 3000);

app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  name: 'careerpath.sid',
  secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 8 * 60 * 60 * 1000
  }
}));
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.get('/', (req, res) => res.redirect('/jobs'));

app.get('/health', async (req, res) => {
  try {
    await database.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.use('/auth', authRoutes);
app.use('/jobs', jobRoutes);
app.use('/profile', profileRoutes);
app.use('/applications', applicationRoutes);
app.use('/recruiter/jobs', recruiterRoutes);
app.use('/recruiter/applications', recruiterApplicationRoutes);

app.use((error, req, res, next) => {
  console.error('Request failed:', error.code || error.message);
  if (error instanceof multer.MulterError || error.message === 'Upload your resume as a PDF file.') {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'The PDF must be 5 MB or smaller.'
      : error.message === 'Upload your resume as a PDF file.'
        ? error.message
        : 'Choose one PDF file for your resume.';
    return res.status(400).render('error', { title: 'Resume upload failed', message });
  }
  res.status(500).render('error', {
    title: 'Unable to load this page',
    message: 'CareerPath could not read the database. Check that the database is running and your .env settings match the configured database.'
  });
});

if (require.main === module) {
  app.listen(port, () => console.log(`CareerPath is running at http://localhost:${port}`));
}

module.exports = app;
