import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Voluntariado } from './voluntariado';
import { InventarioService } from '../../core/services/inventario.service';
import { AyudaService } from '../../core/services/ayuda.service';
import { ItemInventario } from '../../models/inventario';
import { MetaAyuda } from '../../models/ayuda';

const STOCK: ItemInventario[] = [
  { id: '1', nombre: 'Agua', cantidad: 500, unidad: 'L', estado: 'adecuado' },
  { id: '2', nombre: 'Canastas', cantidad: 120, unidad: 'Unidades', estado: 'critico' },
  { id: '3', nombre: 'Carpas', cantidad: 45, unidad: 'Unidades', estado: 'agotado' },
  { id: '4', nombre: 'Kits Médicos', cantidad: 80, unidad: 'Unidades', estado: 'adecuado' }
];

const METAS: MetaAyuda[] = [
  { id: '1', nombre: 'Alimentos No Perecibles', avance: 750, meta: 1000, unidad: 'kg' },
  { id: '2', nombre: 'Fondos Emergencia Sullana', avance: 40, meta: 100, unidad: 'k' }
];

describe('Voluntariado', () => {
  let inventarioService: jasmine.SpyObj<InventarioService>;

  beforeEach(async () => {
    inventarioService = jasmine.createSpyObj('InventarioService', ['listar']);
    inventarioService.listar.and.returnValue(of(STOCK));
    const ayudaService = jasmine.createSpyObj('AyudaService', ['metas', 'registrarVoluntario']);
    ayudaService.metas.and.returnValue(of(METAS));
    ayudaService.registrarVoluntario.and.returnValue(of(undefined));
    await TestBed.configureTestingModule({
      imports: [Voluntariado],
      providers: [
        provideRouter([]),
        { provide: InventarioService, useValue: inventarioService },
        { provide: AyudaService, useValue: ayudaService }
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the page title', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.title')?.textContent).toContain('Voluntariado y Donaciones');
  });

  it('should render the stock table with four rows', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.table tbody tr').length).toBe(4);
  });

  it('should render two progress goals', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.goal').length).toBe(2);
  });

  it('should disable the submit button while the form is invalid', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const button = compiled.querySelector('button.submit') as HTMLButtonElement;
    expect(button.disabled).toBeTrue();
  });

  it('should render the bottom navigation', () => {
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-bottom-nav')).toBeTruthy();
  });

  it('should show an inventory error', () => {
    inventarioService.listar.and.returnValue(throwError(() => new Error('fallo')));
    const fixture = TestBed.createComponent(Voluntariado);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudo cargar el inventario.');
  });
});
