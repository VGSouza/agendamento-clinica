import { ArrayNotEmpty, IsArray, IsInt, Length } from 'class-validator';

export class ConfirmarAgendamentosDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  ids: number[];

  @Length(8, 64)
  atendenteId: string;
}
