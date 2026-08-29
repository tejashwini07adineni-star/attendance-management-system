"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttendanceSession = exports.SessionStatus = void 0;
const typeorm_1 = require("typeorm");
const Faculty_1 = require("./Faculty");
const Subject_1 = require("./Subject");
const Section_1 = require("./Section");
const Classroom_1 = require("./Classroom");
var SessionStatus;
(function (SessionStatus) {
    SessionStatus["ACTIVE"] = "ACTIVE";
    SessionStatus["CLOSED"] = "CLOSED";
    SessionStatus["EXPIRED"] = "EXPIRED";
})(SessionStatus || (exports.SessionStatus = SessionStatus = {}));
let AttendanceSession = class AttendanceSession {
};
exports.AttendanceSession = AttendanceSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], AttendanceSession.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "faculty_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Faculty_1.Faculty, { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'faculty_id' }),
    __metadata("design:type", Faculty_1.Faculty)
], AttendanceSession.prototype, "faculty", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "subject_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Subject_1.Subject, { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'subject_id' }),
    __metadata("design:type", Subject_1.Subject)
], AttendanceSession.prototype, "subject", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "section_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Section_1.Section, { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'section_id' }),
    __metadata("design:type", Section_1.Section)
], AttendanceSession.prototype, "section", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "classroom_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Classroom_1.Classroom, { onDelete: 'RESTRICT' }),
    (0, typeorm_1.JoinColumn)({ name: 'classroom_id' }),
    __metadata("design:type", Classroom_1.Classroom)
], AttendanceSession.prototype, "classroom", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int', nullable: true }),
    __metadata("design:type", Number)
], AttendanceSession.prototype, "period", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 100, nullable: true }),
    __metadata("design:type", Object)
], AttendanceSession.prototype, "qr_token", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 255 }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "otp_hash", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp' }),
    __metadata("design:type", Date)
], AttendanceSession.prototype, "otp_expires_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp' }),
    __metadata("design:type", Date)
], AttendanceSession.prototype, "start_time", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp' }),
    __metadata("design:type", Date)
], AttendanceSession.prototype, "end_time", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: SessionStatus, default: SessionStatus.ACTIVE }),
    __metadata("design:type", String)
], AttendanceSession.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], AttendanceSession.prototype, "created_at", void 0);
exports.AttendanceSession = AttendanceSession = __decorate([
    (0, typeorm_1.Entity)('attendance_sessions')
], AttendanceSession);
//# sourceMappingURL=AttendanceSession.js.map