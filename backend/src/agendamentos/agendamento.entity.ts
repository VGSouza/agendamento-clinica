import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Agenda } from '../agendas/agenda.entity';

export enum StatusAgendamento {
  TRANCADO = 'TRANCADO',
  AGENDADO = 'AGENDADO',
}

@Entity('agendamentos')
@Unique('uq_agenda_data_horario', ['agendaId', 'data', 'horario'])
@Index('idx_status_data', ['status', 'data'])
export class Agendamento {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  agendaId: number;

  @ManyToOne(() => Agenda, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'agendaId' })
  agenda: Agenda;

  @Column({ type: 'date' })
  data: string;

  @Column({ type: 'time' })
  horario: string;

  @Column({ type: 'enum', enum: StatusAgendamento })
  status: StatusAgendamento;

  @Column({ length: 64 })
  atendenteId: string;

  @Column({ type: 'datetime', nullable: true })
  expiraEm: Date | null;

  @CreateDateColumn()
  criadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}
