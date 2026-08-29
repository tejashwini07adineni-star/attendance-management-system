import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique
} from 'typeorm';
import { Faculty } from './Faculty';
import { Subject } from './Subject';
import { Section } from './Section';

@Entity('faculty_subjects')
@Unique(['faculty_id', 'subject_id', 'section_id'])
export class FacultySubject {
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
}
