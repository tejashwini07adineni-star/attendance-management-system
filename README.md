# AttendEase — College Attendance Management System

A production-grade OTP + Geofence based attendance management system for colleges with real-time updates, role-based access, and comprehensive reporting.

## 🏗 Architecture

```
attendance/
├── server/          # Node.js + Express + TypeScript backend
│   ├── src/
│   │   ├── config/      # Database & env configuration
│   │   ├── middleware/   # Auth, RBAC, rate limiting, validation
│   │   ├── models/       # TypeORM entities (12 tables)
│   │   ├── routes/       # REST API endpoints
│   │   ├── services/     # Business logic (auth, attendance)
│   │   ├── utils/        # Haversine, OTP, audit logging
│   │   ├── websocket/    # Real-time WebSocket server
│   │   └── seeds/        # Sample data
│   └── package.json
├── client/          # React + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/   # Layout, UI components
│   │   ├── pages/        # Admin, HOD, Faculty, Student dashboards
│   │   ├── contexts/     # Auth context
│   │   ├── services/     # API client
│   │   └── types/        # TypeScript interfaces
│   └── package.json
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ 
- **PostgreSQL** 14+
- **npm** or **yarn**

### 1. Create PostgreSQL Database

```sql
CREATE DATABASE attendance_db;
```

### 2. Configure Environment

```bash
cd server
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

Key environment variables:
| Variable | Default | Description |
|---|---|---|
| DB_HOST | localhost | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | attendance_db | Database name |
| DB_USER | postgres | Database user |
| DB_PASSWORD | postgres | Database password |
| JWT_SECRET | (change me) | JWT signing secret |
| PORT | 5000 | Backend server port |

### 3. Install Dependencies

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 4. Start Backend (auto-creates tables)

```bash
cd server
npm run dev
```

The backend will automatically create all database tables on first start (TypeORM `synchronize: true`).

### 5. Seed Sample Data

```bash
cd server
npm run seed
```

### 6. Start Frontend

```bash
cd client
npm run dev
```

Frontend: **http://localhost:5173**
Backend: **http://localhost:5000**

---

## 🔑 Demo Login Credentials

| Role | Username | Password | Description |
|---|---|---|---|
| Admin | `admin` | `Admin@123` | Full system access |
| HOD | `hod_cse` | `Hod@123` | CSE Department HOD |
| Faculty | `faculty1` | `Faculty@123` | Prof. Anitha Sharma (Java, CSE-A/B) |
| Faculty | `faculty2` | `Faculty@123` | Prof. Suresh Reddy (DBMS) |
| Student | `student1` | `Student@123` | Aravind Kumar (CSE-A) |
| Student | `student9` | `Student@123` | Ishita Gupta (CSE-B) |
| Student | `student16` | `Student@123` | Usha Rani (ECE-A) |

---

## 📋 How OTP Attendance Works

### Faculty Flow
1. **Login** → Faculty dashboard
2. **Start Attendance** → Select subject, section, classroom, period
3. **OTP Generated** → 6-digit OTP displayed prominently with countdown
4. **Share OTP** → Announce to class (display on projector)
5. **Monitor** → Watch students mark attendance in real-time
6. **Close** → End the session manually or let it auto-expire

### Student Flow
1. **Login** → Student dashboard
2. **Mark Attendance** → See active session for their section
3. **Enter OTP** → 6-digit OTP input
4. **Location** → Browser requests GPS permission
5. **Submit** → Server validates everything
6. **Result** → Instant ✓ Present or ✕ Rejected with reason

### Server Validation (11 checks)
1. ✅ Student authenticated?
2. ✅ Session is ACTIVE?
3. ✅ Student belongs to the correct section?
4. ✅ OTP is correct? (bcrypt comparison)
5. ✅ OTP is not expired?
6. ✅ Student hasn't already submitted?
7. ✅ GPS coordinates are valid?
8. ✅ GPS accuracy is acceptable?
9. ✅ Student is within geofence? (Haversine formula)
10. ✅ Session hasn't ended?
11. ✅ Determine PRESENT vs LATE based on threshold

---

## 📍 How Geofence Verification Works

The system uses the **Haversine formula** to calculate the great-circle distance between the student's GPS location and the classroom's registered coordinates.

