const fs = require('node:fs');
const path = require('node:path');
const JobApplication = require('../models/JobApplication');
const CandidateProfile = require('../models/CandidateProfile');
const JobPosting = require('../models/JobPosting');
const database = require('../db');

const submissions = new JobApplication(database);
const candidateProfiles = new CandidateProfile(database);
const jobPostings = new JobPosting(database);
const recruiterStatuses = ['Submitted', 'Reviewing', 'Interview', 'Offer', 'Rejected'];
const resumeDirectory = path.join(__dirname, '..', 'uploads', 'resumes');

exports.applyForm = async (req, res, next) => {
  const jobId = Number(req.params.id);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const job = await submissions.findOpenJob(jobId);
    if (!job) return res.sendStatus(404);
    const alreadyApplied = await submissions.alreadyApplied(req.session.user.id, jobId);
    const profile = await candidateProfiles.findByUserId(req.session.user.id);
    res.render('job-apply', {
      title: 'Apply for ' + job.job_title,
      job,
      profile: profile || {},
      alreadyApplied,
      error: '',
      coverLetter: ''
    });
  } catch (error) { next(error); }
};

exports.submit = async (req, res, next) => {
  const jobId = Number(req.params.id);
  const coverLetter = String(req.body.cover_letter || '').trim().slice(0, 4000);
  if (!Number.isInteger(jobId) || jobId < 1) return res.sendStatus(404);
  try {
    const job = await submissions.findOpenJob(jobId);
    if (!job) return res.sendStatus(404);
    if (await submissions.alreadyApplied(req.session.user.id, jobId)) {
      return res.status(409).render('job-apply', {
        title: 'Apply for ' + job.job_title,
        job,
        profile: await candidateProfiles.findByUserId(req.session.user.id) || {},
        alreadyApplied: true,
        error: 'You have already submitted an application for this job.',
        coverLetter
      });
    }
    await submissions.submit(req.session.user.id, jobId, coverLetter);
    res.redirect(303, '/applications?submitted=1#submitted-applications');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.redirect(303, '/applications?submitted=1#submitted-applications');
    }
    next(error);
  }
};

exports.recruiterList = async (req, res, next) => {
  try {
    const applications = await submissions.listForRecruiter(req.session.user.id);
    res.render('recruiter-applications', {
      title: 'Recruiter applications', applications, statuses: recruiterStatuses,
      updated: req.query.updated === '1'
    });
  } catch (error) { next(error); }
};

exports.updateStatus = async (req, res, next) => {
  const applicationId = Number(req.params.id);
  const status = String(req.body.status || '').trim();
  if (!Number.isInteger(applicationId) || applicationId < 1 || !recruiterStatuses.includes(status)) {
    return res.sendStatus(400);
  }
  try {
    const ownedApplication = await submissions.findForRecruiter(applicationId, req.session.user.id);
    if (!ownedApplication) return res.sendStatus(404);
    await submissions.setStatus(applicationId, req.session.user.id, status);
    res.redirect(303, '/recruiter/applications?updated=1');
  } catch (error) { next(error); }
};

exports.downloadApplicantResume = async (req, res, next) => {
  const applicationId = Number(req.params.id);
  if (!Number.isInteger(applicationId) || applicationId < 1) return res.sendStatus(404);
  try {
    const ownedApplication = await submissions.findForRecruiter(applicationId, req.session.user.id);
    if (!ownedApplication) return res.sendStatus(404);
    const profile = await candidateProfiles.findByUserId(ownedApplication.candidate_id);
    if (!profile || !profile.resume_storage_name) return res.sendStatus(404);
    const filePath = path.join(resumeDirectory, path.basename(profile.resume_storage_name));
    if (!fs.existsSync(filePath)) return res.sendStatus(404);
    res.download(filePath, profile.resume_original_name || 'resume.pdf', (error) => {
      if (error && !res.headersSent) next(error);
    });
  } catch (error) { next(error); }
};
