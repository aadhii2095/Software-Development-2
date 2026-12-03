CREATE DATABASE IF NOT EXISTS sd2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sd2;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role ENUM('candidate', 'recruiter') NOT NULL DEFAULT 'candidate',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS candidate_profiles (
  user_id INT PRIMARY KEY,
  phone VARCHAR(30) NULL,
  location VARCHAR(150) NULL,
  headline VARCHAR(150) NULL,
  summary TEXT NULL,
  skills TEXT NULL,
  resume_storage_name VARCHAR(255) NULL,
  resume_original_name VARCHAR(255) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_candidate_profiles_user
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS companies (
  company_id INT AUTO_INCREMENT PRIMARY KEY,
  recruiter_id INT NULL,
  company_name VARCHAR(150) NOT NULL,
  location VARCHAR(150) NULL,
  description TEXT NULL,
  website VARCHAR(255) NULL,
  CONSTRAINT fk_companies_recruiter FOREIGN KEY (recruiter_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jobs (
  job_id INT AUTO_INCREMENT PRIMARY KEY,
  company_id INT NOT NULL,
  job_title VARCHAR(150) NOT NULL,
  job_description TEXT NULL,
  location VARCHAR(150) NULL,
  job_type VARCHAR(50) NULL,
  salary VARCHAR(100) NULL,
  status ENUM('Open', 'Closed') DEFAULT 'Open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_jobs_status_created (status, created_at),
  CONSTRAINT fk_jobs_company FOREIGN KEY (company_id) REFERENCES companies(company_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS application_records (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  company_id INT NOT NULL,
  job_id INT NULL,
  position VARCHAR(150) NOT NULL,
  application_date DATE NOT NULL,
  application_status ENUM('Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn') DEFAULT 'Applied',
  interview_date DATE NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_records_user_date (user_id, application_date),
  CONSTRAINT fk_records_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_records_company FOREIGN KEY (company_id) REFERENCES companies(company_id),
  CONSTRAINT fk_records_job FOREIGN KEY (job_id) REFERENCES jobs(job_id)
) ENGINE=InnoDB;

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
