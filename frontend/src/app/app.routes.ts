import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'agendamento' },
  {
    path: 'agendamento',
    loadComponent: () =>
      import('./paginas/agendamento/agendamento').then((m) => m.Agendamento),
  },
  {
    path: 'horarios-agendados',
    loadComponent: () =>
      import('./paginas/visualizacao/visualizacao').then((m) => m.Visualizacao),
  },
];
