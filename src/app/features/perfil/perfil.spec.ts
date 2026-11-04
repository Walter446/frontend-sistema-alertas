import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Perfil } from './perfil';
import { UsuarioService } from '../../core/services/usuario.service';
import { AuthService } from '../../core/services/auth.service';
import { UsuarioPerfil } from '../../models/usuario';

const PERFIL: UsuarioPerfil = {
  id: '1',
  nombre: 'Juan Pérez Rodríguez',
  email: 'juan.perez@example.com',
  telefono: '+51 (073) 123-4567',
  ubicacion: 'Piura, Perú',
  fechaRegistro: 'Joined March 2024'
};

describe('Perfil', () => {
  let usuarioService: jasmine.SpyObj<UsuarioService>;
  let fixture: ComponentFixture<Perfil>;

  beforeEach(async () => {
    usuarioService = jasmine.createSpyObj('UsuarioService', ['obtenerPerfil', 'actualizarPerfil']);
    usuarioService.obtenerPerfil.and.returnValue(of(PERFIL));
    usuarioService.actualizarPerfil.and.returnValue(of(PERFIL));
    const auth = jasmine.createSpyObj('AuthService', ['cerrarSesion']);
    auth.cerrarSesion.and.returnValue(of(undefined));
    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [
        provideRouter([]),
        { provide: UsuarioService, useValue: usuarioService },
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(Perfil);
  });

  it('should create the component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should display user profile name', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const profileName = compiled.querySelector('.profile-name');
    expect(profileName?.textContent).toContain('Juan Pérez Rodríguez');
  });

  it('should display contact information', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const contactValues = compiled.querySelectorAll('.contact-value');
    expect(contactValues.length).toBe(3);
    expect(contactValues[0]?.textContent).toContain('juan.perez@example.com');
    expect(contactValues[1]?.textContent).toContain('+51 (073) 123-4567');
  });

  it('should render menu items', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const menuButtons = compiled.querySelectorAll('.menu-button');
    expect(menuButtons.length).toBe(5);
  });

  it('should render the bottom navigation', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-bottom-nav')).toBeTruthy();
  });

  it('should show an error when the profile fails', () => {
    usuarioService.obtenerPerfil.and.returnValue(throwError(() => new Error('fallo')));
    const errorFixture = TestBed.createComponent(Perfil);
    errorFixture.detectChanges();
    expect((errorFixture.nativeElement as HTMLElement).textContent).toContain('No se pudo cargar el perfil.');
  });
});
