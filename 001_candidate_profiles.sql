USE sd2;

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
