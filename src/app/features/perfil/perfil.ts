import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { BottomNav } from '../../shared/components/bottom-nav/bottom-nav';
import { Topbar } from '../../shared/components/topbar/topbar';
import { AuthService } from '../../core/services/auth.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { mensajeError } from '../../core/http-utils';
import { UsuarioPerfil } from '../../models/usuario';

@Component({
  selector: 'app-perfil',
  imports: [ReactiveFormsModule, BottomNav, Topbar],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class Perfil {
  private readonly usuarioService = inject(UsuarioService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly userProfile = signal<UsuarioPerfil | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly isEditing = signal(false);

  protected readonly editForm = new FormGroup({
    nombre: new FormControl('', [Validators.required]),
    telefono: new FormControl(''),
    ubicacion: new FormControl('')
  });

  protected readonly menuItems = signal([
    { icon: 'edit', label: 'Editar Perfil', action: 'edit' },
    { icon: 'notifications', label: 'Notificaciones', action: 'notifications' },
    { icon: 'help', label: 'Ayuda y Soporte', action: 'support' },
    { icon: 'info', label: 'Acerca de', action: 'about' },
    { icon: 'logout', label: 'Cerrar Sesión', action: 'logout' }
  ]);

  constructor() {
    this.cargarPerfil();
  }

  protected cargarPerfil(): void {
    this.loading.set(true);
    this.error.set(null);
    this.usuarioService
      .obtenerPerfil()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (perfil) => {
          this.userProfile.set(perfil);
          this.editForm.patchValue({
            nombre: perfil.nombre,
            telefono: perfil.telefono,
            ubicacion: perfil.ubicacion
          });
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(mensajeError(err, 'No se pudo cargar el perfil.'));
        }
      });
  }

  protected onMenuAction(action: string): void {
    this.aviso.set(null);
    switch (action) {
      case 'edit':
        this.isEditing.set(true);
        break;
      case 'notifications':
        this.aviso.set('Las notificaciones se envían desde las alertas activas.');
        break;
      case 'support':
        this.aviso.set('Soporte COER Piura: coer@regionpiura.gob.pe');
        break;
      case 'about':
        this.aviso.set('PonteAlerta Piura — gestión de emergencias.');
        break;
      case 'logout':
        this.handleLogout();
        break;
      default:
        break;
    }
  }

  protected closeEdit(): void {
    this.isEditing.set(false);
  }

  protected guardar(): void {
    if (this.editForm.invalid || this.saving()) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.usuarioService
      .actualizarPerfil({
        nombre: this.editForm.controls.nombre.value ?? '',
        telefono: this.editForm.controls.telefono.value ?? '',
        ubicacion: this.editForm.controls.ubicacion.value ?? ''
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (perfil) => {
          this.userProfile.set(perfil);
          this.saving.set(false);
          this.isEditing.set(false);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(mensajeError(err, 'No se pudo guardar el perfil.'));
        }
      });
  }

  protected handleLogout(): void {
    this.auth
      .cerrarSesion()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        void this.router.navigate(['/login']);
      });
  }
}
