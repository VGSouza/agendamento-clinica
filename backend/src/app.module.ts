import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendamentosModule } from './agendamentos/agendamentos.module';
import { AgendasModule } from './agendas/agendas.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get('DB_HOST', '127.0.0.1'),
        port: Number(config.get('DB_PORT', 3306)),
        username: config.get('DB_USER', 'root'),
        password: config.get('DB_PASSWORD', ''),
        database: config.get('DB_NAME', 'clinica_agendamento'),
        autoLoadEntities: true,
        synchronize: true,
        extra: { dateStrings: ['DATE'] },
      }),
    }),
    ScheduleModule.forRoot(),
    AgendasModule,
    AgendamentosModule,
  ],
})
export class AppModule {}
