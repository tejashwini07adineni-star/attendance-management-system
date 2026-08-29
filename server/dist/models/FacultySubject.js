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
exports.FacultySubject = void 0;
const typeorm_1 = require("typeorm");
const Faculty_1 = require("./Faculty");
const Subject_1 = require("./Subject");
const Section_1 = require("./Section");
let FacultySubject = class FacultySubject {
};
exports.FacultySubject = FacultySubject;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], FacultySubject.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], FacultySubject.prototype, "faculty_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Faculty_1.Faculty, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'faculty_id' }),
    __metadata("design:type", Faculty_1.Faculty)
], FacultySubject.prototype, "faculty", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], FacultySubject.prototype, "subject_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Subject_1.Subject, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'subject_id' }),
    __metadata("design:type", Subject_1.Subject)
], FacultySubject.prototype, "subject", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    __metadata("design:type", String)
], FacultySubject.prototype, "section_id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Section_1.Section, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'section_id' }),
    __metadata("design:type", Section_1.Section)
], FacultySubject.prototype, "section", void 0);
exports.FacultySubject = FacultySubject = __decorate([
    (0, typeorm_1.Entity)('faculty_subjects'),
    (0, typeorm_1.Unique)(['faculty_id', 'subject_id', 'section_id'])
], FacultySubject);
//# sourceMappingURL=FacultySubject.js.map