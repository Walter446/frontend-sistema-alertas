import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BottomNav } from '../../shared/components/bottom-nav/bottom-nav';
import { Topbar } from '../../shared/components/topbar/topbar';
import { AyudaService } from '../../core/services/ayuda.service';
import { InventarioService } from '../../core/services/inventario.service';
import { mensajeError } from '../../core/http-utils';
import { MetaAyuda } from '../../models/ayuda';
import { ItemInventario } from '../../models/inventario';

type SubmitState = 'idle' | 'processing' | 'done';

@Component({
  selector: 'app-voluntariado',
  imports: [ReactiveFormsModule, BottomNav, Topbar],
  templateUrl: './voluntariado.html',
  styleUrl: './voluntariado.css'
})
export class Voluntariado {
  private readonly inventarioService = inject(InventarioService);
  private readonly ayudaService = inject(AyudaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly submitState = signal<SubmitState>('idle');
  protected readonly refreshing = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);
  protected readonly stockItems = signal<ItemInventario[]>([]);
  protected readonly goals = signal<MetaAyuda[]>([]);

  protected readonly submitLabel = computed(() => {
    switch (this.submitState()) {
      case 'processing':
        return 'Procesando...';
      case 'done':
        return 'Registrado';
      default:
        return 'Registrar Voluntario';
    }
  });

  protected readonly submitIcon = computed(() => {
    switch (this.submitState()) {
      case 'processing':
        return 'sync';
      case 'done':
        return 'check_circle';
      default:
        return 'how_to_reg';
    }
  });

  protected readonly voluntarioForm = new FormGroup({
    nombre: new FormControl('', [Validators.required]),
    dni: new FormControl('', [Validators.required, Validators.pattern(/^\d{8}$/)]),
    habilidad: new FormControl('', [Validators.required])
  });

  constructor() {
    this.cargar();
  }

  protected icono(nombre: string): string {
    const normalizado = nombre.toLowerCase();
    if (normalizado.includes('agua')) {
      return 'water_drop';
    }
    if (normalizado.includes('canasta') || normalizado.includes('alimento')) {
      return 'shopping_basket';
    }
    if (normalizado.includes('carpa')) {
      return 'holiday_village';
    }
    if (normalizado.includes('medic') || normalizado.includes('kit')) {
      return 'medical_services';
    }
    return 'inventory_2';
  }

  protected etiqueta(estado: ItemInventario['estado']): string {
    if (estado === 'adecuado') {
      return 'Adecuado';
    }
    if (estado === 'critico') {
      return 'Crítico';
    }
    return 'Agotado';
  }

  protected percent(meta: MetaAyuda): number {
    if (!meta.meta) {
      return 0;
    }
    return Math.min(100, Math.round((meta.avance / meta.meta) * 100));
  }

  protected resumen(meta: MetaAyuda): string {
    return `${this.percent(meta)}% (${meta.avance}/${meta.meta} ${meta.unidad})`.trim();
  }

  protected colorMeta(index: number): string {
    return index === 0 ? '#002046' : '#E67E22';
  }

  protected onSubmit(): void {
    if (this.voluntarioForm.invalid || this.submitState() === 'processing') {
      this.voluntarioForm.markAllAsTouched();
      return;
    }
    const nombre = this.voluntarioForm.controls.nombre.value ?? '';
    const documento = this.voluntarioForm.controls.dni.value ?? '';
    const habilidad = this.voluntarioForm.controls.habilidad.value ?? '';
    this.submitState.set('processing');
    this.submitError.set(null);
    this.ayudaService
      .registrarVoluntario({ nombre, documento, habilidad })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submitState.set('done');
          this.voluntarioForm.reset();
          const resetTimer = setTimeout(() => this.submitState.set('idle'), 2000);
          this.destroyRef.onDestroy(() => clearTimeout(resetTimer));
        },
        error: (err: unknown) => {
          this.submitState.set('idle');
          this.submitError.set(mensajeError(err, 'No se pudo registrar al voluntario.'));
        }
      });
  }

  protected refreshStock(): void {
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    this.refreshing.set(true);
    this.error.set(null);
    this.inventarioService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.stockItems.set(items);
          this.loading.set(false);
          this.refreshing.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.refreshing.set(false);
          this.error.set(mensajeError(err, 'No se pudo cargar el inventario.'));
        }
      });
    this.ayudaService
      .metas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (metas) => this.goals.set(metas),
        error: () => this.goals.set([])
      });
  }
}
