import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendasModule } from '../agendas/agendas.module';
import { Agendamento } from './agendamento.entity';
import { AgendamentosController } from './agendamentos.controller';
import { AgendamentosGateway } from './agendamentos.gateway';
import { AgendamentosService } from './agendamentos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Agendamento]), AgendasModule],
  controllers: [AgendamentosController],
  providers: [AgendamentosService, AgendamentosGateway],
})
export class AgendamentosModule {}
