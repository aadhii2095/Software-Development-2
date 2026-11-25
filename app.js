require('dotenv').config();

const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const port = Number(process.env.PORT || 3000);
const applicationStatuses = ['Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

function getCandidateId() {
  const candidateId = Number(process.env.DEMO_CANDIDATE_ID || 1);
  if (!Number.isInteger(candidateId) || candidateId < 1) {
    throw new Error('DEMO_CANDIDATE_ID must be a positive integer');
  }
  return candidateId;
}

function getRecruiterId() {
  const recruiterId = Number(process.env.DEMO_RECRUITER_ID || 2);
  if (!Number.isInteger(recruiterId) || recruiterId < 1) {
    throw new Error('DEMO_RECRUITER_ID must be a positive integer');
  }
  return recruiterId;
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function readApplicationInput(body) {
  return {
    companyId: Number(body.company_id),
    jobId: body.job_id ? Number(body.job_id) : null,
    position: String(body.position || '').trim().slice(0, 150),
    applicationDate: String(body.application_date || '').trim(),
    status: String(body.application_status || '').trim(),
    interviewDate: String(body.interview_date || '').trim(),
    notes: String(body.notes || '').trim().slice(0, 2000)
  };
}

async function getApplicationFormOptions() {
  const [companies] = await db.execute(
    'SELECT company_id, company_name FROM companies ORDER BY company_name'
  );
  const [jobs] = await db.execute(
    `SELECT j.job_id, j.company_id, j.job_title, c.company_name
       FROM jobs j JOIN companies c ON c.company_id = j.company_id
      ORDER BY j.job_title`
  );
  return { companies, jobs };
}

function readJobInput(body) {
  return {
    companyId: Number(body.company_id),
    title: String(body.job_title || '').trim().slice(0, 150),
    description: String(body.job_description || '').trim().slice(0, 5000),
    location: String(body.location || '').trim().slice(0, 150),
    type: String(body.job_type || '').trim().slice(0, 50),
    salary: String(body.salary || '').trim().slice(0, 100),
    status: String(body.status || 'Open').trim()
  };
}

function validateJobInput(input) {
  if (!Number.isInteger(input.companyId) || input.companyId < 1) return 'Choose a company.';
  if (!input.title) return 'Enter a job title.';
  if (!['Open', 'Closed'].includes(input.status)) return 'Choose Open or Closed for the posting status.';
  return '';
}

async function getRecruiterCompanies(recruiterId) {
  const [companies] = await db.execute(
    'SELECT company_id, company_name FROM companies WHERE recruiter_id = ? ORDER BY company_name',
    [recruiterId]
  );
  return companies;
}

async function renderJobForm(res, { input, companies, error = '', jobId = null, statusCode = 200 }) {
  return res.status(statusCode).render('recruiter-job-form', {
    title: jobId ? 'Edit job posting' : 'Create job posting',
    input, companies, error, jobId
  });
}

function validateApplicationInput(input) {
  if (!Number.isInteger(input.companyId) || input.companyId < 1) return 'Choose a company.';
  if (input.jobId !== null && (!Number.isInteger(input.jobId) || input.jobId < 1)) return 'Choose a valid posting.';
  if (!input.position || input.position.length > 150) return 'Enter a position (up to 150 characters).';
  if (!isValidDate(input.applicationDate)) return 'Enter a valid application date.';
  if (!applicationStatuses.includes(input.status)) return 'Choose a valid application status.';
  if (input.interviewDate && !isValidDate(input.interviewDate)) return 'Enter a valid interview date or leave it blank.';
  return '';
}

async function renderApplicationForm(res, { input, error = '', recordId = null, statusCode = 200 }) {
  const options = await getApplicationFormOptions();
  return res.status(statusCode).render('application-form', {
    title: recordId ? 'Edit application record' : 'Add application record',
    input, error, recordId, ...options, applicationStatuses
  });
}

app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => res.redirect('/jobs'));

app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.get('/applications/new', async (req, res, next) => {
  try {
    await renderApplicationForm(res, {
      input: {
        company_id: '', job_id: '', position: '',
        application_date: new Date().toISOString().slice(0, 10),
        application_status: 'Applied', interview_date: '', notes: ''
      }
    });
  } catch (error) {
    next(error);
  }
});

app.post('/applications', async (req, res, next) => {
  const input = readApplicationInput(req.body);
  try {
    const validationError = validateApplicationInput(input);
    if (validationError) {
      await renderApplicationForm(res, { input: req.body, error: validationError, statusCode: 400 });
      return;
    }
    const [companyRows] = await db.execute('SELECT company_id FROM companies WHERE company_id = ?', [input.companyId]);
    if (!companyRows.length) {
      await renderApplicationForm(res, { input: req.body, error: 'Choose a company from the list.', statusCode: 400 });
      return;
    }
    if (input.jobId) {
      const [jobRows] = await db.execute('SELECT company_id FROM jobs WHERE job_id = ?', [input.jobId]);
      if (!jobRows.length || jobRows[0].company_id !== input.companyId) {
        await renderApplicationForm(res, { input: req.body, error: 'Choose a posting from the selected company.', statusCode: 400 });
        return;
      }
    }
    await db.execute(
      `INSERT INTO application_records
        (user_id, company_id, job_id, position, application_date, application_status, interview_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [getCandidateId(), input.companyId, input.jobId, input.position, input.applicationDate,
        input.status, input.interviewDate || null, input.notes || null]
    );
    res.redirect(303, '/applications?saved=1');
  } catch (error) {
    next(error);
  }
});

app.get('/applications/:id/edit', async (req, res, next) => {
  const recordId = Number(req.params.id);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    const [rows] = await db.execute(
      `SELECT application_id, company_id, job_id, position, application_date,
              application_status, interview_date, notes
         FROM application_records WHERE application_id = ? AND user_id = ?`,
      [recordId, getCandidateId()]
    );
    if (!rows.length) return res.sendStatus(404);
    await renderApplicationForm(res, { input: rows[0], recordId });
  } catch (error) {
    next(error);
  }
});

app.get('/recruiter/jobs', async (req, res, next) => {
  try {
    const recruiterId = getRecruiterId();
    const [jobs] = await db.execute(
      `SELECT j.job_id, j.job_title, j.location, j.job_type, j.salary,
              j.status, j.created_at, c.company_name
         FROM jobs j
         JOIN companies c ON c.company_id = j.company_id
        WHERE c.recruiter_id = ?
        ORDER BY j.created_at DESC, j.job_id DESC`,
      [recruiterId]
    );
    const counts = jobs.reduce((result, job) => {
      result[job.status] = (result[job.status] || 0) + 1;
      return result;
    }, {});
    res.render('recruiter-jobs', {
      title: 'Recruiter job postings', jobs, counts,
      companyCount: new Set(jobs.map((job) => job.company_name)).size,
      saved: req.query.saved === '1', statusChanged: req.query.status === '1'
    });
  } catch (error) {
    next(error);
  }
});

app.get('/recruiter/jobs/new', async (req, res, next) => {
  try {
    const companies = await getRecruiterCompanies(getRecruiterId());
    await renderJobForm(res, {
      companies,
      input: { company_id: companies.length === 1 ? companies[0].company_id : '', job_title: '',
        job_description: '', location: '', job_type: '', salary: '', status: 'Open' }
    });
  } catch (error) {
    next(error);
  }
});

app.post('/recruiter/jobs', async (req, res, next) => {
  const input = readJobInput(req.body);
  try {
    const recruiterId = getRecruiterId();
    const companies = await getRecruiterCompanies(recruiterId);
    const validationError = validateJobInput(input);
    if (validationError) {
      await renderJobForm(res, { input: req.body, companies, error: validationError, statusCode: 400 });
      return;
    }
    const isOwned = companies.some((company) => company.company_id === input.companyId);
    if (!isOwned) {
      await renderJobForm(res, { input: req.body, companies, error: 'Choose one of your assigned companies.', statusCode: 400 });
      return;
    }
    await db.execute(
      `INSERT INTO jobs (company_id, job_title, job_description, location, job_type, salary, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.companyId, input.title, input.description || null, input.location || null,
        input.type || null, input.salary || null, input.status]
    );
    res.redirect(303, '/recruiter/jobs?saved=1');
  } catch (error) {
    next(error);
  }
});

app.get('/recruiter/jobs/:id/edit', async (req, res, next) => {
  const jobId = Number(req.params.id);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const recruiterId = getRecruiterId();
    const [rows] = await db.execute(
      `SELECT j.job_id, j.company_id, j.job_title, j.job_description,
              j.location, j.job_type, j.salary, j.status
         FROM jobs j JOIN companies c ON c.company_id = j.company_id
        WHERE j.job_id = ? AND c.recruiter_id = ?`,
      [jobId, recruiterId]
    );
    if (!rows.length) return res.sendStatus(404);
    await renderJobForm(res, {
      input: { ...rows[0], company_id: rows[0].company_id, job_title: rows[0].job_title,
        job_description: rows[0].job_description || '', location: rows[0].location || '',
        job_type: rows[0].job_type || '', salary: rows[0].salary || '' },
      companies: await getRecruiterCompanies(recruiterId), jobId
    });
  } catch (error) {
    next(error);
  }
});

