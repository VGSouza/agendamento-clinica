import { IsInt, Length, Matches } from 'class-validator';

export class TrancarHorarioDto {
  @IsInt()
  agendaId: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'data deve estar no formato AAAA-MM-DD' })
  data: string;

  @Matches(/^\d{2}:\d{2}$/, { message: 'horario deve estar no formato HH:MM' })
  horario: string;

  @Length(8, 64)
  atendenteId: string;
}
