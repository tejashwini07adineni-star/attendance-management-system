"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppDataSource = void 0;
const typeorm_1 = require("typeorm");
const index_1 = require("./index");
const User_1 = require("../models/User");
const Department_1 = require("../models/Department");
const Student_1 = require("../models/Student");
const Faculty_1 = require("../models/Faculty");
const Section_1 = require("../models/Section");
const Subject_1 = require("../models/Subject");
const Classroom_1 = require("../models/Classroom");
const FacultySubject_1 = require("../models/FacultySubject");
const AttendanceSession_1 = require("../models/AttendanceSession");
const AttendanceRecord_1 = require("../models/AttendanceRecord");
const AttendanceCorrectionRequest_1 = require("../models/AttendanceCorrectionRequest");
const AuditLog_1 = require("../models/AuditLog");
const SystemConfig_1 = require("../models/SystemConfig");
const OtpVerification_1 = require("../models/OtpVerification");
exports.AppDataSource = new typeorm_1.DataSource({
    type: 'postgres',
    host: index_1.config.db.host,
    port: index_1.config.db.port,
    username: index_1.config.db.user,
    password: index_1.config.db.password,
    database: index_1.config.db.name,
    synchronize: true, // Auto-sync in dev; use migrations in production
    logging: index_1.config.server.nodeEnv === 'development',
    entities: [
        User_1.User,
        Department_1.Department,
        Student_1.Student,
        Faculty_1.Faculty,
        Section_1.Section,
        Subject_1.Subject,
        Classroom_1.Classroom,
        FacultySubject_1.FacultySubject,
        AttendanceSession_1.AttendanceSession,
        AttendanceRecord_1.AttendanceRecord,
        AttendanceCorrectionRequest_1.AttendanceCorrectionRequest,
        AuditLog_1.AuditLog,
        SystemConfig_1.SystemConfig,
        OtpVerification_1.OtpVerification,
    ],
    subscribers: [],
    migrations: [],
});
//# sourceMappingURL=database.js.map