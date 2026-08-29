import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique
} from 'typeorm';
import { Department } from './Department';

@Entity('sections')
@Unique(['department_id', 'year', 'section_name'])
export class Section {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  department_id!: string;

  @ManyToOne(() => Department, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'department_id' })
  department!: Department;

  @Column({ type: 'int' })
  year!: number;

  @Column({ type: 'int', default: 1 })
  semester!: number;

  @Column({ type: 'varchar', length: 20 })
  section_name!: string;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status!: string;
}
