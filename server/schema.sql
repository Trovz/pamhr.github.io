CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(100) NOT NULL,
  passwordHash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NULL,
  lastLogin VARCHAR(30) NULL,
  failedAttempts INT NOT NULL DEFAULT 0,
  lockedUntil VARCHAR(30) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  CONSTRAINT ck_users_role CHECK (role IN ('Administrator', 'HR Staff'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  tokenHash VARCHAR(64) NOT NULL,
  userId INT NOT NULL,
  createdAt VARCHAR(30) NOT NULL,
  expiresAt VARCHAR(30) NOT NULL,
  PRIMARY KEY (tokenHash),
  KEY idx_sessions_exp (expiresAt),
  CONSTRAINT fk_sessions_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS departments (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_departments_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS types (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_types_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS salaryGrades (
  id INT NOT NULL AUTO_INCREMENT,
  grade INT NOT NULL,
  step INT NOT NULL,
  rate DECIMAL(14,4) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_salaryGrades_grade_step (grade, step),
  CONSTRAINT ck_salaryGrades_rate CHECK (rate >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schedules (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  amIn VARCHAR(5) NOT NULL,
  amOut VARCHAR(5) NOT NULL,
  pmIn VARCHAR(5) NOT NULL,
  pmOut VARCHAR(5) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS positions (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  item VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_positions_item (item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  id INT NOT NULL AUTO_INCREMENT,
  `no` VARCHAR(100) NOT NULL,
  `first` VARCHAR(255) NOT NULL,
  mi VARCHAR(20) NULL,
  `last` VARCHAR(255) NOT NULL,
  sex VARCHAR(50) NULL,
  civil VARCHAR(50) NULL,
  birth VARCHAR(10) NULL,
  contact VARCHAR(100) NULL,
  email VARCHAR(255) NULL,
  address VARCHAR(1000) NULL,
  deptId INT NOT NULL,
  posId INT NOT NULL,
  typeId INT NOT NULL,
  sgId INT NULL,
  schedId INT NULL,
  hired VARCHAR(10) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Active',
  rhu TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_employees_no (`no`),
  KEY idx_employees_dept (deptId),
  CONSTRAINT ck_employees_status CHECK (status IN ('Active', 'Inactive')),
  CONSTRAINT ck_employees_rhu CHECK (rhu IN (0, 1)),
  CONSTRAINT fk_employees_dept FOREIGN KEY (deptId) REFERENCES departments (id),
  CONSTRAINT fk_employees_pos FOREIGN KEY (posId) REFERENCES positions (id),
  CONSTRAINT fk_employees_type FOREIGN KEY (typeId) REFERENCES types (id),
  CONSTRAINT fk_employees_sg FOREIGN KEY (sgId) REFERENCES salaryGrades (id),
  CONSTRAINT fk_employees_sched FOREIGN KEY (schedId) REFERENCES schedules (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS docs (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  `type` VARCHAR(255) NOT NULL,
  `date` VARCHAR(10) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_docs_emp_type (empId, `type`),
  CONSTRAINT fk_docs_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS education (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  `level` VARCHAR(255) NULL,
  school VARCHAR(255) NULL,
  course VARCHAR(255) NULL,
  `year` VARCHAR(20) NULL,
  PRIMARY KEY (id),
  KEY idx_education_emp (empId),
  CONSTRAINT fk_education_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eligibility (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  name VARCHAR(255) NULL,
  rating VARCHAR(100) NULL,
  `date` VARCHAR(10) NULL,
  license VARCHAR(100) NULL,
  PRIMARY KEY (id),
  KEY idx_eligibility_emp (empId),
  CONSTRAINT fk_eligibility_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS experience (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  agency VARCHAR(255) NULL,
  position VARCHAR(255) NULL,
  `from` VARCHAR(10) NULL,
  `to` VARCHAR(10) NULL,
  PRIMARY KEY (id),
  KEY idx_experience_emp (empId),
  CONSTRAINT fk_experience_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotions (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  `date` VARCHAR(10) NULL,
  oldPos VARCHAR(255) NULL,
  newPos VARCHAR(255) NULL,
  oldSg VARCHAR(50) NULL,
  newSg VARCHAR(50) NULL,
  PRIMARY KEY (id),
  KEY idx_promotions_emp (empId),
  CONSTRAINT fk_promotions_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leaveTypes (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  annual DECIMAL(10,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_leaveTypes_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS credits (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  typeId INT NOT NULL,
  total DECIMAL(10,4) NOT NULL DEFAULT 0,
  used DECIMAL(10,4) NOT NULL DEFAULT 0,
  openingBalance DECIMAL(10,4) NULL,
  balanceAsOf VARCHAR(10) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_credits_emp_type (empId, typeId),
  CONSTRAINT fk_credits_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE,
  CONSTRAINT fk_credits_type FOREIGN KEY (typeId) REFERENCES leaveTypes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leaves (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  typeId INT NOT NULL,
  `start` VARCHAR(10) NOT NULL,
  `end` VARCHAR(10) NOT NULL,
  days DECIMAL(10,4) NOT NULL,
  reason VARCHAR(1000) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  filed VARCHAR(10) NOT NULL,
  approvedBy VARCHAR(255) NULL,
  approvedOn VARCHAR(10) NULL,
  remarks VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY idx_leaves_emp (empId, status),
  CONSTRAINT ck_leaves_days CHECK (days > 0),
  CONSTRAINT ck_leaves_status CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  CONSTRAINT fk_leaves_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE,
  CONSTRAINT fk_leaves_type FOREIGN KEY (typeId) REFERENCES leaveTypes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leaveApprovals (
  id INT NOT NULL AUTO_INCREMENT,
  leaveRequestId INT NOT NULL,
  approvedByUserId INT NULL,
  decision VARCHAR(20) NOT NULL,
  dateActedOn VARCHAR(10) NOT NULL,
  remarks VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY idx_leaveApprovals_leave (leaveRequestId),
  CONSTRAINT ck_leaveApprovals_decision CHECK (decision IN ('Approved', 'Rejected')),
  CONSTRAINT fk_leaveApprovals_leave FOREIGN KEY (leaveRequestId) REFERENCES leaves (id) ON DELETE CASCADE,
  CONSTRAINT fk_leaveApprovals_user FOREIGN KEY (approvedByUserId) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS overtime (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  `date` VARCHAR(10) NOT NULL,
  hours DECIMAL(10,4) NOT NULL,
  cto DECIMAL(10,4) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  PRIMARY KEY (id),
  KEY idx_overtime_emp (empId),
  CONSTRAINT ck_overtime_hours CHECK (hours > 0),
  CONSTRAINT ck_overtime_status CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  CONSTRAINT fk_overtime_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS holidays (
  id INT NOT NULL AUTO_INCREMENT,
  `date` VARCHAR(10) NOT NULL,
  name VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_holidays_date (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dtr (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  periodId VARCHAR(20) NOT NULL,
  present INT NOT NULL,
  absent INT NOT NULL,
  lateMin INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dtr_emp_period (empId, periodId),
  CONSTRAINT ck_dtr_present CHECK (present >= 0),
  CONSTRAINT ck_dtr_absent CHECK (absent >= 0),
  CONSTRAINT ck_dtr_late CHECK (lateMin >= 0),
  CONSTRAINT fk_dtr_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS allowances (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  monthly DECIMAL(14,4) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_allowances_name (name),
  CONSTRAINT ck_allowances_monthly CHECK (monthly >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS empAllow (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  allowId INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_empAllow_emp_allow (empId, allowId),
  CONSTRAINT fk_empAllow_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE,
  CONSTRAINT fk_empAllow_allow FOREIGN KEY (allowId) REFERENCES allowances (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loans (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  perPeriod DECIMAL(14,4) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_loans_emp (empId),
  CONSTRAINT ck_loans_per CHECK (perPeriod >= 0),
  CONSTRAINT fk_loans_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dedTypes (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  kind VARCHAR(10) NOT NULL,
  `value` DECIMAL(14,4) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dedTypes_name (name),
  CONSTRAINT ck_dedTypes_kind CHECK (kind IN ('pct', 'flat')),
  CONSTRAINT ck_dedTypes_value CHECK (`value` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS periodStatus (
  periodId VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  PRIMARY KEY (periodId),
  CONSTRAINT ck_periodStatus_status CHECK (status IN ('Processing', 'Finalized'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll (
  id INT NOT NULL AUTO_INCREMENT,
  empId INT NOT NULL,
  periodId VARCHAR(20) NOT NULL,
  monthly DECIMAL(14,4) NOT NULL,
  basic DECIMAL(14,4) NOT NULL,
  hazard DECIMAL(14,4) NOT NULL,
  other DECIMAL(14,4) NOT NULL,
  gross DECIMAL(14,4) NOT NULL,
  daysAbsent INT NOT NULL DEFAULT 0,
  absentDed DECIMAL(14,4) NOT NULL DEFAULT 0,
  lateMin INT NOT NULL DEFAULT 0,
  lateDays DECIMAL(10,4) NOT NULL DEFAULT 0,
  lateDed DECIMAL(14,4) NOT NULL DEFAULT 0,
  items TEXT NOT NULL,
  otherDed DECIMAL(14,4) NOT NULL DEFAULT 0,
  net DECIMAL(14,4) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Processing',
  processedBy VARCHAR(255) NULL,
  processedOn VARCHAR(10) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payroll_emp_period (empId, periodId),
  KEY idx_payroll_period (periodId),
  CONSTRAINT ck_payroll_status CHECK (status IN ('Processing', 'Finalized')),
  CONSTRAINT fk_payroll_emp FOREIGN KEY (empId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit (
  id INT NOT NULL AUTO_INCREMENT,
  ts VARCHAR(30) NOT NULL,
  `user` VARCHAR(100) NOT NULL,
  action VARCHAR(255) NOT NULL,
  `table` VARCHAR(100) NULL,
  detail VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY idx_audit_ts (ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
