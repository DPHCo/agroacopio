import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AgroDataService } from './agro-data.service';

export const authGuard: CanActivateFn = () => {
  const data = inject(AgroDataService);
  return data.producer() ? true : inject(Router).parseUrl('/login');
};