app.post('/recruiter/jobs/:id/edit', async (req, res, next) => {
  const jobId = Number(req.params.id);
  const input = readJobInput(req.body);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const recruiterId = getRecruiterId();
    const companies = await getRecruiterCompanies(recruiterId);
    const validationError = validateJobInput(input);
    if (validationError) {
      await renderJobForm(res, { input: req.body, companies, error: validationError, jobId, statusCode: 400 });
      return;
    }
    const isOwned = companies.some((company) => company.company_id === input.companyId);
    if (!isOwned) {
      await renderJobForm(res, { input: req.body, companies, error: 'Choose one of your assigned companies.', jobId, statusCode: 400 });
      return;
    }
    const [ownedRows] = await db.execute(
      `SELECT j.job_id FROM jobs j JOIN companies c ON c.company_id = j.company_id
        WHERE j.job_id = ? AND c.recruiter_id = ?`,
      [jobId, recruiterId]
    );
    if (!ownedRows.length) return res.sendStatus(404);
    await db.execute(
      `UPDATE jobs SET company_id = ?, job_title = ?, job_description = ?,
              location = ?, job_type = ?, salary = ?, status = ?
        WHERE job_id = ? AND company_id IN
          (SELECT company_id FROM companies WHERE recruiter_id = ?)`,
      [input.companyId, input.title, input.description || null, input.location || null,
        input.type || null, input.salary || null, input.status, jobId, recruiterId]
    );
    res.redirect(303, '/recruiter/jobs?saved=1');
  } catch (error) {
    next(error);
  }
});

