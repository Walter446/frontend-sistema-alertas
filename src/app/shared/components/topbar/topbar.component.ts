import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavigationDrawerService } from '../../services/navigation-drawer.service';

@Component({
  selector: 'app-topbar',
  imports: [RouterLink],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css'
})
export class TopbarComponent {
  private readonly drawer = inject(NavigationDrawerService);

  readonly title = input('');
  readonly showAvatar = input(true);

  protected openMenu(): void {
    this.drawer.toggle();
  }
}
