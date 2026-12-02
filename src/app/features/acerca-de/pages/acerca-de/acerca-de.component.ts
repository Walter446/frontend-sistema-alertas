import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TopbarComponent, BottomNavComponent } from '@shared/index';

@Component({
  selector: 'app-acerca-de',
  imports: [RouterLink, TopbarComponent, BottomNavComponent],
  template: `
    <div class="page">
      <app-topbar>
        <span topbar-left class="brand">
          <span class="material-symbols-outlined">info</span>
          Acerca de
        </span>
      </app-topbar>
      <main class="main">
        <section class="hero-card">
          <div class="hero-icon">
            <span class="material-symbols-outlined filled">radar</span>
          </div>
          <div>
            <h1>PonteAlerta Piura</h1>
            <p>
              Sistema de gestión de emergencias para la Región Piura. Centraliza alertas del COER,
              reportes ciudadanos, refugios, inventario de ayuda y un canal de soporte para la
              aplicación en Web y Celular.
            </p>
          </div>
        </section>

        <section class="card">
          <h2>Ficha técnica y plataforma</h2>
          <dl>
            <div><dt>Versión</dt><dd>1.0</dd></div>
            <div><dt>Región</dt><dd>Piura, Perú</dd></div>
            <div><dt>Experiencia</dt><dd>Web Responsiva + PWA Móvil</dd></div>
            <div><dt>Stack</dt><dd>Angular 20 + NestJS + PostgreSQL + Keycloak</dd></div>
            <div><dt>Soporte</dt><dd>Módulo ITSM propio con catálogo y SLA</dd></div>
          </dl>
          <div class="actions">
            <a class="link" routerLink="/soporte">Ir a la mesa de ayuda</a>
            <a class="link link--ghost" routerLink="/feed">Volver a alertas</a>
          </div>
        </section>
      </main>
      <app-bottom-nav />
    </div>
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; background: var(--background); }
      .page { min-height: 100vh; padding-bottom: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom) + 16px); }
      .brand { display: flex; align-items: center; gap: 8px; font-weight: 700; color: var(--primary); }
      .main { width: 100%; max-width: 100%; margin: 0 auto; padding: 20px 16px; display: flex; flex-direction: column; gap: 16px; }
      .hero-card { display: flex; align-items: flex-start; gap: 16px; padding: 24px; background: linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%); color: #fff; border-radius: 18px; box-shadow: var(--shadow-md); }
      .hero-icon { width: 52px; height: 52px; border-radius: 14px; background: rgba(255, 255, 255, 0.16); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .hero-icon .material-symbols-outlined { font-size: 28px; }
      .hero-card h1 { margin: 0 0 8px; font-size: 22px; }
      .hero-card p { margin: 0; color: rgba(255, 255, 255, 0.9); line-height: 1.55; font-size: 14px; }
      .card { padding: 22px; background: var(--surface); border: 1px solid var(--outline-variant); border-radius: 16px; box-shadow: var(--shadow-sm); }
      h2 { margin: 0 0 12px; font-size: 16px; color: var(--on-surface); }
      dl { display: grid; gap: 12px; margin: 0 0 20px; }
      dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; border-bottom: 1px solid var(--outline-variant); padding-bottom: 10px; }
      dt { color: var(--on-surface-variant); font-size: 12px; font-weight: 600; text-transform: uppercase; }
      dd { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--on-surface); }
      .actions { display: flex; flex-wrap: wrap; gap: 10px; }
      .link { display: inline-flex; align-items: center; padding: 10px 16px; background: var(--primary); color: #fff; border-radius: 10px; text-decoration: none; font-size: 13px; font-weight: 600; }
      .link--ghost { background: var(--surface-container); color: var(--primary); }
      @media (min-width: 960px) {
        .main { padding: 28px 32px; }
        dl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 28px; }
      }
      @media (max-width: 560px) { .hero-card { flex-direction: column; } }
    `
  ]
})
export class AcercaDeComponent {}
