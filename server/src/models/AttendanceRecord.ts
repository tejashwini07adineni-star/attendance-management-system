import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique
} from 'typeorm';
import { AttendanceSession } from './AttendanceSession';
import { Student } from './Student';

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  REJECTED = 'REJECTED',
  LATE = 'LATE',
  EXCUSED = 'EXCUSED',
}

@Entity('attendance_records')
@Unique(['session_id', 'student_id'])
export class AttendanceRecord {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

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

  @Column({ type: 'enum', enum: AttendanceStatus })
  status!: AttendanceStatus;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  marked_at!: Date;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude!: number;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude!: number;

  @Column({ type: 'decimal', precision: 8, scale: 2, nullable: true })
  location_accuracy!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  distance_from_classroom!: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  verification_status!: string;

  @Column({ type: 'text', nullable: true })
  rejection_reason!: string;
}
