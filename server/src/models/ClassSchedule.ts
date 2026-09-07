import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn
} from 'typeorm';
import { Faculty } from './Faculty';
import { Subject } from './Subject';
import { Section } from './Section';
import { Classroom } from './Classroom';

export enum DayOfWeek {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY',
}

@Entity('class_schedules')
export class ClassSchedule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  faculty_id!: string;

  @ManyToOne(() => Faculty, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'faculty_id' })
  faculty!: Faculty;

  @Column({ type: 'uuid' })
  subject_id!: string;

  @ManyToOne(() => Subject, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subject_id' })
  subject!: Subject;

  @Column({ type: 'uuid' })
  section_id!: string;

  @ManyToOne(() => Section, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'section_id' })
  section!: Section;

  @Column({ type: 'uuid' })
  classroom_id!: string;

  @ManyToOne(() => Classroom, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'classroom_id' })
  classroom!: Classroom;

  @Column({ type: 'enum', enum: DayOfWeek, default: DayOfWeek.MONDAY })
  day_of_week!: DayOfWeek;

  @Column({ type: 'varchar', length: 10 })
  start_time!: string;

  @Column({ type: 'varchar', length: 10 })
  end_time!: string;

  @Column({ type: 'int', default: 1 })
  period!: number;
}
