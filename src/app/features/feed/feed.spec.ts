import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { Feed } from './feed';
import { AlertaService } from '../../core/services/alerta.service';
import { Alerta } from '../../models/alerta';

const ALERTAS: Alerta[] = [
  {
    id: '1',
    tipo: 'ROJA',
    titulo: 'Inundación en el Bajo Piura - Evacuación inmediata',
    descripcion: 'Evacuación inmediata',
    fecha: new Date().toISOString()
  },
  {
    id: '2',
    tipo: 'PRECAUCION',
    titulo: 'Vía Piura-Chulucanas cerrada por desprendimiento',
    fecha: new Date().toISOString()
  },
  {
    id: '3',
    tipo: 'INFORMACION',
    titulo: 'Refugio Colegio San Miguel habilitado',
    descripcion: 'Capacidad actual: 45%',
    fecha: new Date().toISOString()
  }
];

describe('Feed', () => {
  let alertaService: jasmine.SpyObj<AlertaService>;

  beforeEach(async () => {
    alertaService = jasmine.createSpyObj('AlertaService', ['listar']);
    alertaService.listar.and.returnValue(of(ALERTAS));
    await TestBed.configureTestingModule({
      imports: [Feed],
      providers: [provideRouter([]), { provide: AlertaService, useValue: alertaService }]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(Feed);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the app bar title', () => {
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.topbar-brand')?.textContent).toContain('PonteAlerta Piura');
  });

  it('should render three alert cards', () => {
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.card').length).toBe(3);
  });

  it('should filter cards by search query', () => {
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector('.search-input') as HTMLInputElement;
    input.value = 'inundación';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.card').length).toBe(1);
    expect(compiled.querySelector('.card-title')?.textContent).toContain('Inundación');
  });

  it('should render the bottom navigation', () => {
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-bottom-nav')).toBeTruthy();
  });

  it('should show a loading state', () => {
    alertaService.listar.and.returnValue(new Subject<Alerta[]>());
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cargando alertas');
  });

  it('should show an error state', () => {
    alertaService.listar.and.returnValue(throwError(() => new Error('fallo')));
    const fixture = TestBed.createComponent(Feed);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No se pudieron cargar las alertas.');
  });
});
