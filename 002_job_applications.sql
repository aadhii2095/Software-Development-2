USE sd2;

CREATE TABLE IF NOT EXISTS job_applications (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  candidate_id INT NOT NULL,
  job_id INT NOT NULL,
  cover_letter TEXT NULL,
  status ENUM('Submitted', 'Reviewing', 'Interview', 'Offer', 'Rejected', 'Withdrawn') NOT NULL DEFAULT 'Submitted',
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_job_application_candidate_job (candidate_id, job_id),
  INDEX idx_job_applications_job_status (job_id, status),
  INDEX idx_job_applications_candidate_date (candidate_id, submitted_at),
  CONSTRAINT fk_job_applications_candidate FOREIGN KEY (candidate_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_job_applications_job FOREIGN KEY (job_id) REFERENCES jobs(job_id) ON DELETE CASCADE
) ENGINE=InnoDB;
