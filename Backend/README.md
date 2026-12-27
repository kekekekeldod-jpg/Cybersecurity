# CybersecurityofMerdo – Backend

Welcome to the backend of CybersecurityofMerdo!

This project is part of my personal journey into full-stack development, cybersecurity, and secure software architecture.

I created this backend to better understand how modern web applications handle authentication, databases, user sessions, access control, and security-related functionality.

The goal is not only to build a working application, but also to create something that other developers can explore, learn from, improve, and extend with their own ideas.

Whether you are a beginner or an experienced developer, feel free to explore the source code and contribute to the project.

## Technologies Used

- Node.js
- Express.js
- JavaScript (ES Modules)
- SQLite
- Better SQLite3
- Argon2id
- Express Session
- Helmet
- Express Rate Limit
- Dotenv
- Nginx (optional reverse proxy)

## Project Structure

The backend is organized into smaller modules so that individual features can be understood, maintained, and extended without having to work inside one large JavaScript file.

```text
Backend/
├── server.js
├── package.json
├── .gitignore
├── README.md
│
├── scripts/
│   └── check-syntax.js
│
└── src/
    ├── app.js
    │
    ├── config/
    │   └── env.js
    │
    ├── db/
    │   ├── database.js
    │   ├── migrations.js
    │   └── schema.sql
    │
    ├── middleware/
    │   ├── authorization.js
    │   ├── security.js
    │   └── session.js
    │
    ├── routes/
    │   ├── auth.routes.js
    │   ├── api.routes.js
    │   ├── admin.routes.js
    │   └── pages.routes.js
    │
    ├── services/
    │   ├── concurrency.js
    │   ├── fingerprint.js
    │   ├── logging.js
    │   ├── password.js
    │   └── retention.js
    │
    └── utils/
        ├── http.js
        └── validation.js
```

## Understanding the Backend

### Server

`server.js`

The main entry point of the backend.

It loads the configuration, initializes the database, starts the HTTP server, and handles application shutdown.

Most of the application logic is located inside the `src/` directory.

### Application

`src/app.js`

This is where the different parts of the backend come together.

It connects the routes, middleware, services, database, and error-handling logic into a single Express application.

If you want to understand how the backend processes incoming requests, this is a good place to start.

### Configuration

`src/config/env.js`

Responsible for loading and validating environment variables, database paths, server settings, trusted origins, and other application configuration.

Sensitive configuration values should always be stored locally inside a `.env` file and should never be committed to GitHub.

### Database

`src/db/`

This directory contains everything related to the SQLite database.

| File | Purpose |
| --- | --- |
| `database.js` | Opens and configures the SQLite database |
| `migrations.js` | Applies database structure updates |
| `schema.sql` | Defines database tables and indexes |

If you want to introduce new database tables, expand the user system, or store additional application data, start here.

### Middleware

`src/middleware/`

Middleware processes incoming requests before they reach the actual application routes.

| File | Purpose |
| --- | --- |
| `authorization.js` | Checks authentication and user permissions |
| `security.js` | Handles security headers, request limits, and origin validation |
| `session.js` | Manages user sessions and session cookies |

These modules are especially important when introducing new routes or protected features.

### Routes

`src/routes/`

Routes define how the backend responds to incoming HTTP requests.

| File | Purpose |
| --- | --- |
| `auth.routes.js` | Registration, login, logout, and authentication status |
| `api.routes.js` | Application API endpoints |
| `admin.routes.js` | Restricted administrative endpoints |
| `pages.routes.js` | Public and authenticated website content |

If you want to create a new API endpoint, this directory is usually the best place to begin.

### Services

`src/services/`

Services contain reusable application logic.

| File | Purpose |
| --- | --- |
| `concurrency.js` | Limits concurrent resource-intensive operations |
| `fingerprint.js` | Handles optional device-related telemetry |
| `logging.js` | Manages application and security logs |
| `password.js` | Handles password hashing and verification |
| `retention.js` | Removes outdated logs according to configured retention periods |

Keeping this logic separate from the routes makes the application easier to maintain and extend.

### Utilities

`src/utils/`

Contains reusable helper functions used throughout the backend.

- `http.js` – HTTP-related helper functions and error handling.
- `validation.js` – Input validation for application requests.

## How Authentication Works

The application uses session-based authentication.

A typical login request follows this process:

```text
Browser
   |
   v
Express Application
   |
   v
Security Middleware
   |
   v
Authentication Route
   |
   v
Input Validation
   |
   v
Database
   |
   v
Password Verification
   |
   v
Session Creation
   |
   v
Response to Browser
```

Passwords are hashed using Argon2id instead of being stored as plain text.

Authentication status and user permissions are checked on the server side.

The current implementation uses regular user accounts and administrative roles.

## API Overview

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/auth/register` | Processes account registration |
| POST | `/auth/login` | Authenticates a user |
| POST | `/auth/logout` | Ends the current session |
| GET | `/auth/whoami` | Returns the current authentication status |

### Application API

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/fingerprint` | Processes optional device telemetry |

Device telemetry is disabled by default and should only be enabled when appropriate privacy requirements have been considered.

### Administrative API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/security/top-ips` | Overview of recent request activity |
| GET | `/admin/security/top-fingerprints` | Fingerprint statistics |
| GET | `/admin/security/top-devices` | Device statistics |
| GET | `/admin/security/device/:deviceId` | Information about a specific device |

Administrative endpoints require an authenticated account with administrator permissions.

## Getting Started

### Requirements

Make sure you have the following installed:

- Node.js 22.16.0 or newer
- npm
- Git

Some dependencies may also require native build tools, depending on your operating system.