app.post('/recruiter/jobs/:id/status', async (req, res, next) => {
  const jobId = Number(req.params.id);
  const status = String(req.body.status || '').trim();
  if (!Number.isInteger(jobId) || jobId < 1 || !['Open', 'Closed'].includes(status)) return res.sendStatus(400);
  try {
    const recruiterId = getRecruiterId();
    const [ownedRows] = await db.execute(
      `SELECT j.job_id FROM jobs j JOIN companies c ON c.company_id = j.company_id
        WHERE j.job_id = ? AND c.recruiter_id = ?`,
      [jobId, recruiterId]
    );
    if (!ownedRows.length) return res.sendStatus(404);
    await db.execute(
      `UPDATE jobs SET status = ?
        WHERE job_id = ? AND company_id IN
          (SELECT company_id FROM companies WHERE recruiter_id = ?)`,
      [status, jobId, recruiterId]
    );
    res.redirect(303, '/recruiter/jobs?status=1');
  } catch (error) {
    next(error);
  }
});

app.post('/applications/:id/edit', async (req, res, next) => {
  const recordId = Number(req.params.id);
  const input = readApplicationInput(req.body);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    const validationError = validateApplicationInput(input);
    if (validationError) {
      await renderApplicationForm(res, { input: req.body, recordId, error: validationError, statusCode: 400 });
      return;
    }
    const [companyRows] = await db.execute('SELECT company_id FROM companies WHERE company_id = ?', [input.companyId]);
    if (!companyRows.length) {
      await renderApplicationForm(res, { input: req.body, recordId, error: 'Choose a company from the list.', statusCode: 400 });
      return;
    }
    if (input.jobId) {
      const [jobRows] = await db.execute('SELECT company_id FROM jobs WHERE job_id = ?', [input.jobId]);
      if (!jobRows.length || jobRows[0].company_id !== input.companyId) {
        await renderApplicationForm(res, { input: req.body, recordId, error: 'Choose a posting from the selected company.', statusCode: 400 });
        return;
      }
    }
    const [result] = await db.execute(
      `UPDATE application_records
          SET company_id = ?, job_id = ?, position = ?, application_date = ?,
              application_status = ?, interview_date = ?, notes = ?
        WHERE application_id = ? AND user_id = ?`,
      [input.companyId, input.jobId, input.position, input.applicationDate, input.status,
        input.interviewDate || null, input.notes || null, recordId, getCandidateId()]
    );
    if (!result.affectedRows) return res.sendStatus(404);
    res.redirect(303, '/applications?saved=1');
  } catch (error) {
    next(error);
  }
});

