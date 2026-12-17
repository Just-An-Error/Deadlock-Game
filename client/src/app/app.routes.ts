import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { ClimbComponent } from './features/play/climb.component';
import { HistoryComponent } from './features/history/history.component';
import { AboutComponent } from './features/about/about.component';
import { PrivacyComponent } from './features/privacy/privacy.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Soulspire — daily climb' },
  { path: 'play', component: ClimbComponent, title: 'Soulspire — play' },
  { path: 'history', component: HistoryComponent, title: 'Soulspire — history' },
  { path: 'about', component: AboutComponent, title: 'Soulspire — about' },
  { path: 'privacy', component: PrivacyComponent, title: 'Soulspire — privacy' },
  { path: '**', redirectTo: '' },
];
