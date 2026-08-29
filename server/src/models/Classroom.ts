import {
  Entity, PrimaryGeneratedColumn, Column
} from 'typeorm';

@Entity('classrooms')
export class Classroom {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  classroom_name!: string;

  @Column({ type: 'varchar', length: 100 })
  building!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  floor!: string;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  latitude!: number;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  longitude!: number;

  @Column({ type: 'int', default: 50 })
  allowed_radius!: number;

  @Column({ type: 'boolean', default: false })
  require_qr!: boolean;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status!: string;
}