```
distance = haversine(student_lat, student_lon, classroom_lat, classroom_lon)

if (distance <= classroom.allowed_radius):
    LOCATION VERIFIED ✅
else:
    LOCATION REJECTED ❌
```

- **All distance calculation happens on the SERVER** — never trust the client
- Default radius: 50 meters (configurable per classroom)
- GPS accuracy threshold: 100 meters (configurable)
- Poor accuracy → rejection with message

---

## 🔒 Security Features

- **Password hashing**: bcrypt with 12 salt rounds
- **JWT authentication** with configurable expiry
- **Role-based access control** (RBAC) on every endpoint
- **Rate limiting**: 100 req/min global, 10/15min for login, 5/min for OTP
- **OTP security**: Cryptographically random, bcrypt-hashed, never stored in plain text
- **Input validation**: Zod schemas on all endpoints
- **SQL injection protection**: TypeORM parameterized queries
- **Security headers**: Helmet.js
- **CORS whitelist**: Configurable origin
- **No hardcoded secrets**: Everything via .env

---

## 🗃 Database Schema

12 PostgreSQL tables with proper foreign keys, indexes, and constraints:

| Table | Purpose |
|---|---|
| users | Authentication accounts |
| departments | Academic departments |
| faculty | Faculty profiles |
| students | Student profiles |
| sections | Class sections (CSE-A, etc.) |
| subjects | Course subjects |
| classrooms | Rooms with GPS coordinates |
| faculty_subjects | Faculty-subject-section assignments |
| attendance_sessions | Active/closed attendance sessions |
| attendance_records | Individual student attendance records |
| attendance_correction_requests | Correction workflow |
| audit_logs | System audit trail |
| system_config | Dynamic configuration |

---

## 📡 API Endpoints

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | /api/auth/login | Public | Login |
| POST | /api/auth/logout | Any | Logout |
| POST | /api/attendance/sessions | Faculty | Start attendance |
| POST | /api/attendance/sessions/:id/otp | Faculty | Regenerate OTP |
| POST | /api/attendance/mark | Student | Mark attendance |
| GET | /api/attendance/active | Student | Active sessions |
| GET | /api/attendance/sessions/:id | Any | Session details |
| PUT | /api/attendance/sessions/:id/close | Faculty | Close session |
| GET | /api/attendance/student/history | Student | History |
| GET | /api/attendance/reports | Faculty+ | Reports |
| GET/POST | /api/students | Admin | Student CRUD |
| GET/POST | /api/faculty | Admin | Faculty CRUD |
| GET/POST | /api/departments | Admin | Department CRUD |
| GET/POST | /api/subjects | Admin | Subject CRUD |
| GET/POST | /api/sections | Admin | Section CRUD |
| GET/POST | /api/classrooms | Admin | Classroom CRUD |
| POST | /api/corrections | Faculty | Request correction |
| PUT | /api/corrections/:id/approve | HOD/Admin | Approve correction |
| GET | /api/audit-logs | Admin/HOD | Audit trail |
| GET/PUT | /api/config | Admin | System settings |

---

## 🏢 Deployment

### Production Build

```bash
# Backend
cd server
npm run build
npm start

# Frontend
cd client
npm run build
# Serve the dist/ folder with nginx/Apache
```

### Environment Variables for Production

```bash
NODE_ENV=production
JWT_SECRET=<strong-random-secret>
DB_PASSWORD=<secure-password>
CORS_ORIGIN=https://your-domain.com
```

### Using with nginx

```nginx
server {
    listen 80;
    server_name attendance.your-college.edu;

    location / {
        root /path/to/client/dist;
        try_files $uri /index.html;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /ws {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

---

## 📊 Admin Configuration

Configurable via Admin → Settings:

| Setting | Default | Description |
|---|---|---|
| OTP Validity | 60 seconds | How long each OTP is valid |
| Session Duration | 5 minutes | Default attendance window |
| Geofence Radius | 50 meters | Default allowed distance |
| GPS Accuracy | 100 meters | Maximum acceptable GPS error |
| Late Threshold | 3 minutes | After this, marked as LATE |
| Min Attendance | 75% | Low attendance alert threshold |

---

## 📝 License

Internal college use. Not for redistribution.
