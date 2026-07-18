import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agenda } from './agenda.entity';

@Injectable()
export class AgendasService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Agenda)
    private readonly agendasRepository: Repository<Agenda>,
  ) {}

  async onApplicationBootstrap() {
    const total = await this.agendasRepository.count();
    if (total === 0) {
      await this.agendasRepository.save([
        { nome: 'Agenda 1', medico: 'Dr. João Almeida' },
        { nome: 'Agenda 2', medico: 'Dra. Maria Castro' },
        { nome: 'Agenda 3', medico: 'Dr. Carlos Nogueira' },
      ]);
    }
  }

  buscarTodas(): Promise<Agenda[]> {
    return this.agendasRepository.find({ order: { nome: 'ASC' } });
  }

  buscarPorId(id: number): Promise<Agenda | null> {
    return this.agendasRepository.findOneBy({ id });
  }
}
