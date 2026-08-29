import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn
} from 'typeorm';
import { Faculty } from './Faculty';
import { Subject } from './Subject';
import { Section } from './Section';
import { Classroom } from './Classroom';
import { AttendanceRecord } from './AttendanceRecord';

export enum SessionStatus {
  ACTIVE = 'ACTIVE',
  CLOSED = 'CLOSED',
  EXPIRED = 'EXPIRED',
}

@Entity('attendance_sessions')
export class AttendanceSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  faculty_id!: string;

  @ManyToOne(() => Faculty, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'faculty_id' })
  faculty!: Faculty;

  @Column({ type: 'uuid' })
  subject_id!: string;

  @ManyToOne(() => Subject, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subject_id' })
  subject!: Subject;

  @Column({ type: 'uuid' })
  section_id!: string;

  @ManyToOne(() => Section, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'section_id' })
  section!: Section;

  @Column({ type: 'uuid' })
  classroom_id!: string;

  @ManyToOne(() => Classroom, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'classroom_id' })
  classroom!: Classroom;

  @OneToMany(() => AttendanceRecord, (record) => record.session)
  records!: AttendanceRecord[];

  @Column({ type: 'int', nullable: true })
  period!: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  qr_token!: string | null;

  @Column({ type: 'varchar', length: 255 })
  otp_hash!: string;

  @Column({ type: 'timestamp' })
  otp_expires_at!: Date;

  @Column({ type: 'timestamp' })
  start_time!: Date;

  @Column({ type: 'timestamp' })
  end_time!: Date;

  @Column({ type: 'enum', enum: SessionStatus, default: SessionStatus.ACTIVE })
  status!: SessionStatus;

  @CreateDateColumn()
  created_at!: Date;
}
