import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AdminIdentity } from '../models';
import { AdminSessionService } from '../services/admin-session.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  selector: 'app-login', standalone: true, styleUrl: './login.component.css', templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly session = inject(AdminSessionService);
  readonly loginSuccess = output<AdminIdentity>();
  readonly isSubmitting = signal(false);
  email = '';
  password = '';
  showPassword = false;
  errorMessage = '';

  login(): void {
    if (this.isSubmitting()) return;
    this.isSubmitting.set(true);
    this.errorMessage = '';
    this.session.login(this.email, this.password).subscribe({
      next: (admin) => { this.isSubmitting.set(false); this.loginSuccess.emit(admin); },
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status: unknown }).status) : 0;
        this.errorMessage = status === 401 ? 'Email ou senha inválidos.' : status === 0 ? 'Não foi possível iniciar sessão. Verifique a sua ligação e tente novamente.' : 'Não foi possível iniciar sessão agora. Tente novamente.';
      },
    });
  }
}
