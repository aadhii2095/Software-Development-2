const { promisify } = require('node:util');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const User = require('../models/User');
const CandidateProfile = require('../models/CandidateProfile');
const Company = require('../models/Company');
const database = require('../db');

const users = new User(database);
const candidateProfiles = new CandidateProfile(database);
const companies = new Company(database);
const scryptAsync = promisify(scrypt);

function safeApplyPath(value) {
  const path = String(value || '');
  return /^\/jobs\/\d+\/apply$/.test(path) ? path : '';
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const [algorithm, salt, storedKey] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !storedKey) return false;
  const expected = Buffer.from(storedKey, 'hex');
  if (expected.length !== 64 || !/^[a-f0-9]{128}$/i.test(storedKey)) return false;
  const actual = await scryptAsync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function setSessionUser(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.user = {
        id: user.user_id,
        fullName: user.full_name,
        email: user.email,
        role: user.role
      };
      req.session.save((saveError) => saveError ? reject(saveError) : resolve());
    });
  });
}

exports.loginForm = (req, res) => {
  res.render('login', { title: 'Sign in', error: '', email: '', nextPath: safeApplyPath(req.query.next) });
};

exports.login = async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  try {
    const user = await users.findByEmail(email);
    if (!user || !await verifyPassword(password, user.password_hash)) {
      return res.status(401).render('login', {
        title: 'Sign in', error: 'Email or password is incorrect.', email, nextPath: safeApplyPath(req.body.next)
      });
    }
    await setSessionUser(req, user);
    res.redirect(user.role === 'recruiter' ? '/recruiter/jobs' : (safeApplyPath(req.body.next) || '/applications'));
  } catch (error) { next(error); }
};

exports.signupForm = (req, res) => {
  const role = ['candidate', 'recruiter'].includes(req.query.role) ? req.query.role : 'candidate';
  res.render('signup', {
    title: 'Create an account', error: '',
    input: { full_name: '', email: '', role, company_name: '', company_location: '' },
    nextPath: safeApplyPath(req.query.next)
  });
};

exports.signup = async (req, res, next) => {
  const input = {
    full_name: String(req.body.full_name || '').trim().slice(0, 100),
    email: String(req.body.email || '').trim().toLowerCase().slice(0, 150),
    role: String(req.body.role || '').trim(),
    company_name: String(req.body.company_name || '').trim().slice(0, 150),
    company_location: String(req.body.company_location || '').trim().slice(0, 150)
  };
  const password = String(req.body.password || '');
  let error = '';
  if (!input.full_name) error = 'Enter your name.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) error = 'Enter a valid email address.';
  else if (password.length < 8 || password.length > 128) error = 'Use a password between 8 and 128 characters.';
  else if (!['candidate', 'recruiter'].includes(input.role)) error = 'Choose candidate or recruiter.';
  else if (input.role === 'recruiter' && !input.company_name) error = 'Enter your company name.';
  const nextPath = safeApplyPath(req.body.next);
  if (error) return res.status(400).render('signup', { title: 'Create an account', error, input, nextPath });

  const passwordHash = await hashPassword(password);
  let connection;
  try {
    connection = await database.getConnection();
    await connection.beginTransaction();
    const userId = await users.create(connection, {
      fullName: input.full_name, email: input.email, passwordHash, role: input.role
    });
    const user = {
      user_id: userId,
      full_name: input.full_name,
      email: input.email,
      role: input.role
    };
    if (input.role === 'candidate') {
      await candidateProfiles.create(connection, user.user_id);
    } else {
      await companies.createForRecruiter(connection, user.user_id, input.company_name, input.company_location);
    }
    await connection.commit();
    await setSessionUser(req, user);
    res.redirect(user.role === 'recruiter' ? '/recruiter/jobs' : (nextPath || '/profile'));
  } catch (caught) {
    if (connection) await connection.rollback().catch(() => {});
    if (caught.code === 'ER_DUP_ENTRY') {
      return res.status(409).render('signup', {
        title: 'Create an account', error: 'An account with that email already exists. Sign in or use another email.', input, nextPath
      });
    }
    next(caught);
  } finally {
    if (connection) connection.release();
  }
};

exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('careerpath.sid');
    res.redirect('/jobs');
  });
};
