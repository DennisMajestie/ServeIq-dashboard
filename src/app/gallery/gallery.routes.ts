import { Routes } from '@angular/router';

export const GALLERY_ROUTES: Routes = [
  {
    path: 'gallery',
    title: 'UI kit gallery',
    loadComponent: () => import('./gallery.component').then((m) => m.GalleryComponent),
  },
];
