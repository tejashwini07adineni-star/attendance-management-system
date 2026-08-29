import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn
} from 'typeorm';
import { AttendanceRecord } from './AttendanceRecord';
import { AttendanceSession } from './AttendanceSession';
import { Student } from './Student';
import { User } from './User';

export enum CorrectionStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('attendance_correction_requests')
export class AttendanceCorrectionRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true })
  attendance_record_id!: string;

  @ManyToOne(() => AttendanceRecord, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'attendance_record_id' })
  attendance_record!: AttendanceRecord;

  @Column({ type: 'uuid' })
  session_id!: string;

  @ManyToOne(() => AttendanceSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: AttendanceSession;

  @Column({ type: 'uuid' })
  student_id!: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({ type: 'uuid' })
  requested_by!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requested_by' })
  requester!: User;

  @Column({ type: 'text' })
  reason!: string;

  @Column({ type: 'varchar', length: 20 })
  requested_status!: string;

  @Column({ type: 'enum', enum: CorrectionStatus, default: CorrectionStatus.PENDING })
  status!: CorrectionStatus;

  @Column({ type: 'uuid', nullable: true })
  reviewed_by!: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer!: User | null;

  @Column({ type: 'text', nullable: true })
  review_notes!: string;

  @Column({ type: 'timestamp', nullable: true })
  reviewed_at!: Date;

  @CreateDateColumn()
  created_at!: Date;
}
