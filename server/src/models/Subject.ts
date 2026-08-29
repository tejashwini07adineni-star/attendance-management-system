import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn
} from 'typeorm';
import { Department } from './Department';

@Entity('subjects')
export class Subject {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  subject_code!: string;

  @Column({ type: 'varchar', length: 150 })
  subject_name!: string;

  @Column({ type: 'uuid' })
  department_id!: string;

  @ManyToOne(() => Department, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'department_id' })
  department!: Department;

  @Column({ type: 'int' })
  semester!: number;

  @Column({ type: 'int', default: 3 })
  credits!: number;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status!: string;
}
