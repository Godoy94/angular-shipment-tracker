import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Dashboard · RotaLog',
        loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'remessas',
        title: 'Remessas · RotaLog',
        loadComponent: () => import('./features/shipments/shipments-page').then((m) => m.ShipmentsPage),
      },
      {
        path: 'remessas/nova',
        title: 'Nova remessa · RotaLog',
        loadComponent: () => import('./features/shipments/shipment-form-page').then((m) => m.ShipmentFormPage),
      },
      {
        path: 'remessas/:id',
        title: 'Detalhes da remessa · RotaLog',
        loadComponent: () => import('./features/shipments/shipment-detail-page').then((m) => m.ShipmentDetailPage),
      },
      {
        path: 'rastreio',
        title: 'Rastreio público · RotaLog',
        loadComponent: () => import('./features/tracking/tracking-page').then((m) => m.TrackingPage),
      },
      {
        path: 'rastreio/:code',
        title: 'Rastreio público · RotaLog',
        loadComponent: () => import('./features/tracking/tracking-page').then((m) => m.TrackingPage),
      },
      {
        path: '**',
        title: 'Página não encontrada · RotaLog',
        loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
