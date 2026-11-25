# CareerPath – Job Application Management System

A web-based job application management system developed as part of the Software Development 2 module at the University of Roehampton.

CareerPath aims to help job seekers organise and track their job applications while allowing recruiters to manage job postings.

## Project Overview

Job seekers can view available job listings, manage their application records and monitor application statuses.

Recruiters can manage their job postings, including creating, editing and changing job listing statuses.

The project is developed using a web-based architecture with a PUG frontend, Node.js and Express.js backend, and MySQL database.

## Features

### Job Seeker
- View available job listings.
- Search jobs by title, company and location.
- Filter jobs by job type.
- Create job application records.
- Edit existing application records.
- Delete application records.
- Track application statuses.
- View application summary information.

### Recruiter
- View recruiter job listings.
- Create new job postings.
- Edit existing job postings.
- Change job posting status between Open and Closed.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML | Web page structure |
| CSS | Styling and presentation |
| PUG | Frontend templating |
| JavaScript | Application logic |
| Node.js | Server-side runtime |
| Express.js | Backend web framework |
| MySQL | Relational database |
| mysql2 | MySQL database connectivity |
| Git | Version control |
| GitHub | Source code management and collaboration |
| Docker | Planned deployment support |

## Project Structure

```text
Software-Development-2/
│
├── app.js
├── db.js
├── package.json
├── package-lock.json
├── .env
├── .env.example
│
├── views/
│   ├── layout.pug
│   ├── jobs.pug
│   ├── applications.pug
│   ├── application-form.pug
│   ├── recruiter-jobs.pug
│   ├── recruiter-job-form.pug
│   └── error.pug
│
├── public/
│   └── CSS and other static assets
│
└── docs/
    ├── database-design.md
    ├── database-er-diagram.png
    ├── job-listing-test-report.md
    └── database-test-report.md
```

*The `docs` files are planned documentation deliverables; add them as the team completes them. Adjust the structure if your actual folders differ.*

## Database Design

The project uses a MySQL database named `sd2`.

The database contains four main tables:

| Table | Description |
|---|---|
| `users` | Stores candidate and recruiter information |
| `companies` | Stores company information |
| `jobs` | Stores job posting information |
| `application_records` | Stores candidate job application records |

### Main Relationships

- One recruiter can be associated with multiple companies.
- One company can have multiple job postings.
- One candidate can have multiple application records.
- Application records can reference jobs and companies.

## Installation and Setup

### Prerequisites

Install the following software:

- Node.js and npm
- MySQL Server
- Visual Studio Code or another code editor
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/aadhii2095/Software-Development-2.git
```

Navigate into the project directory:

```bash
cd Software-Development-2
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root directory.

Example configuration:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=sd2
PORT=3000
CANDIDATE_ID=1
RECRUITER_ID=2
```

Update the database username and password according to your local MySQL configuration.

**Important:** Never commit your real `.env` file or database passwords to GitHub. Use `.env.example` with placeholder values instead.

### 4. Set Up the Database

Create a MySQL database named:

```sql
CREATE DATABASE sd2;
```

Create the required tables and insert the sample data using the project's database SQL script.

The database should contain the four tables described in the Database Design section.

### 5. Start the Application

For normal execution:

```bash
npm start
```

For development:

```bash
npm run dev
```

Open your browser and visit:

```text
http://localhost:3000
```

## Application Routes

| Route | Purpose |
|---|---|
| `/health` | Checks application and database connectivity |
| `/jobs` | Displays available job listings |
| `/applications` | Displays application records |
| `/applications/new` | Opens the new application form |
| `/applications/:id/edit` | Edits an application record |
| `/applications/:id/delete` | Handles application deletion |
| `/recruiter/jobs` | Displays recruiter job listings |
| `/recruiter/jobs/new` | Opens the new job form |
| `/recruiter/jobs/:id/edit` | Edits a job posting |

The application also includes POST routes for creating and updating records and changing recruiter job statuses.

## Testing

The following functionality has been tested during Sprint 3 development:

- Express server startup.
- MySQL database connectivity.
- Dynamic job listing display.
- Dynamic application record display.
- Candidate application creation.
- Candidate application editing.
- Candidate application deletion.
- Recruiter job dashboard.
- Recruiter job creation.

Recruiter job editing and closing require further verification.

## Team Members

| Team Member | Project Responsibility |
|---|---|
| Agathian Balamurugan | Backend integration |
| Shiva Kumar Mamidala | Database documentation |
| Santhu Bai Jadav | PUG template review and improvements |
| Dharani Konda | Database testing |
| Srinivas Jatoth | Job listing testing |

Team responsibilities describe the planned Sprint 3 allocation. Contributions should be updated as tasks are completed.

## Future Improvements – Sprint 4

- Complete and verify all CRUD operations.
- Improve validation and error handling.
- Improve user interface and accessibility.
- Complete application testing.
- Review code quality and application structure.
- Implement Docker-based deployment and verify the application using Docker Compose.
- Complete project documentation.

## Academic Context

**Module:** Software Development 2  
**University:** University of Roehampton  
**Project:** CareerPath – Web-based Job Application Management System  
**Repository:** https://github.com/aadhii2095/Software-Development-2

## Acknowledgements

This project is developed collaboratively by the team as part of the Software Development 2 module.