### 1. Clone the Repository

```bash
git clone https://github.com/kekekekeldod-jpg/Cybersecurity.git
cd Cybersecurity
```

### 2. Prepare the Project Structure

The backend expects the public frontend and protected content to be stored in separate directories.

```text
Cybersecurity/
├── Backend/
├── Frontend/
└── Protected/
```

If the cloned repository contains `Frontend/protected/` instead of a separate `Protected/` directory, move it locally before starting the backend:

```bash
mv Frontend/protected Protected
```

Only run this command if `Protected/` does not already exist.

Protected content must not be served directly through the public frontend directory.

### 3. Install Dependencies

```bash
cd Backend
npm install
```

### 4. Configure the Environment

Create a local `.env` file inside the `Backend/` directory.

Generate your own random session secret:

```bash
openssl rand -hex 32
```

Example configuration for local development:

```dotenv
SESSION_SECRET=replace_with_your_generated_secret
PORT=3000
DB_PATH=data/user.db
TRUSTED_ORIGINS=https://localhost:8443

FINGERPRINT_ENABLED=false

ACCESS_LOG_DAYS=30
LOGIN_LOG_DAYS=90
FINGERPRINT_DAYS=90
```

Replace the example session secret with your generated value.

Never publish your real `.env` file, session secrets, credentials, or database files.

The SQLite database and its directory are created automatically when the backend starts.

### 5. Start the Backend

```bash
npm start
```

Alternatively:

```bash
npm run dev
```

The application listens locally on:

```text
http://127.0.0.1:3000
```

You can check whether the backend responds with:

```bash
curl http://127.0.0.1:3000/auth/whoami
```

Without an active session, the expected response is:

```json
{
  "ok": false
}
```

### HTTPS and Local Development

The backend uses secure session cookies and requires trusted HTTPS origins for requests that modify application state.

For full authentication functionality, configure a local HTTPS reverse proxy using Nginx, Caddy, or a similar solution.

The proxy should forward requests to `127.0.0.1:3000` and correctly set trusted forwarding headers.

Make sure the HTTPS address matches your `TRUSTED_ORIGINS` configuration.

Do not disable security mechanisms just to make local development easier.

## Development Commands

| Command | Description |
| --- | --- |
| `npm install` | Installs dependencies |
| `npm start` | Starts the backend |
| `npm run dev` | Starts the backend for development |
| `npm run check` | Checks JavaScript syntax |
| `npm audit` | Checks dependencies for known vulnerabilities |

The package includes test commands, but the original local test suite is not currently distributed through the public repository.

Contributors are welcome to create and contribute their own tests.

## Where Should I Start Developing?

Here are a few examples of where to begin, depending on what you want to work on.

| I want to... | Start here |
| --- | --- |
| Add a new API endpoint | `src/routes/` |
| Improve authentication | `src/routes/auth.routes.js` |
| Add user permissions | `src/middleware/authorization.js` |
| Create a database table | `src/db/schema.sql` |
| Improve password handling | `src/services/password.js` |
| Add application settings | `src/config/env.js` |
| Improve logging | `src/services/logging.js` |
| Change input validation | `src/utils/validation.js` |
| Improve session management | `src/middleware/session.js` |
| Add protected pages | `src/routes/pages.routes.js` |

The project is intentionally modular so that developers can experiment with individual components and gradually understand the complete architecture.

## Security and Privacy

Security is an ongoing process, not a feature that can be considered permanently finished.

The backend currently implements several security mechanisms, including:

- Argon2id password hashing
- Server-side authorization
- Session-based authentication
- Secure HTTP cookies
- HTTP security headers
- Request rate limiting
- Input validation
- Trusted origin validation
- Parameterized SQL queries
- Configurable data retention
- Separation of public and protected content

These mechanisms help reduce common security risks, but they do not guarantee that the application is free of vulnerabilities.

Features such as multi-factor authentication, email verification, and password recovery are potential areas for future development.

Please use your own test environment when experimenting with security-related functionality.

## Contributing

Contributions, suggestions, improvements, and constructive feedback are always welcome.

You do not need to be an expert in cybersecurity or backend development to contribute.

If you discover a bug, have an idea for a new feature, or find something that could be implemented more efficiently, feel free to participate.

A possible contribution workflow:

1. Fork the repository.
2. Clone your fork.
3. Create a new Git branch.
4. Implement your changes.
5. Check and test your code locally.
6. Commit your changes.
7. Open a pull request.

Please keep your code understandable, respect the existing architecture, and avoid committing personal information or sensitive configuration files.

If you discover a vulnerability, please contact the project maintainer privately instead of publicly sharing sensitive details.

## Future Development

Some ideas for future improvements:

- Multi-factor authentication
- Email verification
- Password recovery
- Improved account management
- Administrative dashboards
- Additional automated tests
- Security monitoring improvements
- Interactive cybersecurity learning features
- Additional API functionality
- Performance optimization

These are ideas rather than a fixed roadmap. Developers are welcome to introduce their own suggestions.

## License

This project is intended to be an open-source learning and development project.

The main project README identifies the MIT License as the intended license. Third-party libraries and assets may be subject to their own licensing terms.

## Author

**(Mertcan) Merdo Kurt**

Full-Stack Developer | Cybersecurity | Creative Coding

GitHub: https://github.com/kekekekeldod-jpg

## Final Words

This project is not meant to be perfect.

It is a place to learn, experiment, make mistakes, improve, and build something meaningful through code.

I believe that sharing knowledge and learning from each other are important parts of becoming a better developer.

Feel free to explore the code, question decisions, suggest improvements, and build something of your own.

> Security is not a product — it's a mindset.