app.post('/applications/:id/delete', async (req, res, next) => {
  const recordId = Number(req.params.id);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    const [result] = await db.execute(
      'DELETE FROM application_records WHERE application_id = ? AND user_id = ?',
      [recordId, getCandidateId()]
    );
    if (!result.affectedRows) return res.sendStatus(404);
    res.redirect(303, '/applications?deleted=1');
  } catch (error) {
    next(error);
  }
});

app.get('/jobs', async (req, res, next) => {
  const search = String(req.query.search || '').trim().slice(0, 100);
  const type = String(req.query.type || '').trim().slice(0, 50);
  try {
    const [jobs] = await db.execute(
      `SELECT j.job_id, j.job_title, j.job_description, j.location, j.job_type,
              j.salary, j.status, j.created_at, c.company_name
         FROM jobs j
         JOIN companies c ON c.company_id = j.company_id
        WHERE j.status = 'Open'
          AND (? = '' OR j.job_title LIKE ? OR c.company_name LIKE ? OR j.location LIKE ?)
          AND (? = '' OR j.job_type = ?)
        ORDER BY j.created_at DESC, j.job_id DESC`,
      [search, `%${search}%`, `%${search}%`, `%${search}%`, type, type]
    );
    const [typeRows] = await db.execute(
      `SELECT DISTINCT job_type FROM jobs
        WHERE status = 'Open' AND job_type IS NOT NULL AND job_type <> ''
        ORDER BY job_type`
    );
    const [companyRows] = await db.execute(
      `SELECT DISTINCT c.company_name FROM jobs j
         JOIN companies c ON c.company_id = j.company_id
        WHERE j.status = 'Open' ORDER BY c.company_name LIMIT 8`
    );
    res.render('jobs', {
      title: 'Explore opportunities', jobs, search, type,
      jobTypes: typeRows.map((row) => row.job_type),
      companies: companyRows.map((row) => row.company_name)
    });
  } catch (error) {
    next(error);
  }
});

app.get('/applications', async (req, res, next) => {
  const search = String(req.query.search || '').trim().slice(0, 100);
  const status = String(req.query.status || '').trim();
  const selectedStatus = applicationStatuses.includes(status) ? status : '';
  const candidateId = getCandidateId();

  try {
    const [applications] = await db.execute(
      `SELECT ar.application_id, ar.company_id, ar.job_id, ar.position, ar.application_date,
              ar.application_status, ar.interview_date, ar.notes,
              c.company_name, j.job_title
         FROM application_records ar
         JOIN companies c ON c.company_id = ar.company_id
         LEFT JOIN jobs j ON j.job_id = ar.job_id
        WHERE ar.user_id = ?
          AND (? = '' OR ar.application_status = ?)
          AND (? = '' OR ar.position LIKE ? OR c.company_name LIKE ?)
        ORDER BY ar.application_date DESC, ar.application_id DESC`,
      [candidateId, selectedStatus, selectedStatus, search, `%${search}%`, `%${search}%`]
    );
    const [summaryRows] = await db.execute(
      `SELECT application_status AS status, COUNT(*) AS total
         FROM application_records WHERE user_id = ? GROUP BY application_status`,
      [candidateId]
    );
    const summary = Object.fromEntries(summaryRows.map((row) => [row.status, row.total]));
    res.render('applications', {
      title: 'My application tracker', applications, search, selectedStatus,
      summary, total: Object.values(summary).reduce((sum, count) => sum + count, 0),
      saved: req.query.saved === '1', deleted: req.query.deleted === '1'
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  console.error('Request failed:', error.code || error.message);
  res.status(500).render('error', {
    title: 'Unable to load this page',
    message: 'CareerPath could not read the database. Check that XAMPP MySQL is running and the .env settings match your sd2 database.'
  });
});

if (require.main === module) {
  app.listen(port, () => console.log(`CareerPath is running at http://localhost:${port}`));
}

module.exports = app;
