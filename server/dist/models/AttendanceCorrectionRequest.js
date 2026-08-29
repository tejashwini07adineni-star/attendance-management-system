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
exports.AttendanceCorrectionRequest = exports.CorrectionStatus = void 0;
const typeorm_1 = require("typeorm");
const AttendanceRecord_1 = require("./AttendanceRecord");
const AttendanceSession_1 = require("./AttendanceSession");
const Student_1 = require("./Student");
const User_1 = require("./User");
var CorrectionStatus;
(function (CorrectionStatus) {
    CorrectionStatus["PENDING"] = "PENDING";
    CorrectionStatus["APPROVED"] = "APPROVED";
    CorrectionStatus["REJECTED"] = "REJECTED";
})(CorrectionStatus || (exports.CorrectionStatus = CorrectionStatus = {}));
let AttendanceCorrectionRequest = class AttendanceCorrectionRequest {
};
exports.AttendanceCorrectionRequest = AttendanceCorrectionRequest;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "attendance_record_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => AttendanceRecord_1.AttendanceRecord, { nullable: true, onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'attendance_record_id' }),
    __metadata("design:type", AttendanceRecord_1.AttendanceRecord)
], AttendanceCorrectionRequest.prototype, "attendance_record", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "session_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => AttendanceSession_1.AttendanceSession, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'session_id' }),
    __metadata("design:type", AttendanceSession_1.AttendanceSession)
], AttendanceCorrectionRequest.prototype, "session", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "student_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Student_1.Student, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'student_id' }),
    __metadata("design:type", Student_1.Student)
], AttendanceCorrectionRequest.prototype, "student", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "requested_by", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'requested_by' }),
    __metadata("design:type", User_1.User)
], AttendanceCorrectionRequest.prototype, "requester", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text' }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "reason", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 20 }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "requested_status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: CorrectionStatus, default: CorrectionStatus.PENDING }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], AttendanceCorrectionRequest.prototype, "reviewed_by", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => User_1.User, { nullable: true, onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'reviewed_by' }),
    __metadata("design:type", Object)
], AttendanceCorrectionRequest.prototype, "reviewer", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", String)
], AttendanceCorrectionRequest.prototype, "review_notes", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], AttendanceCorrectionRequest.prototype, "reviewed_at", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], AttendanceCorrectionRequest.prototype, "created_at", void 0);
exports.AttendanceCorrectionRequest = AttendanceCorrectionRequest = __decorate([
    (0, typeorm_1.Entity)('attendance_correction_requests')
], AttendanceCorrectionRequest);
//# sourceMappingURL=AttendanceCorrectionRequest.js.map