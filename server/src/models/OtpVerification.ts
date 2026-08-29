import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn
} from 'typeorm';
import { User } from './User';

export enum OtpPurpose {
  REGISTRATION_OTP = 'REGISTRATION_OTP',
  PASSWORD_RESET_OTP = 'PASSWORD_RESET_OTP',
}

@Entity('otp_verifications')
export class OtpVerification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  user_id!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'varchar', length: 100, nullable: true })
  recipient!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  mobile_number!: string;

  @Column({ type: 'enum', enum: OtpPurpose, default: OtpPurpose.REGISTRATION_OTP })
  purpose!: OtpPurpose;

  @Column({ type: 'varchar', length: 255 })
  otp_hash!: string;

  @Column({ type: 'timestamp' })
  expires_at!: Date;

  @Column({ type: 'int', default: 0 })
  attempt_count!: number;

  @Column({ type: 'timestamp', nullable: true })
  verified_at!: Date | null;

  @CreateDateColumn()
  created_at!: Date;
}
