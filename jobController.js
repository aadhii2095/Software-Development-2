const JobPosting = require('../models/JobPosting');
const database = require('../db');

const postings = new JobPosting(database);

function readInput(body) {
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

function validationMessage(input) {
  if (!Number.isInteger(input.companyId) || input.companyId < 1) return 'Choose a company.';
  if (!input.title) return 'Enter a job title.';
  if (!['Open', 'Closed'].includes(input.status)) return 'Choose Open or Closed for the posting status.';
  return '';
}

async function renderForm(res, { input, companies, error = '', jobId = null, statusCode = 200 }) {
  return res.status(statusCode).render('recruiter-job-form', {
    title: jobId ? 'Edit job posting' : 'Create job posting', input, companies, error, jobId
  });
}

exports.browse = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 100);
    const type = String(req.query.type || '').trim().slice(0, 50);
    const [jobs, filters] = await Promise.all([
      postings.searchOpen({ search, type }),
      postings.openFilters()
    ]);
    res.render('jobs', { title: 'Explore opportunities', jobs, search, type, ...filters });
  } catch (error) { next(error); }
};

exports.recruiterList = async (req, res, next) => {
  try {
    const jobs = await postings.listForRecruiter(req.session.user.id);
    const counts = jobs.reduce((result, job) => {
      result[job.status] = (result[job.status] || 0) + 1;
      return result;
    }, {});
    res.render('recruiter-jobs', {
      title: 'Recruiter job postings', jobs, counts,
      companyCount: new Set(jobs.map((job) => job.company_name)).size,
      saved: req.query.saved === '1', statusChanged: req.query.status === '1'
    });
  } catch (error) { next(error); }
};

exports.newRecruiterForm = async (req, res, next) => {
  try {
    const companies = await postings.recruiterCompanies(req.session.user.id);
    await renderForm(res, {
      companies,
      input: {
        company_id: companies.length === 1 ? companies[0].company_id : '',
        job_title: '', job_description: '', location: '', job_type: '', salary: '', status: 'Open'
      }
    });
  } catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  const input = readInput(req.body);
  try {
    const recruiterId = req.session.user.id;
    const companies = await postings.recruiterCompanies(recruiterId);
    const error = validationMessage(input);
    if (error) return await renderForm(res, { input: req.body, companies, error, statusCode: 400 });
    if (!companies.some((company) => company.company_id === input.companyId)) {
      return await renderForm(res, { input: req.body, companies, error: 'Choose one of your assigned companies.', statusCode: 400 });
    }
    await postings.create(input);
    res.redirect(303, '/recruiter/jobs?saved=1');
  } catch (error) { next(error); }
};

exports.editForm = async (req, res, next) => {
  const jobId = Number(req.params.id);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const recruiterId = req.session.user.id;
    const job = await postings.findForRecruiter(jobId, recruiterId);
    if (!job) return res.sendStatus(404);
    const input = {
      ...job,
      company_id: job.company_id,
      job_title: job.job_title,
      job_description: job.job_description || '',
      location: job.location || '',
      job_type: job.job_type || '',
      salary: job.salary || ''
    };
    await renderForm(res, { input, companies: await postings.recruiterCompanies(recruiterId), jobId });
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  const jobId = Number(req.params.id);
  const input = readInput(req.body);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const recruiterId = req.session.user.id;
    const companies = await postings.recruiterCompanies(recruiterId);
    const error = validationMessage(input);
    if (error) return await renderForm(res, { input: req.body, companies, error, jobId, statusCode: 400 });
    if (!companies.some((company) => company.company_id === input.companyId)) {
      return await renderForm(res, { input: req.body, companies, error: 'Choose one of your assigned companies.', jobId, statusCode: 400 });
    }
    if (!await postings.findForRecruiter(jobId, recruiterId)) return res.sendStatus(404);
    await postings.updateForRecruiter(jobId, recruiterId, input);
    res.redirect(303, '/recruiter/jobs?saved=1');
  } catch (error) { next(error); }
};

exports.changeStatus = async (req, res, next) => {
  const jobId = Number(req.params.id);
  const status = String(req.body.status || '').trim();
  if (!Number.isInteger(jobId) || jobId < 1 || !['Open', 'Closed'].includes(status)) return res.sendStatus(400);
  try {
    const recruiterId = req.session.user.id;
    if (!await postings.findForRecruiter(jobId, recruiterId)) return res.sendStatus(404);
    await postings.setStatusForRecruiter(jobId, recruiterId, status);
    res.redirect(303, '/recruiter/jobs?status=1');
  } catch (error) { next(error); }
};
