USE sd2;

-- Fictional coursework examples; these are not real vacancies or applications.
INSERT INTO users (user_id, full_name, email, role)
VALUES
  (1, 'Demo Candidate', 'candidate@example.com', 'candidate'),
  (2, 'Demo Recruiter', 'recruiter@example.com', 'recruiter')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role = VALUES(role);

INSERT INTO companies (company_id, recruiter_id, company_name, location, description)
VALUES
  (1, 2, 'Google', 'London', 'Technology company'),
  (2, 2, 'Microsoft', 'London', 'Software company'),
  (3, 2, 'Amazon', 'Manchester', 'E-commerce and technology')
ON DUPLICATE KEY UPDATE recruiter_id = VALUES(recruiter_id), company_name = VALUES(company_name);

INSERT INTO jobs (job_id, company_id, job_title, job_description, location, job_type, salary, status)
VALUES
  (1, 1, 'Junior Software Developer', 'Develop and maintain web applications.', 'London', 'Full-time', '£30,000 - £35,000', 'Open'),
  (2, 2, 'IT Support Engineer', 'Provide technical support and troubleshoot IT issues.', 'London', 'Full-time', '£28,000 - £32,000', 'Open'),
  (3, 3, 'Python Developer Intern', 'Assist with Python development projects.', 'Manchester', 'Internship', '£22,000 - £25,000', 'Open')
ON DUPLICATE KEY UPDATE job_title = VALUES(job_title), status = VALUES(status);

INSERT INTO application_records
  (application_id, user_id, company_id, job_id, position, application_date, application_status, notes)
VALUES
  (1, 1, 1, 1, 'Junior Software Developer', '2026-11-10', 'Interview', 'Interview scheduled'),
  (2, 1, 2, 2, 'IT Support Engineer', '2026-11-12', 'Applied', 'Awaiting response'),
  (3, 1, 3, 3, 'Python Developer Intern', '2026-11-15', 'Rejected', 'Application unsuccessful')
ON DUPLICATE KEY UPDATE position = VALUES(position), application_status = VALUES(application_status);
