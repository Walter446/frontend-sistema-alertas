import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Mapa } from './mapa';
import { MapaService } from '../../core/services/mapa.service';
import { IncidenteService } from '../../core/services/incidente.service';

describe('Mapa', () => {
  beforeEach(async () => {
    const mapaService = jasmine.createSpyObj('MapaService', ['obtenerCapas']);
    mapaService.obtenerCapas.and.returnValue(
      of({ refugios: [], viasBloqueadas: [], zonasInundacion: [] })
    );
    const incidenteService = jasmine.createSpyObj('IncidenteService', ['crear']);
    incidenteService.crear.and.returnValue(of({ id: '1', titulo: 'x', descripcion: 'y' }));
    await TestBed.configureTestingModule({
      imports: [Mapa],
      providers: [
        provideRouter([]),
        { provide: MapaService, useValue: mapaService },
        { provide: IncidenteService, useValue: incidenteService }
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(Mapa);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the app bar title', () => {
    const fixture = TestBed.createComponent(Mapa);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.topbar-title')?.textContent).toContain('PonteAlerta Piura');
  });

  it('should render the map canvas and legend', () => {
    const fixture = TestBed.createComponent(Mapa);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.map-canvas')).toBeTruthy();
    expect(compiled.querySelector('.legend')?.textContent).toContain('Leyenda de Mapa');
  });

  it('should render the bottom navigation', () => {
    const fixture = TestBed.createComponent(Mapa);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-bottom-nav')).toBeTruthy();
  });
});
