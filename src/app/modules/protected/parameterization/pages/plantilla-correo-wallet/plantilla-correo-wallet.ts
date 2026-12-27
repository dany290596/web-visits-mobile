import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { MessageService } from 'primeng/api';

// PrimeNG 20
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { TabsModule } from 'primeng/tabs';
import { ButtonModule } from 'primeng/button';
import { InputMaskModule } from 'primeng/inputmask';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CardModule } from 'primeng/card';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { DividerModule } from 'primeng/divider';
import { TagModule } from 'primeng/tag';

import { environment } from '../../../../../../environments/environment';

import { PREVIEW_DATA_DEFAULT, EmailWalletPreviewData } from '../../interfaces/email-wallet-config.interface';
import { IUsuarioAutenticado } from '../../../authentication/interfaces/usuario.interface';
import { StorageService } from '../../../../auth/services/storage.service';
import { EmailTemplateService } from '../../services/email-template.service';
import { filter, take } from 'rxjs';

import Swal from 'sweetalert2';
import { EMAIL_TEMPLATE_LIMITS, emailTemplateErrors, httpsUrl, requiredText } from '../../validators/email-template.validators';

export type PreviewClient = 'gmail' | 'outlook' | 'apple';

@Component({
  selector: 'app-plantilla-correo-wallet',
  imports: [
    RouterLink,
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    MessageModule,
    TabsModule,
    ButtonModule,
    InputMaskModule,
    InputNumberModule,
    ToggleSwitchModule,
    CardModule,
    ToastModule,
    SkeletonModule,
    DividerModule,
    TagModule,
  ],
  providers: [MessageService],
  templateUrl: './plantilla-correo-wallet.html',
  styleUrl: './plantilla-correo-wallet.css',
})
export class PlantillaCorreoWallet implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(MessageService);
  private srvStorage = inject(StorageService);
  private srvEmailTemplate = inject(EmailTemplateService);

  userData!: IUsuarioAutenticado;
  empresaId: string = '';

  // ── Estado ─────────────────────────────────────────────────────────────────
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly isDirty = signal(false);              // indicador "cambios sin guardar"
  readonly activeClient = signal<PreviewClient>('gmail');

  // Indica si estamos en modo dummy (para mostrar badge informativo en la UI)
  readonly isDummy = environment.useDummyData;

  // Datos de muestra del preview (no van a BD)
  readonly previewData = signal<EmailWalletPreviewData>(PREVIEW_DATA_DEFAULT);


  readonly previewClients: { key: PreviewClient; label: string; icon: string }[] = [
    { key: 'gmail', label: 'Gmail', icon: 'pi pi-google' },
    { key: 'outlook', label: 'Outlook', icon: 'pi pi-microsoft' },
    { key: 'apple', label: 'Apple Mail', icon: 'pi pi-apple' },
  ];

  form!: FormGroup;

  readonly limits = EMAIL_TEMPLATE_LIMITS;

  // ── Lifecycle ───────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.srvStorage.userData$
      .pipe(
        filter((data: any) => !!data?.perfilId),
        take(1)
      )
      .subscribe((data: IUsuarioAutenticado) => {
        this.userData = data;
        this.empresaId = data.empresaId ?? '';
        this.buildForm();
        this.loadConfig(this.empresaId);
      });

    // Marca dirty cuando el usuario toca cualquier campo
    this.form.valueChanges.subscribe(() => {
      if (this.form.dirty) this.isDirty.set(true);
    });
  }

  // ── Público ────────────────────────────────────────────────────────────────
  setClient(client: PreviewClient): void {
    this.activeClient.set(client);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.showFormErrors();
      return;
    }

    const usuarioId = this.userData?.usuarioId;
    if (!this.empresaId || !usuarioId) {
      Swal.fire({
        title: '¡Advertencia!',
        text: 'La empresa y el usuario son requeridos para guardar.',
        icon: 'warning',
        confirmButtonText: 'Aceptar',
        allowOutsideClick: false,
        customClass: { popup: 'swal-theme' }
      });
      return;
    }

    this.saving.set(true);
    const { asunto, mensaje, urlAndroid, urlIos } = this.form.getRawValue();

    this.srvEmailTemplate
      .saveWelcomeTemplate(this.empresaId, usuarioId, 'Wallet', { asunto, mensaje, urlAndroid, urlIos })
      .subscribe({
        next: (res) => {
          this.saving.set(false);

          if (!res.respuesta) {
            this.showSaveError();
            return;
          }

          this.isDirty.set(false);
          this.form.markAsPristine();

          Swal.fire({
            title: '¡Éxito!',
            text: 'La plantilla se actualizó correctamente.',
            icon: 'success',
            confirmButtonText: 'Aceptar',
            allowOutsideClick: false,
            allowEscapeKey: false,
            customClass: { popup: 'swal-theme' },
          });
        },
        error: (err) => {
          console.error('[PlantillaCorreoWallet] Error al guardar la plantilla:', err);
          this.saving.set(false);
          this.showSaveError();
        },
      });
  }

  private showFormErrors(): void {
    const items = emailTemplateErrors(this.form).map(e => `<li>${e}</li>`).join('');

    Swal.fire({
      title: 'Revise los siguientes datos',
      html: `<ul style="text-align:left;list-style:disc;padding-left:20px">${items}</ul>`,
      icon: 'warning',
      confirmButtonText: 'Aceptar',
      customClass: { popup: 'swal-theme' },
    });
  }

  private showSaveError(): void {
    this.toast.add({
      severity: 'error',
      summary: 'Error',
      detail: 'No se pudo guardar. Intenta de nuevo.',
      life: 4000,
    });
  }

  cancel(): void {
    this.isDirty.set(false);
    this.loading.set(true);
    this.loadConfig(this.empresaId);
  }

  // Helpers template
  invalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c?.invalid && c?.touched);
  }

  // ── Privado ────────────────────────────────────────────────────────────────
  private buildForm(): void {
    this.form = this.fb.group({
      asunto: ['', [requiredText, Validators.maxLength(EMAIL_TEMPLATE_LIMITS.asunto)]],
      nombreRemitente: [''],
      emailRemitente: [''],
      telefonoContacto: [''],
      emailContacto: [''],
      direccion: [''],
      tituloPaso1: [''],
      textoPaso1: [''],
      tituloPaso2: [''],
      textoPaso2: [''],
      tituloPaso3: [''],
      textoPaso3: [''],
      nombreEmpresa: [''],
      mensaje: ['', [requiredText, Validators.maxLength(EMAIL_TEMPLATE_LIMITS.mensaje)]],
      urlAndroid: ['', [requiredText, httpsUrl]],
      urlIos: ['', [requiredText, httpsUrl]],
    });
  }

  private loadConfig(empresaId: string): void {
    this.srvEmailTemplate.getWelcomeTemplate(empresaId, 'Wallet').subscribe({
      next: ({ asunto, mensaje, urlAndroid, urlIos }) => {
        this.form.patchValue({ asunto, mensaje, urlAndroid, urlIos });
        this.form.markAsPristine();
        this.isDirty.set(false);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('[PlantillaCorreoWallet] Error al cargar la plantilla:', err);
        this.loading.set(false);
        this.toast.add({
          severity: 'warn',
          summary: 'Aviso',
          detail: 'No se pudo cargar la plantilla guardada.',
          life: 5000,
        });
      },
    });
  }
}