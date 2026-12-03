const ApplicationRecord = require('../models/ApplicationRecord');
const JobApplication = require('../models/JobApplication');
const database = require('../db');

const records = new ApplicationRecord(database);
const submissions = new JobApplication(database);
const statuses = ['Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function readInput(body) {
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

function validationMessage(input) {
  if (!Number.isInteger(input.companyId) || input.companyId < 1) return 'Choose a company.';
  if (input.jobId !== null && (!Number.isInteger(input.jobId) || input.jobId < 1)) return 'Choose a valid posting.';
  if (!input.position) return 'Enter a position (up to 150 characters).';
  if (!validDate(input.applicationDate)) return 'Enter a valid application date.';
  if (!statuses.includes(input.status)) return 'Choose a valid application status.';
  if (input.interviewDate && !validDate(input.interviewDate)) return 'Enter a valid interview date or leave it blank.';
  return '';
}

async function renderForm(res, { input, error = '', recordId = null, statusCode = 200 }) {
  const options = await records.formOptions();
  return res.status(statusCode).render('application-form', {
    title: recordId ? 'Edit application record' : 'Add application record',
    input, error, recordId, ...options, applicationStatuses: statuses
  });
}

exports.list = async (req, res, next) => {
  try {
    const candidateId = req.session.user.id;
    const search = String(req.query.search || '').trim().slice(0, 100);
    const requestedStatus = String(req.query.status || '').trim();
    const selectedStatus = statuses.includes(requestedStatus) ? requestedStatus : '';
    const requestedFrom = String(req.query.from || '').trim();
    const requestedTo = String(req.query.to || '').trim();
    const fromDate = validDate(requestedFrom) ? requestedFrom : '';
    const toDate = validDate(requestedTo) ? requestedTo : '';
    const [applications, summary, submittedApplications] = await Promise.all([
      records.listForCandidate(candidateId, { search, status: selectedStatus, fromDate, toDate }),
      records.summaryForCandidate(candidateId),
      submissions.listForCandidate(candidateId)
    ]);
    res.render('applications', {
      title: 'My application tracker', applications, search, selectedStatus, fromDate, toDate,
      summary, submittedApplications,
      total: Object.values(summary).reduce((sum, count) => sum + count, 0),
      saved: req.query.saved === '1', deleted: req.query.deleted === '1', submitted: req.query.submitted === '1'
    });
  } catch (error) { next(error); }
};

exports.newForm = async (req, res, next) => {
  try {
    await renderForm(res, { input: {
      company_id: '', job_id: '', position: '', application_date: new Date().toISOString().slice(0, 10),
      application_status: 'Applied', interview_date: '', notes: ''
    } });
  } catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  const input = readInput(req.body);
  try {
    const error = validationMessage(input);
    if (error) return await renderForm(res, { input: req.body, error, statusCode: 400 });
    if (!await records.hasCompany(input.companyId)) {
      return await renderForm(res, { input: req.body, error: 'Choose a company from the list.', statusCode: 400 });
    }
    if (input.jobId && !await records.postingMatchesCompany(input.jobId, input.companyId)) {
      return await renderForm(res, { input: req.body, error: 'Choose a posting from the selected company.', statusCode: 400 });
    }
    await records.create(req.session.user.id, input);
    res.redirect(303, '/applications?saved=1');
  } catch (error) { next(error); }
};

exports.editForm = async (req, res, next) => {
  const recordId = Number(req.params.id);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    const record = await records.findOwned(recordId, req.session.user.id);
    if (!record) return res.sendStatus(404);
    await renderForm(res, { input: record, recordId });
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  const recordId = Number(req.params.id);
  const input = readInput(req.body);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    const error = validationMessage(input);
    if (error) return await renderForm(res, { input: req.body, recordId, error, statusCode: 400 });
    if (!await records.hasCompany(input.companyId)) {
      return await renderForm(res, { input: req.body, recordId, error: 'Choose a company from the list.', statusCode: 400 });
    }
    if (input.jobId && !await records.postingMatchesCompany(input.jobId, input.companyId)) {
      return await renderForm(res, { input: req.body, recordId, error: 'Choose a posting from the selected company.', statusCode: 400 });
    }
    if (!await records.findOwned(recordId, req.session.user.id)) return res.sendStatus(404);
    await records.updateOwned(recordId, req.session.user.id, input);
    res.redirect(303, '/applications?saved=1');
  } catch (error) { next(error); }
};

exports.remove = async (req, res, next) => {
  const recordId = Number(req.params.id);
  if (!Number.isInteger(recordId) || recordId < 1) return res.sendStatus(404);
  try {
    if (!await records.deleteOwned(recordId, req.session.user.id)) return res.sendStatus(404);
    res.redirect(303, '/applications?deleted=1');
  } catch (error) { next(error); }
};
